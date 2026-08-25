import { DigitalTwin } from '../models';

export interface SimulatedTelemetry {
  timestamp: number;
  flightPhase: 'Takeoff' | 'Climb' | 'Cruise' | 'Descent' | 'Landing' | 'Idle';
  rpm: number;
  manifoldPressure: number; // inHg
  oilPressure: number; // bar
  oilTemp: number; // C
  cht: number[]; // C per cylinder
  egt: number[]; // C per cylinder
  fuelFlow: number; // L/h
  vibration: number; // g
  batteryVoltage: number; // V
  altitude: number; // ft
  speed: number; // km/h
  engineHealth: number; // %
  missionReliability: number; // %
  anomalyDetected: boolean;
  anomalyMessage: string;
}

export class PhysicsEngine {
  private twin: DigitalTwin;
  private currentRPM: number = 0;
  private targetRPM: number = 0;
  private currentSpeed: number = 0;
  private currentAltitude: number = 0;
  
  // Thermodynamic states
  private oilTemp: number = 60; // Initial oil temp (warm)
  private cht: number[] = [];
  private egt: number[] = [];
  private batteryVoltage: number = 14.2;

  // Simulation controls
  private phaseIndex: number = 0;
  private phaseTimeElapsed: number = 0;
  private phases: { name: 'Takeoff' | 'Climb' | 'Cruise' | 'Descent' | 'Landing'; throttle: number; durationSec: number; targetAlt: number; targetSpeed: number }[] = [];
  
  // Fault Injection Trigger
  private faultTriggered: boolean = false;
  private faultStartTime: number = 0;
  private faultType: 'lubrication' | 'none' = 'none';

  constructor(twin: DigitalTwin) {
    this.twin = twin;
    this.resetSimulation();
  }

  public resetSimulation() {
    this.currentRPM = 0;
    this.targetRPM = 0;
    this.currentSpeed = 0;
    this.currentAltitude = this.twin.environment.altitude; // Start at environment default (e.g. airport altitude)
    
    this.oilTemp = 60;
    const cylinders = this.twin.engine.cylinders || 4;
    this.cht = Array(cylinders).fill(80); // C
    this.egt = Array(cylinders).fill(150); // C
    this.batteryVoltage = 12.6; // Standby voltage

    this.faultTriggered = false;
    this.faultType = 'none';
    this.phaseIndex = 0;
    this.phaseTimeElapsed = 0;

    // Define mission phases based on config
    const m = this.twin.mission;
    const totalDuration = m.duration * 3600; // to seconds
    
    this.phases = [
      { name: 'Takeoff', throttle: m.takeoffThrottle, durationSec: 120, targetAlt: 1000, targetSpeed: m.cruiseSpeed * 0.7 },
      { name: 'Climb', throttle: m.climbThrottle, durationSec: 600, targetAlt: m.cruiseAltitude, targetSpeed: m.cruiseSpeed * 0.9 },
      { name: 'Cruise', throttle: m.cruiseThrottle, durationSec: totalDuration - 1620, targetAlt: m.cruiseAltitude, targetSpeed: m.cruiseSpeed },
      { name: 'Descent', throttle: m.descentThrottle, durationSec: 600, targetAlt: 1000, targetSpeed: m.cruiseSpeed * 0.8 },
      { name: 'Landing', throttle: m.landingThrottle, durationSec: 300, targetAlt: this.twin.environment.altitude, targetSpeed: m.cruiseSpeed * 0.5 },
    ];
  }

  public triggerFault(type: 'lubrication') {
    this.faultTriggered = true;
    this.faultType = type;
    this.faultStartTime = Date.now();
  }

  public getProgress(): number {
    let elapsed = 0;
    for (let i = 0; i < this.phaseIndex; i++) {
      elapsed += this.phases[i].durationSec;
    }
    elapsed += this.phaseTimeElapsed;
    const total = this.phases.reduce((acc, p) => acc + p.durationSec, 0);
    return Math.min(100, (elapsed / total) * 100);
  }

  public getElapsedTimeStr(): string {
    let elapsed = 0;
    for (let i = 0; i < this.phaseIndex; i++) {
      elapsed += this.phases[i].durationSec;
    }
    elapsed += this.phaseTimeElapsed;
    const hrs = Math.floor(elapsed / 3600).toString().padStart(2, '0');
    const mins = Math.floor((elapsed % 3600) / 60).toString().padStart(2, '0');
    const secs = Math.floor(elapsed % 60).toString().padStart(2, '0');
    return `${hrs}:${mins}:${secs}`;
  }

