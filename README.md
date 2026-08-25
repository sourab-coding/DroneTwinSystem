# Drone Twin System

Drone Twin System is a web-based digital twin platform designed for managing, configuring, and simulating Unmanned Aerial Vehicles (UAVs). It provides a complete 3D viewer, map integration, and physics-based simulation capabilities for various drone configurations.

## Easy Setup

Copy and paste this single command into your terminal to clone the project and install all dependencies for both the client and server at once:

```bash
git clone https://github.com/sourab-coding/DroneTwinSystem.git && cd DroneTwinSystem && cd client && npm install && cd ../server && npm install
```
*(After this finishes, remember to add your Supabase keys to `client/.env` and start the server/client!)*

## Prerequisites

Before running the project, you need to ensure you have the following installed on your machine:

1. **Node.js**: The project requires Node.js (version 18+ is recommended).
   - [Download Node.js](https://nodejs.org/)
2. **Git**: To clone the repository.
   - [Download Git](https://git-scm.com/)

## Installation

This project is divided into two parts: a `client` (React + Vite) and a `server` (Express.js + SQLite). You will need to install the dependencies for both.

### 1. Clone the repository

```bash
git clone https://github.com/sourab-coding/DroneTwinSystem.git
cd DroneTwinSystem
```

### 2. Install Client Dependencies

The client requires several dependencies, including React, Tailwind CSS, and 3D rendering libraries like Three.js. 
Running `npm install` will automatically install everything you need, including `three`, `@react-three/fiber`, and `@react-three/drei`.

```bash
cd client
npm install
```

*(Optional: If you are setting up from scratch and need to install the 3D elements manually, the command is: `npm install three @react-three/fiber @react-three/drei`)*

### 3. Install Server Dependencies

The server provides a local SQLite database and WebSocket support for simulation telemetry.

```bash
cd ../server
npm install
```

## Configuration

The client requires a connection to a Supabase project for specific integrations (such as user authentication and digital twin syncing).

1. In the `client` directory, open or create the `.env` file.
2. Add your Supabase project credentials to the `client/.env` file:

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_URL_HERE
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY_HERE
```
*(You can find these keys in your Supabase project dashboard under Project Settings > API)*

## Running the Application

You will need two terminal windows open—one for the server and one for the client.

### Start the Server

```bash
cd server
npm run dev
```
The server will start on `http://localhost:3001` and create a local `database.db` SQLite file for storing configuration states.

### Start the Client

In a new terminal window:
```bash
cd client
npm run dev
```
This will start the Vite development server. Open the URL provided in your terminal (usually `http://localhost:5173`) in your browser to view the application!

## Features

- **3D Model Viewer:** Visualize the UAV configuration in real-time.
- **Twin Manager:** Maintain a database of your digital twin instances.
- **Physics Simulation:** See real-time telemetry, including altitude, speed, and fuel consumption via WebSockets.
- **Map Selector:** Select target waypoints on an integrated Leaflet map.
