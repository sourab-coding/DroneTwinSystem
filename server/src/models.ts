export interface UAVConfig {
  uavType: string;
  takeoffWeight: number;
  cruiseAltitude: number;
  missionRange: number;
  missionDuration: number;
  uavImageUrl?: string;
}

export interface EngineConfig {
  name: string;
  engineType: string;
  displacement: number;
  cylinders: number;
  ratedRPM: number;
  maxRPM: number;
  fuelType: string;
  coolingSystem: string;
}

export interface SensorConfig {
  rpm: boolean;
  cht: boolean;
  egt: boolean;
  oilPressure: boolean;
  oilTemp: boolean;
  fuelFlow: boolean;
  vibration: boolean;
  battery: boolean;
}

export interface MissionConfig {
  name: string;
  duration: number;
  cruiseAltitude: number;
  distance: number;
  cruiseSpeed: number;
  takeoffThrottle: number;
  climbThrottle: number;
  cruiseThrottle: number;
  descentThrottle: number;
  landingThrottle: number;
}

export interface EnvironmentConfig {
  temperature: number;
  pressure: number;
  humidity: number;
  wind: number;
  altitude: number;
}

export interface DigitalTwin {
  id: string;
  name: string;
  uav: UAVConfig;
  engine: EngineConfig;
  sensors: SensorConfig;
  mission: MissionConfig;
  environment: EnvironmentConfig;
  createdAt?: string;
}