  public step(timeStepSec: number): SimulatedTelemetry {
    if (this.phaseIndex >= this.phases.length) {
      // Mission Finished
      return this.generateIdleTelemetry();
    }

    const currentPhase = this.phases[this.phaseIndex];
    this.phaseTimeElapsed += timeStepSec;

    // Check if phase is complete
    if (this.phaseTimeElapsed >= currentPhase.durationSec) {
      this.phaseIndex++;
      this.phaseTimeElapsed = 0;
    }

    const throttle = currentPhase.throttle / 100;
    
    // Altitude and Speed Dynamics
    this.currentAltitude += (currentPhase.targetAlt - this.currentAltitude) * 0.05 * timeStepSec;
    this.currentSpeed += (currentPhase.targetSpeed - this.currentSpeed) * 0.05 * timeStepSec;

    // RPM calculations based on throttle
    const config = this.twin.engine;
    const idleRPM = 1400;
    const maxRPM = config.maxRPM;
    this.targetRPM = idleRPM + (maxRPM - idleRPM) * throttle;
    this.currentRPM += (this.targetRPM - this.currentRPM) * 0.2 * timeStepSec;

    const rpmRatio = this.currentRPM / maxRPM;

    // Environmental influence on performance
    const env = this.twin.environment;
    const airDensityRatio = env.pressure / 101.3; // Standard pressure
    const tempEffect = (env.temperature - 15) * 0.002; // Temperature density correction
    const performanceFactor = Math.max(0.7, airDensityRatio - tempEffect);

    // Fuel Flow (L/h)
    const displacementL = config.displacement / 1000;
    const baseFuelFlow = displacementL * (this.currentRPM / 60) * 0.5 * 3.6; // standard calculation
    let fuelFlow = baseFuelFlow * throttle * performanceFactor;
    if (fuelFlow < 1) fuelFlow = this.currentRPM > 0 ? 3.5 : 0; // idle fuel flow

    // Manifold Pressure (inHg)
    const manifoldPressure = 12 + (30 - 12) * throttle * airDensityRatio;

    // Standard vibration
    let baseVibration = 0.15 + (rpmRatio * 0.25) + (Math.random() * 0.05);

    // Standard oil pressure (bar)
    let oilPressure = 1.5 + (rpmRatio * 3.0);
    // Standard oil temperature
    const targetOilTemp = 85 + (rpmRatio * 20) + (env.temperature * 0.2);
    this.oilTemp += (targetOilTemp - this.oilTemp) * 0.02 * timeStepSec;

    // CHT and EGT Calculations
    const coolingFactor = env.coolingSystem === 'Liquid' ? 0.05 : 0.03;
    const targetCHT = 100 + (rpmRatio * 110) + (env.temperature * 0.5) - (this.currentSpeed * 0.05);
    const targetEGT = 350 + (rpmRatio * 450) + (env.temperature * 0.2);

    for (let i = 0; i < this.cht.length; i++) {
      const cylNoise = (Math.random() - 0.5) * 4;
      this.cht[i] += (targetCHT - this.cht[i]) * coolingFactor * timeStepSec + cylNoise;
      this.egt[i] += (targetEGT - this.egt[i]) * 0.1 * timeStepSec + cylNoise * 3;
    }

    // Battery voltage
    if (this.currentRPM > 2000) {
      this.batteryVoltage = 14.1 + (Math.random() - 0.5) * 0.1;
    } else {
      this.batteryVoltage = 12.4 + (Math.random() - 0.5) * 0.1;
    }

    // --- Fault Injection & AI Model Simulation ---
    let anomalyDetected = false;
    let anomalyMessage = 'NORMAL';
    let engineHealth = 100;
    let missionReliability = 98;

    if (this.faultTriggered && this.faultType === 'lubrication') {
      const elapsedFaultSec = (Date.now() - this.faultStartTime) / 1000;
      
      // Gradually degrade oil pressure and increase vibration + oil temp
      // Anomaly becomes active after 10 seconds of trigger
      const severity = Math.min(1.0, elapsedFaultSec / 60); // Max severity at 60s
      
      oilPressure -= severity * 2.0; // Drops oil pressure by up to 2 bar
      this.oilTemp += severity * 35; // Raises oil temp by up to 35C
      baseVibration += severity * 0.6; // Raises vibration by up to 0.6g

      // AI/ML Model Pattern Recognition
      if (severity > 0.15) {
        anomalyDetected = true;
        
        if (severity < 0.5) {
          anomalyMessage = '⚠️ AI Alert: Early Lubrication Degradation Trend Detected';
          engineHealth = Math.round(95 - (severity * 30));
          missionReliability = Math.round(95 - (severity * 20));
        } else {
          anomalyMessage = '🚨 AI Critical Alert: Severe Oil Pressure Drop & Thermal Deviation';
          engineHealth = Math.round(75 - (severity * 50));
          missionReliability = Math.round(70 - (severity * 50));
        }
      }
    }

    // Enforce limits and boundaries
    engineHealth = Math.max(0, Math.min(100, engineHealth));
    missionReliability = Math.max(0, Math.min(100, missionReliability));

    return {
      timestamp: Date.now(),
      flightPhase: currentPhase.name,
      rpm: Math.round(this.currentRPM),
      manifoldPressure: parseFloat(manifoldPressure.toFixed(2)),
      oilPressure: parseFloat(Math.max(0.1, oilPressure).toFixed(2)),
      oilTemp: parseFloat(this.oilTemp.toFixed(1)),
      cht: this.cht.map(v => parseFloat(v.toFixed(1))),
      egt: this.egt.map(v => parseFloat(v.toFixed(1))),
      fuelFlow: parseFloat(fuelFlow.toFixed(2)),
      vibration: parseFloat(baseVibration.toFixed(2)),
      batteryVoltage: parseFloat(this.batteryVoltage.toFixed(2)),
      altitude: Math.round(this.currentAltitude),
      speed: Math.round(this.currentSpeed),
      engineHealth,
      missionReliability,
      anomalyDetected,
      anomalyMessage
    };
  }

  private generateIdleTelemetry(): SimulatedTelemetry {
    return {
      timestamp: Date.now(),
      flightPhase: 'Idle',
      rpm: 0,
      manifoldPressure: 29.92,
      oilPressure: 0,
      oilTemp: 25,
      cht: Array(this.twin.engine.cylinders || 4).fill(25),
      egt: Array(this.twin.engine.cylinders || 4).fill(25),
      fuelFlow: 0,
      vibration: 0,
      batteryVoltage: 12.2,
      altitude: this.twin.environment.altitude,
      speed: 0,
      engineHealth: 100,
      missionReliability: 100,
      anomalyDetected: false,
      anomalyMessage: 'MISSION COMPLETED'
    };
  }
}
