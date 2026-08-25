import db from './db';
import { DigitalTwin } from './models';
import crypto from 'crypto';

export class DbService {
  static createTwin(twinData: Omit<DigitalTwin, 'id' | 'createdAt'>): DigitalTwin {
    const id = crypto.randomUUID();
    const { name, uav, engine, sensors, mission, environment } = twinData;

    // Run in a database transaction
    const transaction = db.transaction(() => {
      // 1. Insert Digital Twin
      db.prepare(`
        INSERT INTO digital_twins (id, name, uav_type, takeoff_weight, cruise_altitude, mission_range, mission_duration, uav_image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, name, uav.uavType, uav.takeoffWeight, uav.cruiseAltitude, uav.missionRange, uav.missionDuration, uav.uavImageUrl || null);

      // 2. Insert Engine
      const engineId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO engines (id, twin_id, name, engine_type, displacement, cylinders, rated_rpm, max_rpm, fuel_type, cooling_system)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(engineId, id, engine.name, engine.engineType, engine.displacement, engine.cylinders, engine.ratedRPM, engine.maxRPM, engine.fuelType, engine.coolingSystem);

      // 3. Insert Sensors
      db.prepare(`
        INSERT INTO sensors (twin_id, rpm_enabled, cht_enabled, egt_enabled, oil_press_enabled, oil_temp_enabled, fuel_flow_enabled, vibration_enabled, battery_enabled)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        sensors.rpm ? 1 : 0,
        sensors.cht ? 1 : 0,
        sensors.egt ? 1 : 0,
        sensors.oilPressure ? 1 : 0,
        sensors.oilTemp ? 1 : 0,
        sensors.fuelFlow ? 1 : 0,
        sensors.vibration ? 1 : 0,
        sensors.battery ? 1 : 0
      );

      // 4. Insert Mission
      const missionId = crypto.randomUUID();
      db.prepare(`
        INSERT INTO missions (id, twin_id, name, duration, cruise_altitude, distance, cruise_speed, takeoff_throttle, climb_throttle, cruise_throttle, descent_throttle, landing_throttle)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        missionId, id, mission.name, mission.duration, mission.cruiseAltitude, mission.distance, mission.cruiseSpeed,
        mission.takeoffThrottle, mission.climbThrottle, mission.cruiseThrottle, mission.descentThrottle, mission.landingThrottle
      );

      // 5. Insert Environment
      db.prepare(`
        INSERT INTO environments (twin_id, temperature, pressure, humidity, wind, altitude)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, environment.temperature, environment.pressure, environment.humidity, environment.wind, environment.altitude);
    });

    transaction();

    return this.getTwinById(id)!;
  }

  static getAllTwins(): DigitalTwin[] {
    const twins = db.prepare('SELECT * FROM digital_twins ORDER BY created_at DESC').all() as any[];
    return twins.map(twin => this.assembleTwin(twin));
  }

  static getTwinById(id: string): DigitalTwin | null {
    const twin = db.prepare('SELECT * FROM digital_twins WHERE id = ?').get(id) as any;
    if (!twin) return null;
    return this.assembleTwin(twin);
  }

  static deleteTwin(id: string): boolean {
    const result = db.prepare('DELETE FROM digital_twins WHERE id = ?').run(id);
    return result.changes > 0;
  }

  private static assembleTwin(twinRow: any): DigitalTwin {
    const id = twinRow.id;

    const engineRow = db.prepare('SELECT * FROM engines WHERE twin_id = ?').get(id) as any;
    const sensorRow = db.prepare('SELECT * FROM sensors WHERE twin_id = ?').get(id) as any;
    const missionRow = db.prepare('SELECT * FROM missions WHERE twin_id = ?').get(id) as any;
    const envRow = db.prepare('SELECT * FROM environments WHERE twin_id = ?').get(id) as any;

    return {
      id: twinRow.id,
      name: twinRow.name,
      createdAt: twinRow.created_at,
      uav: {
        uavType: twinRow.uav_type,
        takeoffWeight: twinRow.takeoff_weight,
        cruiseAltitude: twinRow.cruise_altitude,
        missionRange: twinRow.mission_range,
        missionDuration: twinRow.mission_duration,
        uavImageUrl: twinRow.uav_image_url || undefined
      },
      engine: {
        name: engineRow?.name || '',
        engineType: engineRow?.engine_type || '',
        displacement: engineRow?.displacement || 0,
        cylinders: engineRow?.cylinders || 0,
        ratedRPM: engineRow?.rated_rpm || 0,
        maxRPM: engineRow?.max_rpm || 0,
        fuelType: engineRow?.fuel_type || '',
        coolingSystem: engineRow?.cooling_system || ''
      },
      sensors: {
        rpm: sensorRow?.rpm_enabled === 1,
        cht: sensorRow?.cht_enabled === 1,
        egt: sensorRow?.egt_enabled === 1,
        oilPressure: sensorRow?.oil_press_enabled === 1,
        oilTemp: sensorRow?.oil_temp_enabled === 1,
        fuelFlow: sensorRow?.fuel_flow_enabled === 1,
        vibration: sensorRow?.vibration_enabled === 1,
        battery: sensorRow?.battery_enabled === 1
      },
      mission: {
        name: missionRow?.name || '',
        duration: missionRow?.duration || 0,
        cruiseAltitude: missionRow?.cruise_altitude || 0,
        distance: missionRow?.distance || 0,
        cruiseSpeed: missionRow?.cruise_speed || 0,
        takeoffThrottle: missionRow?.takeoff_throttle || 0,
        climbThrottle: missionRow?.climb_throttle || 0,
        cruiseThrottle: missionRow?.cruise_throttle || 0,
        descentThrottle: missionRow?.descent_throttle || 0,
        landingThrottle: missionRow?.landing_throttle || 0
      },
      environment: {
        temperature: envRow?.temperature || 0,
        pressure: envRow?.pressure || 0,
        humidity: envRow?.humidity || 0,
        wind: envRow?.wind || 0,
        altitude: envRow?.altitude || 0
      }
    };
  }
}
