import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db';
import { DbService } from './dbService';
import { PhysicsEngine, SimulatedTelemetry } from './simulation/physicsEngine';

dotenv.config();

// Initialize Database
initDb();

const app = express();
const port = process.env.PORT || 3001;
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(cors());
app.use(express.json());

// Simulation State
let activeEngine: PhysicsEngine | null = null;
let simulationInterval: NodeJS.Timeout | null = null;
const telemetryHistory: SimulatedTelemetry[] = [];
let isSimRunning = false;

// HTTP API Routes

// Digital Twin Management
app.get('/api/twins', (req, res) => {
  try {
    const twins = DbService.getAllTwins();
    res.json(twins);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/twins/:id', (req, res) => {
  try {
    const twin = DbService.getTwinById(req.params.id);
    if (!twin) return res.status(404).json({ error: 'Digital Twin not found' });
    res.json(twin);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/twins', (req, res) => {
  try {
    const newTwin = DbService.createTwin(req.body);
    res.status(201).json(newTwin);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/twins/:id', (req, res) => {
  try {
    const success = DbService.deleteTwin(req.params.id);
    if (!success) return res.status(404).json({ error: 'Digital Twin not found' });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// AI Engine Validation
app.post('/api/ai/validate-engine', (req, res) => {
  try {
    const { engine, uav } = req.body;
    let review = "";
    let warnings = [];
    
    if (engine.displacement < 1000) {
      warnings.push("Engine displacement is quite low for a MALE class UAV. Minimum 1000cc is recommended for high altitude payload performance.");
    } else if (engine.displacement > 2500) {
      warnings.push("Engine displacement is unusually large and may affect weight constraints.");
    }

    if (engine.cylinders < 4) {
      warnings.push("Aero engines for this class typically use 4 or 6 cylinders for smoother power delivery and redundancy.");
    }

    if (engine.maxRPM > 6000) {
      warnings.push("Max RPM exceeds typical geared limits for high-efficiency props in this class (typically ~5800 RPM).");
    }

    if (warnings.length === 0) {
      review = `All parameters are well within standard operating limits for a ${uav.uavType} configuration. The ${engine.engineType} layout with ${engine.displacement}cc displacement provides an optimal power-to-weight ratio for the specified ${uav.takeoffWeight}kg takeoff weight.`;
    } else {
      review = warnings.join(" ");
    }

    res.json({ review });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Simulation Control APIs
app.post('/api/sim/start', (req, res) => {
  const { twinId } = req.body;
  try {
    const twin = DbService.getTwinById(twinId);
    if (!twin) return res.status(404).json({ error: 'Digital Twin not found' });

    // Stop existing simulation if running
    if (simulationInterval) {
      clearInterval(simulationInterval);
    }

    activeEngine = new PhysicsEngine(twin);
    telemetryHistory.length = 0; // Clear previous simulation history
    isSimRunning = true;

    // Start stepping simulation loop at 10Hz
    const stepIntervalSec = 1; // 1 second intervals for simplicity
    simulationInterval = setInterval(() => {
      if (activeEngine && isSimRunning) {
        const telemetry = activeEngine.step(stepIntervalSec);
        
        // Add additional computed simulation properties
        const payload = {
          telemetry,
          progress: activeEngine.getProgress(),
          timeElapsedStr: activeEngine.getElapsedTimeStr()
        };

        // Store history (downsample if necessary, but 1Hz is fine for memory)
        telemetryHistory.push(telemetry);

        // Broadcast to clients
        const message = JSON.stringify({ type: 'telemetry', data: payload });
        clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(message);
          }
        });
      }
    }, 1000);

    res.json({ success: true, status: 'started' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/sim/stop', (req, res) => {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
  isSimRunning = false;
  if (activeEngine) {
    activeEngine.resetSimulation();
  }
  res.json({ success: true, status: 'stopped' });
});

app.post('/api/sim/fault', (req, res) => {
  const { faultType } = req.body;
  if (!activeEngine) {
    return res.status(400).json({ error: 'No active simulation running' });
  }

  if (faultType === 'lubrication') {
    activeEngine.triggerFault('lubrication');
    return res.json({ success: true, message: 'Lubrication fault injected' });
  }

  res.status(400).json({ error: 'Unsupported fault type' });
});

app.get('/api/sim/history', (req, res) => {
  res.json(telemetryHistory);
});

// WebSocket Setup
const clients: Set<WebSocket> = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log('WS Client connected');

  ws.on('close', () => {
    clients.delete(ws);
    console.log('WS Client disconnected');
  });
});

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
  console.log(`WebSocket Server listening on ws://localhost:${port}`);
});
