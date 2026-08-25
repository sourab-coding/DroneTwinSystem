import React, { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF, Environment, Html, Center, Sky, Clouds, Cloud } from '@react-three/drei';
import { useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { supabase } from '../supabaseClient';
import { AirportGround } from '../components/AirportGround';
import {
  Upload, Box, Cpu, Eye, ChevronRight, ChevronLeft,
  Layers, Plus, Trash2, CheckCircle, AlertCircle, Wind, Activity, PlaySquare
} from 'lucide-react';

// ─── Model registry stored in localStorage ───────────────────────────────────
const REGISTRY_KEY = 'uav_model_registry';

const DEFAULT_MODELS: ModelEntry[] = [
  {
    id: 'default-drone',
    name: 'UAV Drone',
    filename: 'drone.glb',
    addedAt: new Date().toISOString(),
  }
];

interface ModelEntry {
  id: string;
  name: string;
  filename: string; // e.g. "bayraktar_tb2.glb"  →  public/models/<filename>
  addedAt: string;
}

function loadRegistry(): ModelEntry[] {
  try {
    const saved = JSON.parse(localStorage.getItem(REGISTRY_KEY) || '[]');
    if (saved.length === 0) {
      saveRegistry(DEFAULT_MODELS);
      return DEFAULT_MODELS;
    }
    // Ensure default drone is always present
    const hasDefault = saved.some((m: ModelEntry) => m.filename === 'drone.glb');
    if (!hasDefault) {
      const updated = [DEFAULT_MODELS[0], ...saved];
      saveRegistry(updated);
      return updated;
    }
    return saved;
  } catch { return DEFAULT_MODELS; }
}
function saveRegistry(r: ModelEntry[]) {
  localStorage.setItem(REGISTRY_KEY, JSON.stringify(r));
}

// ─── GLTF Model Component ─────────────────────────────────────────────────────
function GltfModel({ url, isXray }: { url: string; isXray: boolean }) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  const clone = React.useMemo(() => {
    const c = scene.clone(true);
    c.traverse((child: any) => {
      if (child.isMesh) {
        if (isXray) {
          child.material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#e2e8f0'),
            transmission: 0.92,
            thickness: 1.0,
            roughness: 0.05,
            ior: 1.5,
            transparent: true,
          });
        } else {
          if (child.material) {
            child.material = child.material.clone();
            child.material.envMapIntensity = 1.5;
          }
        }
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return c;
  }, [scene, isXray]);

  // Compute bounding box and sit the model exactly on Y=0 (the tarmac)
  const [groundY, modelScale] = React.useMemo(() => {
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Lift the bottom of the bbox to sit on Y=0
    const lift = -box.min.y;
    // Scale so the model is roughly 12 units wide (wingspan)
    const targetSize = 12;
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = maxDim > 0 ? targetSize / maxDim : 1;
    return [lift * scale, scale];
  }, [clone]);

  return (
    // Rotate 90° so nose points ALONG the runway (Z axis), camera sees a 3/4 view
    <group ref={groupRef} scale={modelScale} position={[0, groundY, 0]} rotation={[0, Math.PI / 2, 0]}>
      <primitive object={clone} />
    </group>
  );
}

// ─── Wind Tunnel Particles (CFD Streamlines) ──────────────────────────────────
function WindTunnel() {
  const count = 1200;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Arrange in a circular grid ahead of the drone
  const particles = useMemo(() => {
    return Array.from({ length: count }, () => {
      const theta = Math.random() * Math.PI * 2;
      const r = Math.random() * 6; // radius from center
      return {
        baseX: Math.cos(theta) * r,
        baseY: Math.sin(theta) * r + 2.5, // centered around fuselage
        z: 30 + Math.random() * 40, // start ahead
        speed: 0.8 + Math.random() * 0.4
      };
    });
  }, [count]);

  const color = new THREE.Color();
  const colorArray = useMemo(() => new Float32Array(count * 3), [count]);

  useFrame(() => {
    if (!mesh.current) return;
    particles.forEach((p, i) => {
      p.z -= p.speed;
      if (p.z < -25) p.z = 30 + Math.random() * 10;

      // CFD Deflection: Push streams outward as they pass the drone body (Z: +5 to -10)
      let deflectX = 0;
      let deflectY = 0;
      let pressure = 0; // 0 = normal (blue), 1 = high pressure (green/yellow)

      if (p.z < 8 && p.z > -12) {
        // Distance from center of fuselage (approx X=0, Y=2.5)
        const dist = Math.sqrt(p.baseX * p.baseX + (p.baseY - 2.5) * (p.baseY - 2.5));
        if (dist < 3.5) {
           // Simulate a shockwave / body contour
           const push = Math.max(0, 3.5 - dist) * Math.sin(((8 - p.z) / 20) * Math.PI);
           deflectX = (p.baseX / (dist || 1)) * push * 1.5;
           deflectY = ((p.baseY - 2.5) / (dist || 1)) * push * 1.5;
           pressure = push / 3.5; // normalized 0 to 1
        }
      }

      dummy.position.set(p.baseX + deflectX, p.baseY + deflectY, p.z);
      dummy.scale.set(0.04, 0.04, 6 + pressure * 4); // Stretch based on pressure
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);

      // Color gradient: Cyan (low pressure) -> Green -> Yellow (high pressure)
      color.setHSL(0.5 - pressure * 0.35, 1.0, 0.5);
      color.toArray(colorArray, i * 3);
    });
    
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) {
      mesh.current.geometry.attributes.color.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <cylinderGeometry args={[1, 1, 1, 6]}>
        <instancedBufferAttribute attach="attributes-color" args={[colorArray, 3]} />
      </cylinderGeometry>
      <meshBasicMaterial vertexColors transparent opacity={0.6} blending={THREE.AdditiveBlending} />
    </instancedMesh>
  );
}

// ─── Config Details Tabs ──────────────────────────────────────────────────────
interface ConfigPagesProps { twin: any }
function ConfigPages({ twin }: ConfigPagesProps) {
  const [tab, setTab] = useState(0);

  const pages = [
    {
      title: 'UAV Platform',
      rows: [
        { label: 'Name', value: twin.name },
        { label: 'Type', value: twin.uav_type },
        { label: 'MTOW', value: `${twin.takeoff_weight} kg` },
        { label: 'Range', value: `${twin.mission_range} km` },
        { label: 'Altitude', value: `${twin.cruise_altitude} ft` },
      ],
    },
    {
      title: 'Engine',
      rows: [
        { label: 'Layout', value: twin.engines?.[0]?.engine_type },
        { label: 'Cylinders', value: twin.engines?.[0]?.cylinders },
        { label: 'Displacement', value: `${twin.engines?.[0]?.displacement} cc` },
        { label: 'Max RPM', value: twin.engines?.[0]?.max_rpm },
      ],
    },
    {
      title: 'Sensors',
      rows: [
        { label: 'RPM', value: twin.sensors?.rpm_enabled ? '✓ Active' : '✗ Off' },
        { label: 'CHT', value: twin.sensors?.cht_enabled ? '✓ Active' : '✗ Off' },
        { label: 'EGT', value: twin.sensors?.egt_enabled ? '✓ Active' : '✗ Off' },
      ],
    },
  ];

  const page = pages[tab];

  return (
    <div className="w-72 bg-black/65 backdrop-blur-md p-5 rounded-xl border border-white/10 shadow-2xl select-none">
      <h3 className="font-bold text-white flex items-center gap-2 mb-3 text-sm">
        <Box size={14} className="text-primary" /> {page.title}
      </h3>

      <div className="space-y-2 min-h-[100px]">
        {page.rows.map((r, i) => (
          <div key={i} className="flex justify-between border-b border-white/5 pb-1">
            <span className="text-xs text-slate-400">{r.label}</span>
            <span className="text-xs font-semibold text-slate-200">{r.value ?? '—'}</span>
          </div>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <button onClick={() => setTab(t => Math.max(0, t - 1))}
          disabled={tab === 0}
          className="p-1 rounded hover:bg-white/10 disabled:opacity-25">
          <ChevronLeft size={14} />
        </button>
        <div className="flex gap-1.5">
          {pages.map((_, i) => (
            <div key={i} onClick={() => setTab(i)} className={`h-1.5 rounded-full cursor-pointer transition-all ${i === tab ? 'bg-primary w-4' : 'bg-slate-600 w-1.5'}`} />
          ))}
        </div>
        <button onClick={() => setTab(t => Math.min(pages.length - 1, t + 1))}
          disabled={tab === pages.length - 1}
          className="p-1 rounded hover:bg-white/10 disabled:opacity-25">
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ModelViewer() {
  const navigate = useNavigate();
  const [twins, setTwins] = useState<any[]>([]);
  const [selectedTwinId, setSelectedTwinId] = useState('');
  const [models, setModels] = useState<ModelEntry[]>(loadRegistry());
  const [selectedModelId, setSelectedModelId] = useState(() => loadRegistry()[0]?.id || '');
  const [isXray, setIsXray] = useState(false);
  const [isWindTunnel, setIsWindTunnel] = useState(false);

  const [view, setView] = useState<'library' | 'viewer'>('library');
  const [addingModel, setAddingModel] = useState(false);
  const [newModelName, setNewModelName] = useState('');
  const [newModelFile, setNewModelFile] = useState<File | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  useEffect(() => { fetchTwins(); }, []);

  const fetchTwins = async () => {
    const { data } = await supabase
      .from('digital_twins')
      .select(`id, name, uav_type, takeoff_weight, cruise_altitude, mission_range,
        engines(engine_type, cylinders, displacement, max_rpm),
        sensors(rpm_enabled, cht_enabled, egt_enabled)`);
    setTwins(data || []);
    if (data?.length) setSelectedTwinId(data[0].id);
  };

  const selectedTwin = twins.find(t => t.id === selectedTwinId);
  const selectedModel = models.find(m => m.id === selectedModelId);
  const modelUrl = selectedModel ? `/models/${selectedModel.filename}` : null;

  // ── Add Model ──
  const handleAddModel = () => {
    if (!newModelName || !newModelFile) return;

    // Copy instruction – user must manually copy the file
    const entry: ModelEntry = {
      id: crypto.randomUUID(),
      name: newModelName,
      filename: newModelFile.name,
      addedAt: new Date().toISOString(),
    };
    const updated = [...models, entry];
    setModels(updated);
    saveRegistry(updated);
    setSelectedModelId(entry.id);
    setAddingModel(false);
    setNewModelName('');
    setNewModelFile(null);
    setCopyStatus('ok');
    setTimeout(() => setCopyStatus('idle'), 5000);
  };

  const handleRemoveModel = (id: string) => {
    const updated = models.filter(m => m.id !== id);
    setModels(updated);
    saveRegistry(updated);
    if (selectedModelId === id) setSelectedModelId('');
  };

  return (
    <div className="space-y-4 h-full flex flex-col -m-6 p-6">

      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">3D Model Inspector</h1>
          <p className="text-sm text-slate-400 mt-1">Load real UAV models and overlay your saved digital twin configurations.</p>
        </div>
        <div className="flex gap-3">
          {view === 'viewer' && (
            <button
              onClick={() => navigate('/simulation')}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors border border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)] animate-fade-in"
            >
              <PlaySquare size={16} /> Mission Simulation
            </button>
          )}
          
          <button
            onClick={() => setView('library')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors border ${
              view === 'library'
                ? 'bg-white/10 text-white border-white/20'
                : 'bg-transparent text-slate-400 border-white/5 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Layers size={16} /> Model Library
          </button>
          {selectedModel && (
            <button onClick={() => setView('viewer')}
              className="btn-primary py-2 px-4 flex items-center gap-2">
              <Eye size={16} /> Open 3D Viewer
            </button>
          )}
        </div>
      </div>

      {/* ── LIBRARY VIEW ── */}
      {view === 'library' && (
        <div className="flex-1 overflow-auto">
          
          {/* Copy reminder */}
          {copyStatus === 'ok' && (
            <div className="mb-4 p-4 rounded-xl bg-emerald-900/40 border border-emerald-500/40 flex items-start gap-3">
              <CheckCircle size={20} className="text-emerald-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-emerald-300 font-semibold">Model registered!</p>
                <p className="text-emerald-400/80 text-sm mt-1">
                  Make sure you have copied your <code className="bg-black/30 px-1 rounded">.glb</code> file to:{' '}
                  <code className="bg-black/30 px-1 rounded">c:\twinPro\client\public\models\</code>
                </p>
              </div>
            </div>
          )}

          {/* Instruction box */}
          <div className="mb-4 p-4 rounded-xl bg-blue-900/30 border border-blue-500/30 flex items-start gap-3">
            <AlertCircle size={20} className="text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="text-blue-300 font-semibold mb-1">How to add a model</p>
              <ol className="text-blue-400/80 space-y-1 list-decimal list-inside">
                <li>Download a <code className="bg-black/30 px-1 rounded">.glb</code> file from <a href="https://meshy.ai" target="_blank" className="underline">meshy.ai</a>, <a href="https://sketchfab.com" target="_blank" className="underline">Sketchfab</a>, or any other source.</li>
                <li>Copy the file to <code className="bg-black/30 px-1 rounded">c:\twinPro\client\public\models\</code></li>
                <li>Click <strong>"Add Model"</strong> below, enter a name, select the same file, and click <strong>Register</strong>.</li>
              </ol>
            </div>
          </div>

          {/* Add model form */}
          {addingModel ? (
            <div className="glass-panel p-6 rounded-xl mb-4 space-y-4 border border-primary/30">
              <h3 className="font-bold text-white text-lg">Register New UAV Model</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">Model Name</label>
                  <input
                    className="input-field w-full"
                    placeholder="e.g. Bayraktar TB2"
                    value={newModelName}
                    onChange={e => setNewModelName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1 block">GLB File (select the file you copied)</label>
                  <input
                    type="file" accept=".glb,.gltf"
                    className="input-field w-full text-sm"
                    onChange={e => setNewModelFile(e.target.files?.[0] || null)}
                  />
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setAddingModel(false)} className="btn-secondary">Cancel</button>
                <button
                  onClick={handleAddModel}
                  disabled={!newModelName || !newModelFile}
                  className="btn-primary disabled:opacity-40">
                  Register Model
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setAddingModel(true)}
              className="btn-secondary mb-4 flex items-center gap-2">
              <Plus size={16} /> Add Model
            </button>
          )}

          {/* Model grid */}
          {models.length === 0 ? (
            <div className="glass-panel rounded-xl py-16 text-center">
              <Box size={48} className="mx-auto text-slate-600 mb-4" />
              <p className="text-slate-400 font-semibold">No models added yet</p>
              <p className="text-slate-500 text-sm mt-1">Follow the steps above to add your first UAV 3D model.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {models.map(model => (
                <div
                  key={model.id}
                  className={`glass-panel p-5 rounded-xl border transition-all cursor-pointer ${selectedModelId === model.id ? 'border-primary/60 bg-primary/5' : 'border-slate-700/50 hover:border-slate-600'}`}
                  onClick={() => setSelectedModelId(model.id)}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/10">
                      <Box size={22} className="text-slate-300" />
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); handleRemoveModel(model.id); }}
                      className="p-1.5 text-slate-600 hover:text-red-400 rounded-lg hover:bg-red-900/20 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <h3 className="font-bold text-slate-200">{model.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 font-mono">{model.filename}</p>
                  <p className="text-xs text-slate-600 mt-2">{new Date(model.addedAt).toLocaleDateString()}</p>
                  {selectedModelId === model.id && (
                    <div className="mt-3 text-xs text-primary font-semibold">Selected ✓</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Config selector */}
          {models.length > 0 && selectedModel && (
            <div className="mt-6 glass-panel p-5 rounded-xl border border-slate-700/50">
              <h3 className="font-semibold text-slate-200 mb-3 flex items-center gap-2">
                <Cpu size={16} className="text-primary" /> Select Configuration to Apply
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {twins.map(t => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTwinId(t.id)}
                    className={`p-4 rounded-lg border cursor-pointer transition-all ${selectedTwinId === t.id ? 'border-primary/60 bg-primary/5 text-primary' : 'border-slate-700/50 text-slate-300 hover:border-slate-500'}`}
                  >
                    <p className="font-semibold text-sm">{t.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{t.uav_type} · {t.engines?.[0]?.engine_type}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── 3D VIEWER ── */}
      {view === 'viewer' && modelUrl && (
        <div className="flex-1 glass-panel rounded-xl overflow-hidden relative">

          {/* Left overlay: config */}
          <div className="absolute top-4 left-4 z-10 flex flex-col gap-3">
            {selectedTwin && <ConfigPages twin={selectedTwin} />}
          </div>

          {/* Right overlay: X-Ray & Tests */}
          <div className="absolute top-4 right-4 z-10 flex flex-col gap-2">
            
            <div className="bg-black/65 backdrop-blur-md p-2 rounded-xl border border-white/10 flex flex-col gap-2">
              
              <button
                onClick={() => setIsXray(!isXray)}
                className={`flex flex-col items-center justify-center gap-1 p-3 rounded-lg transition-all w-16 h-16 ${isXray ? 'bg-primary/20 text-primary border border-primary/50' : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
                title="Toggle Internal X-Ray View">
                <Eye size={22} />
                <span className="text-[9px] font-bold uppercase tracking-wider">X-Ray</span>
              </button>

              <button
                onClick={() => setIsWindTunnel(!isWindTunnel)}
                className={`flex flex-col items-center justify-center gap-1 p-3 rounded-lg transition-all w-16 h-16 ${isWindTunnel ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50' : 'text-slate-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
                title="Toggle Wind Tunnel CFD Test">
                <Wind size={22} />
                <span className="text-[9px] font-bold uppercase tracking-wider text-center leading-tight">Wind Test</span>
              </button>

            </div>

            {/* Config quick-select */}
            <div className="bg-black/65 backdrop-blur-md p-3 rounded-xl border border-white/10 w-48">
              <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">Config</p>
              <select
                className="input-field w-full text-xs"
                value={selectedTwinId}
                onChange={e => setSelectedTwinId(e.target.value)}>
                {twins.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>

          {/* Telemetry Overlay when testing */}
          {isWindTunnel && (
            <div className="absolute bottom-16 left-4 z-10 bg-black/65 backdrop-blur-md p-4 rounded-xl border border-emerald-500/30 w-64 animate-fade-in">
              <h3 className="font-bold text-emerald-400 flex items-center gap-2 mb-3 text-sm">
                <Activity size={16} className="animate-pulse" /> Aerodynamic CFD Test
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center border-b border-white/5 pb-1">
                  <span className="text-xs text-slate-400">Wind Speed</span>
                  <span className="text-xs font-mono text-white">124.5 kts</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1">
                  <span className="text-xs text-slate-400">Drag Coeff (Cd)</span>
                  <span className="text-xs font-mono text-emerald-300">0.0214</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1">
                  <span className="text-xs text-slate-400">Lift Force</span>
                  <span className="text-xs font-mono text-white">14.2 kN</span>
                </div>
                <div className="flex justify-between items-center border-b border-white/5 pb-1">
                  <span className="text-xs text-slate-400">AoA</span>
                  <span className="text-xs font-mono text-white">+2.4°</span>
                </div>
              </div>
            </div>
          )}

          <Canvas shadows camera={{ position: [20, 12, 20], fov: 35 }}>
            <color attach="background" args={[isWindTunnel ? '#38bdf8' : '#0a1220']} />
            
            {/* Dynamic Environment */}
            {!isWindTunnel ? (
              <fog attach="fog" args={['#0a1220', 80, 300]} />
            ) : (
              <fog attach="fog" args={['#38bdf8', 100, 400]} />
            )}

            <ambientLight intensity={0.35} color={isWindTunnel ? "#ffffff" : "#a0b8d8"} />
            <directionalLight position={[-10, 20, 15]} intensity={2.0} color="#f0f4ff" castShadow shadowMapSize={[2048,2048]} />
            <directionalLight position={[15, 8, -5]} intensity={0.6} color="#c0d0ff" />
            
            {!isWindTunnel && (
              <>
                <pointLight position={[0, 2, 0]} intensity={1.5} color="#fffbe0" distance={50} />
                <pointLight position={[-18, 4, 0]} intensity={1.0} color="#fffbe0" distance={35} />
                <pointLight position={[18, 4, 0]} intensity={1.0} color="#fffbe0" distance={35} />
              </>
            )}

            <Suspense fallback={
              <Html center>
                <div className="text-white text-sm animate-pulse bg-black/60 px-4 py-2 rounded-lg">Loading model…</div>
              </Html>
            }>
              <Environment preset={isWindTunnel ? "dawn" : "night"} />
              <GltfModel url={modelUrl} isXray={isXray} />
              
              {/* Sky Background for Wind Tunnel */}
              {isWindTunnel && (
                <>
                  <Sky sunPosition={[100, 20, 100]} turbidity={0.1} rayleigh={0.5} />
                  <Clouds material={THREE.MeshBasicMaterial}>
                    <Cloud segments={20} bounds={[50, 10, 50]} volume={15} color="#ffffff" position={[0, -10, -50]} speed={0.4} />
                    <Cloud segments={20} bounds={[50, 10, 50]} volume={15} color="#ffffff" position={[40, 20, -60]} speed={0.4} />
                    <Cloud segments={20} bounds={[50, 10, 50]} volume={15} color="#ffffff" position={[-40, -5, -40]} speed={0.4} />
                  </Clouds>
                </>
              )}
            </Suspense>

            {isWindTunnel && <WindTunnel />}

            {/* Hide airport ground during in-air wind tunnel test */}
            {!isWindTunnel && <AirportGround />}
            
            <OrbitControls makeDefault />
          </Canvas>

          <button
            onClick={() => setView('library')}
            className="absolute bottom-4 right-4 text-xs text-slate-500 hover:text-white bg-black/50 px-3 py-1.5 rounded-lg backdrop-blur">
            ← Back to Library
          </button>
        </div>
      )}

      {view === 'viewer' && !modelUrl && (
        <div className="flex-1 glass-panel rounded-xl flex items-center justify-center text-slate-500">
          <div className="text-center">
            <Box size={48} className="mx-auto mb-4 opacity-30" />
            <p>No model selected. Go back to the library and choose a model.</p>
            <button onClick={() => setView('library')} className="btn-secondary mt-4">← Library</button>
          </div>
        </div>
      )}
    </div>
  );
}
