import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { 
  ArrowRight, ArrowLeft, Cpu, 
  Settings, Database, Play, Check 
} from 'lucide-react';

export default function TwinConfigWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiReview, setAiReview] = useState<string | null>(null);
  const [isAiValidating, setIsAiValidating] = useState(false);

  const validateWithAi = async () => {
    setIsAiValidating(true);
    try {
      const response = await fetch('http://localhost:3000/api/ai/validate-engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: formData.engine, uav: formData.uav }),
      });
      const data = await response.json();
      setAiReview(data.review);
    } catch (err) {
      setAiReview("AI Review unavailable at the moment. However, default parameters are safe to proceed.");
    }
    setIsAiValidating(false);
  };

  // Configuration Form State
  const [formData, setFormData] = useState({
    name: 'MALE-UAV-Twin-01',
    // UAV
    uav: {
      uavType: 'MALE (Medium Altitude Long Endurance)',
      takeoffWeight: 1100, // kg
      cruiseAltitude: 18000, // ft
      missionRange: 850, // km
      missionDuration: 8, // hours
    },
    // Engine
    engine: {
      name: 'Rotax 914 Class Aero Engine',
      engineType: 'Flat-4',
      displacement: 1211, // cc
      cylinders: 4,
      ratedRPM: 5500,
      maxRPM: 5800,
      fuelType: 'Avgas 100LL',
      coolingSystem: 'Liquid',
    },
    // Sensors
    sensors: {
      rpm: true,
      cht: true,
      egt: true,
      oilPressure: true,
      oilTemp: true,
      fuelFlow: true,
      vibration: true,
      battery: true,
    },
    // Mission Throttle Profiles
    mission: {
      name: 'Standard Patrol Profile',
      duration: 8, // hours (linked to uav.missionDuration)
      cruiseAltitude: 18000, // ft
      distance: 850, // km
      cruiseSpeed: 140, // km/h
      takeoffThrottle: 95, // %
      climbThrottle: 85, // %
      cruiseThrottle: 65, // %
      descentThrottle: 45, // %
      landingThrottle: 30, // %
    },
    // Environment
    environment: {
      temperature: 42, // C
      pressure: 62, // kPa
      humidity: 70, // %
      wind: 25, // km/h
      altitude: 18000, // ft
    }
  });

  const nextStep = () => setStep(prev => Math.min(prev + 1, 6));
  const prevStep = () => setStep(prev => Math.max(prev - 1, 1));

  const updateNestedState = (category: string, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [category]: {
        ...(prev as any)[category],
        [field]: value
      }
    }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // 1. Insert Digital Twin
      const { data: twin, error: twinErr } = await supabase
        .from('digital_twins')
        .insert([{
          name: formData.name,
          uav_type: formData.uav.uavType,
          takeoff_weight: formData.uav.takeoffWeight,
          cruise_altitude: formData.uav.cruiseAltitude,
          mission_range: formData.uav.missionRange,
          mission_duration: formData.uav.missionDuration
        }])
        .select()
        .single();

      if (twinErr) throw twinErr;

      // 2. Insert Engine
      const { error: engineErr } = await supabase
        .from('engines')
        .insert([{
          twin_id: twin.id,
          name: formData.engine.name,
          engine_type: formData.engine.engineType,
          displacement: formData.engine.displacement,
          cylinders: formData.engine.cylinders,
          rated_rpm: formData.engine.ratedRPM,
          max_rpm: formData.engine.maxRPM,
          fuel_type: formData.engine.fuelType,
          cooling_system: formData.engine.coolingSystem
        }]);

      if (engineErr) throw engineErr;

      // 3. Insert Sensors
      const { error: sensorsErr } = await supabase
        .from('sensors')
        .insert([{
          twin_id: twin.id,
          rpm_enabled: formData.sensors.rpm,
          cht_enabled: formData.sensors.cht,
          egt_enabled: formData.sensors.egt,
          oil_press_enabled: formData.sensors.oilPressure,
          oil_temp_enabled: formData.sensors.oilTemp,
          fuel_flow_enabled: formData.sensors.fuelFlow,
          vibration_enabled: formData.sensors.vibration,
          battery_enabled: formData.sensors.battery
        }]);

      if (sensorsErr) throw sensorsErr;
      
      // 4. Insert Environment
      const { error: envErr } = await supabase
        .from('environments')
        .insert([{
          twin_id: twin.id,
          temperature: formData.environment.temperature,
          pressure: formData.environment.pressure,
          humidity: formData.environment.humidity,
          wind: formData.environment.wind,
          altitude: formData.environment.altitude
        }]);

      if (envErr) throw envErr;

      navigate('/twins');
    } catch (error: any) {
      console.error('Error saving digital twin to Supabase:', error);
      alert(`Failed to save configuration: ${error?.message || error?.details || JSON.stringify(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      
      {/* Title */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Create Digital Twin</h1>
        <p className="text-slate-400 mt-1">Configure your UAV platform, engine specs, environment, and telemetry sensors.</p>
      </div>

      {/* Steps Progress Indicator Removed as requested */}

      {/* Step Panel Content */}
      <div className="glass-panel p-6 min-h-[400px] flex flex-col justify-between">
        
        <div className="space-y-6">
          {/* STEP 1: UAV PLATFORM */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">UAV Platform Configuration</h3>
              <div className="form-group">
                <label className="label-text">Digital Twin Identifier Name</label>
                <input 
                  type="text" 
                  value={formData.name} 
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="input-field" 
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="label-text">UAV Type Preset</label>
                  <select 
                    value={formData.uav.uavType} 
                    onChange={e => updateNestedState('uav', 'uavType', e.target.value)}
                    className="input-field"
                  >
                    <option>MALE (Medium Altitude Long Endurance)</option>
                    <option>HALE (High Altitude Long Endurance)</option>
                    <option>Tactical UAV</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="label-text">Takeoff Weight (kg)</label>
                  <input 
                    type="number" 
                    value={formData.uav.takeoffWeight} 
                    onChange={e => updateNestedState('uav', 'takeoffWeight', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Cruise Altitude (ft)</label>
                  <input 
                    type="number" 
                    value={formData.uav.cruiseAltitude} 
                    onChange={e => {
                      const val = parseFloat(e.target.value);
                      updateNestedState('uav', 'cruiseAltitude', val);
                      updateNestedState('environment', 'altitude', val);
                      updateNestedState('mission', 'cruiseAltitude', val);
                    }}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Mission Range (km)</label>
                  <input 
                    type="number" 
                    value={formData.uav.missionRange} 
                    onChange={e => {
                      const val = parseFloat(e.target.value);
                      updateNestedState('uav', 'missionRange', val);
                      updateNestedState('mission', 'distance', val);
                    }}
                    className="input-field" 
                  />
                </div>
                <div className="form-group md:col-span-2">
                  <label className="label-text">Mission Duration (Hours)</label>
                  <input 
                    type="number" 
                    value={formData.uav.missionDuration} 
                    onChange={e => {
                      const val = parseFloat(e.target.value);
                      updateNestedState('uav', 'missionDuration', val);
                      updateNestedState('mission', 'duration', val);
                    }}
                    className="input-field" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PROPULSION ENGINE */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">Aero Piston Engine Specs</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="label-text">Propulsion System Model</label>
                  <input 
                    type="text" 
                    value={formData.engine.name} 
                    onChange={e => updateNestedState('engine', 'name', e.target.value)}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Engine Layout</label>
                  <select 
                    value={formData.engine.engineType} 
                    onChange={e => updateNestedState('engine', 'engineType', e.target.value)}
                    className="input-field"
                  >
                    <option value="Flat-4">Flat-4 (Boxer)</option>
                    <option value="Flat-6">Flat-6 (Boxer)</option>
                    <option value="Inline-4">Inline-4</option>
                    <option value="Radial">Radial Engine</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="label-text">Displacement (cc)</label>
                  <input 
                    type="number" 
                    value={formData.engine.displacement} 
                    onChange={e => updateNestedState('engine', 'displacement', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Number of Cylinders</label>
                  <input 
                    type="number" 
                    value={formData.engine.cylinders} 
                    onChange={e => updateNestedState('engine', 'cylinders', parseInt(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Rated RPM</label>
                  <input 
                    type="number" 
                    value={formData.engine.ratedRPM} 
                    onChange={e => updateNestedState('engine', 'ratedRPM', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Max RPM Limit</label>
                  <input 
                    type="number" 
                    value={formData.engine.maxRPM} 
                    onChange={e => updateNestedState('engine', 'maxRPM', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Fuel Type</label>
                  <select 
                    value={formData.engine.fuelType} 
                    onChange={e => updateNestedState('engine', 'fuelType', e.target.value)}
                    className="input-field"
                  >
                    <option>Avgas 100LL</option>
                    <option>MoGas</option>
                    <option>Jet-A</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="label-text">Cooling Type</label>
                  <select 
                    value={formData.engine.coolingSystem} 
                    onChange={e => updateNestedState('engine', 'coolingSystem', e.target.value)}
                    className="input-field"
                  >
                    <option>Liquid</option>
                    <option>Air</option>
                  </select>
                </div>
              </div>
              
              {/* AI Validation Section */}
              <div className="mt-6 p-4 bg-white/5 border border-white/10 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">AI Engine Validator</h4>
                    <p className="text-xs text-neutral-400">Not an aero-engineer? Let the AI check your custom engine specs against the MALE UAV requirements.</p>
                  </div>
                  <button 
                    type="button" 
                    onClick={validateWithAi}
                    disabled={isAiValidating}
                    className="btn-secondary text-xs"
                  >
                    {isAiValidating ? 'Validating...' : 'Run AI Check'}
                  </button>
                </div>
                {aiReview && (
                  <div className="mt-3 p-3 bg-black/40 border border-white/10 rounded text-sm text-neutral-300">
                    <strong>AI Analysis:</strong> {aiReview}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: SENSORS CONFIGURATION */}
          {step === 3 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">Telemetry Sensor Mapping</h3>
              <p className="text-xs text-slate-500">Enable physical sensors to map telemetry streams in the real-time layout viewer.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { key: 'rpm', label: 'Engine Speed (RPM Sensor)' },
                  { key: 'cht', label: 'Cylinder Head Temperature (CHT Probe)' },
                  { key: 'egt', label: 'Exhaust Gas Temperature (EGT Sensor)' },
                  { key: 'oilPressure', label: 'Oil Pressure Gauge' },
                  { key: 'oilTemp', label: 'Oil Temperature Gauge' },
                  { key: 'fuelFlow', label: 'Fuel Flow Rate Meter' },
                  { key: 'vibration', label: 'Vibration Transducer (g-force)' },
                  { key: 'battery', label: 'Bus Battery Voltage Sensor' },
                ].map((sensor) => (
                  <label key={sensor.key} className="flex items-center gap-3 p-4 bg-slate-800/40 border border-slate-700/40 rounded-xl cursor-pointer hover:border-slate-500/60 select-none">
                    <input 
                      type="checkbox" 
                      checked={(formData.sensors as any)[sensor.key]} 
                      onChange={e => updateNestedState('sensors', sensor.key, e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                    <div>
                      <span className="text-sm font-semibold block text-slate-200">{sensor.label}</span>
                      <span className="text-[11px] text-slate-500">Telemetry Feed: Active</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: ENVIRONMENT CONFIGURATION */}
          {step === 4 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">Operational Environment Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="label-text">Ambient Air Temp (°C)</label>
                  <input 
                    type="number" 
                    value={formData.environment.temperature} 
                    onChange={e => updateNestedState('environment', 'temperature', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Ambient Pressure (kPa)</label>
                  <input 
                    type="number" 
                    value={formData.environment.pressure} 
                    onChange={e => updateNestedState('environment', 'pressure', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Relative Humidity (%)</label>
                  <input 
                    type="number" 
                    value={formData.environment.humidity} 
                    onChange={e => updateNestedState('environment', 'humidity', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Average Crosswind (km/h)</label>
                  <input 
                    type="number" 
                    value={formData.environment.wind} 
                    onChange={e => updateNestedState('environment', 'wind', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: MISSION CONFIGURATION */}
          {step === 5 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">Mission Phase Throttle Profile</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="form-group">
                  <label className="label-text">Takeoff Throttle (%)</label>
                  <input 
                    type="number" 
                    value={formData.mission.takeoffThrottle} 
                    onChange={e => updateNestedState('mission', 'takeoffThrottle', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Climb Throttle (%)</label>
                  <input 
                    type="number" 
                    value={formData.mission.climbThrottle} 
                    onChange={e => updateNestedState('mission', 'climbThrottle', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Cruise Throttle (%)</label>
                  <input 
                    type="number" 
                    value={formData.mission.cruiseThrottle} 
                    onChange={e => updateNestedState('mission', 'cruiseThrottle', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Descent Throttle (%)</label>
                  <input 
                    type="number" 
                    value={formData.mission.descentThrottle} 
                    onChange={e => updateNestedState('mission', 'descentThrottle', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
                <div className="form-group">
                  <label className="label-text">Landing Throttle (%)</label>
                  <input 
                    type="number" 
                    value={formData.mission.landingThrottle} 
                    onChange={e => updateNestedState('mission', 'landingThrottle', parseFloat(e.target.value))}
                    className="input-field" 
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: REVIEW */}
          {step === 6 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-slate-200 border-b border-slate-700/50 pb-2">Final Review</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div className="bg-slate-800/40 p-4 rounded-xl space-y-2">
                  <h4 className="font-semibold text-primary">UAV Details</h4>
                  <p><span className="text-slate-400">Name:</span> {formData.name}</p>
                  <p><span className="text-slate-400">Type:</span> {formData.uav.uavType}</p>
                  <p><span className="text-slate-400">Weight:</span> {formData.uav.takeoffWeight} kg</p>
                  <p><span className="text-slate-400">Cruise Alt:</span> {formData.uav.cruiseAltitude} ft</p>
                </div>
                <div className="bg-slate-800/40 p-4 rounded-xl space-y-2">
                  <h4 className="font-semibold text-primary">Engine System</h4>
                  <p><span className="text-slate-400">Model:</span> {formData.engine.name}</p>
                  <p><span className="text-slate-400">Layout:</span> {formData.engine.engineType}</p>
                  <p><span className="text-slate-400">Displacement:</span> {formData.engine.displacement} cc</p>
                  <p><span className="text-slate-400">Max RPM:</span> {formData.engine.maxRPM}</p>
                </div>
                <div className="bg-slate-800/40 p-4 rounded-xl space-y-2 md:col-span-2">
                  <h4 className="font-semibold text-primary">Active Sensors</h4>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Object.entries(formData.sensors).map(([key, val]) => val && (
                      <span key={key} className="px-2.5 py-0.5 bg-slate-700 text-slate-300 rounded text-xs uppercase font-medium">
                        {key}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="flex justify-between items-center mt-8 pt-4 border-t border-slate-700/50">
          <button 
            type="button" 
            onClick={prevStep} 
            disabled={step === 1}
            className="btn-secondary"
          >
            <ArrowLeft size={16} /> Back
          </button>
          
          {step < 6 ? (
            <button 
              type="button" 
              onClick={nextStep} 
              className="btn-primary"
            >
              Next <ArrowRight size={16} />
            </button>
          ) : (
            <button 
              type="button" 
              onClick={handleSubmit} 
              disabled={isSubmitting}
              className="btn-primary"
            >
              {isSubmitting ? 'Saving...' : 'Save Configuration'} <Play size={16} />
            </button>
          )}
        </div>

      </div>

    </div>
  );
}
