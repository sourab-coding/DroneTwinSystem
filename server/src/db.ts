import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'database.db');
const db = new Database(DB_PATH);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Initialize database schema
export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS digital_twins (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      uav_type TEXT NOT NULL,
      takeoff_weight REAL NOT NULL,
      cruise_altitude REAL NOT NULL,
      mission_range REAL NOT NULL,
      mission_duration REAL NOT NULL,
      uav_image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS engines (
      id TEXT PRIMARY KEY,
      twin_id TEXT NOT NULL,
      name TEXT NOT NULL,
      engine_type TEXT NOT NULL,
      displacement REAL NOT NULL,
      cylinders INTEGER NOT NULL,
      rated_rpm REAL NOT NULL,
      max_rpm REAL NOT NULL,
      fuel_type TEXT NOT NULL,
      oil_press_min REAL,
      oil_press_max REAL,
      cooling_system TEXT NOT NULL,
      FOREIGN KEY (twin_id) REFERENCES digital_twins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sensors (
      twin_id TEXT PRIMARY KEY,
      rpm_enabled INTEGER NOT NULL DEFAULT 1,
      cht_enabled INTEGER NOT NULL DEFAULT 1,
      egt_enabled INTEGER NOT NULL DEFAULT 1,
      oil_press_enabled INTEGER NOT NULL DEFAULT 1,
      oil_temp_enabled INTEGER NOT NULL DEFAULT 1,
      fuel_flow_enabled INTEGER NOT NULL DEFAULT 1,
      vibration_enabled INTEGER NOT NULL DEFAULT 1,
      battery_enabled INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (twin_id) REFERENCES digital_twins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS missions (
      id TEXT PRIMARY KEY,
      twin_id TEXT NOT NULL,
      name TEXT NOT NULL,
      duration REAL NOT NULL,
      cruise_altitude REAL NOT NULL,
      distance REAL NOT NULL,
      cruise_speed REAL NOT NULL,
      takeoff_throttle REAL NOT NULL,
      climb_throttle REAL NOT NULL,
      cruise_throttle REAL NOT NULL,
      descent_throttle REAL NOT NULL,
      landing_throttle REAL NOT NULL,
      FOREIGN KEY (twin_id) REFERENCES digital_twins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS environments (
      twin_id TEXT PRIMARY KEY,
      temperature REAL NOT NULL,
      pressure REAL NOT NULL,
      humidity REAL NOT NULL,
      wind REAL NOT NULL,
      altitude REAL NOT NULL,
      FOREIGN KEY (twin_id) REFERENCES digital_twins(id) ON DELETE CASCADE
    );
  `);

  console.log('Database initialized successfully.');
}

export default db;
