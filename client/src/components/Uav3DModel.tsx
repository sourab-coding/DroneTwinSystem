import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshTransmissionMaterial, Environment } from '@react-three/drei';
import * as THREE from 'three';

interface Uav3DModelProps {
  engineType: string;
  cylinders: number;
  isXray: boolean;
}

// The Bayraktar TB2 is the model we're building here.
// Key features: inverted V-tail, high straight wings, pusher prop, EO/IR gimbal, MAM missiles
export function Uav3DModel({ engineType, cylinders, isXray }: Uav3DModelProps) {
  const propRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (propRef.current) propRef.current.rotation.z -= 0.35;
  });

  // ── MATERIAL FACTORIES ──────────────────────────────────────────────────
  const bodyMat = () => isXray ? (
    <MeshTransmissionMaterial backside thickness={1.0} roughness={0.05} transmission={1}
      ior={1.5} chromaticAberration={0.04} color="#e2e8f0" transparent />
  ) : (
    <meshPhysicalMaterial color="#8e9eab" metalness={0.05} roughness={0.65}
      clearcoat={0.4} clearcoatRoughness={0.3} envMapIntensity={0.8} />
  );

  const wingMat = () => isXray ? (
    <meshStandardMaterial color="#ffffff" opacity={0.12} transparent />
  ) : (
    <meshPhysicalMaterial color="#8e9eab" metalness={0.05} roughness={0.65} envMapIntensity={0.8} />
  );

  const darkMat = () => (
    <meshPhysicalMaterial color="#1c1917" metalness={0.6} roughness={0.4} />
  );

  const missileMat = () => (
    <meshPhysicalMaterial color="#3d3d3d" metalness={0.3} roughness={0.7} />
  );

  const metalMat = (col = '#b0b8c1') => (
    <meshPhysicalMaterial color={col} metalness={0.85} roughness={0.2} />
  );

  const engineCylMat = () => (
    <meshPhysicalMaterial
      color={isXray ? '#ef4444' : '#451a1a'}
      emissive={isXray ? '#ff2222' : '#000'}
      emissiveIntensity={isXray ? 6 : 0}
      metalness={1} roughness={0.05}
    />
  );

  // ── FUSELAGE (LatheGeometry – smooth revolution around Z turned sideways) ─
  // Profile points [radius, z] define the TB2 silhouette:
  // Nose is at z=+7, tail at z=-7
  const fuselageGeo = useMemo(() => {
    const pts = [
      [0.01, 7.5],   // nose tip
      [0.12, 7.0],
      [0.30, 6.5],
      [0.50, 6.0],
      [0.65, 5.2],
      [0.75, 4.0],   // shoulder
      [0.82, 2.5],
      [0.86, 1.0],
      [0.88, 0.0],   // widest
      [0.86, -1.5],
      [0.82, -3.0],
      [0.76, -4.5],
      [0.64, -5.5],
      [0.48, -6.2],
      [0.30, -6.8],
      [0.12, -7.2],
      [0.01, -7.5],  // tail tip
    ].map(([r, y]) => new THREE.Vector2(r, y));

    return new THREE.LatheGeometry(pts, 64);
  }, []);

  // ── AIRFOIL WING cross-section (NACA 4412-ish) extruded along span ──────
  const halfWingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    // chord length = 1, from LE (0,0) to TE (1,0)
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.15, 0.14, 0.55, 0.12, 1.0, 0);  // upper
    shape.bezierCurveTo(0.55, -0.04, 0.15, -0.02, 0, 0);   // lower

    const ext: THREE.ExtrudeGeometryOptions = {
      steps: 2,
      depth: 8.5,          // half-span ≈ 8.5 units (TB2 wingspan ~12m, fuse ~1m each side)
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 4,
    };
    const geo = new THREE.ExtrudeGeometry(shape, ext);
    geo.center();
    return geo;
  }, []);

  // ── INVERTED V-TAIL SURFACE ────────────────────────────────────────────
  const vTailGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-0.6, 0);
    shape.quadraticCurveTo(-1.1, 1.2, -1.2, 3.0);  // swept leading edge
    shape.lineTo(-0.5, 3.0);                         // trailing edge tip
    shape.quadraticCurveTo(-0.4, 1.2, 0, 0);

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
    });
  }, []);

  // ── MAM-L MISSILE BODY ────────────────────────────────────────────────
  const missileGeo = useMemo(() => new THREE.CylinderGeometry(0.09, 0.07, 1.6, 24), []);

  const Missile = ({ pos }: { pos: [number, number, number] }) => (
    <group position={pos}>
      {/* Pylon strut */}
      <mesh>
        <boxGeometry args={[0.11, 0.45, 0.45]} />
        {bodyMat()}
      </mesh>
      {/* Body */}
      <mesh geometry={missileGeo} position={[0, -0.75, 0]}>
        {missileMat()}
      </mesh>
      {/* Nose cone */}
      <mesh position={[0, -1.6, 0]}>
        <coneGeometry args={[0.09, 0.4, 24]} />
        {missileMat()}
      </mesh>
      {/* Rear fins (4x) */}
      {[0, 1, 2, 3].map(i => (
        <mesh key={i} position={[0, -1.45, 0]} rotation={[0, 0, (Math.PI / 2) * i]}>
          <boxGeometry args={[0.35, 0.03, 0.25]} />
          {missileMat()}
        </mesh>
      ))}
    </group>
  );

  // ── LANDING GEAR ──────────────────────────────────────────────────────
  const Wheel = ({ pos, r = 0.22 }: { pos: [number, number, number]; r?: number }) => (
    <group position={pos}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[r, r, 0.15, 32]} />
        <meshStandardMaterial color="#111111" roughness={0.95} />
      </mesh>
      {/* Hubcap */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0.09, 0, 0]}>
        <cylinderGeometry args={[r * 0.5, r * 0.5, 0.04, 16]} />
        {metalMat('#888')}
      </mesh>
    </group>
  );

  const LegStrut = ({ from, to }: { from: [number, number, number]; to: [number, number, number] }) => {
    const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const len = dir.length();
    const mid: [number, number, number] = [
      (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2
    ];
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), dir.clone().normalize()
    );
    return (
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[0.04, 0.04, len, 12]} />
        {metalMat('#cccccc')}
      </mesh>
    );
  };

  // ── ENGINE INTERNALS ─────────────────────────────────────────────────
  const EngineInternals = () => {
    if (!isXray) return null;
    const count = Math.min(Math.max(cylinders, 2), 8);
    const positions: [number, number, number][] = [];

    if (engineType.includes('Flat')) {
      for (let i = 0; i < count / 2; i++) {
        positions.push([-0.35, 0, (i * 0.55) - 0.4], [0.35, 0, (i * 0.55) - 0.4]);
      }
    } else if (engineType === 'Radial') {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        positions.push([Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0]);
      }
    } else {
      for (let i = 0; i < count; i++) {
        positions.push([0, (i * 0.4) - ((count - 1) * 0.2), 0]);
      }
    }

    return (
      <group position={[0, 0, -3.5]}>
        <mesh>
          <boxGeometry args={[0.9, 0.75, 2.5]} />
          <meshPhysicalMaterial color="#1c1917" opacity={0.35} transparent metalness={0.8} />
        </mesh>
        {positions.map((p, i) => (
          <mesh key={i} position={p} rotation={engineType.includes('Flat') ? [0, 0, Math.PI / 2] : [0, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.65, 28]} />
            {engineCylMat()}
          </mesh>
        ))}
        {/* Crankshaft */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -1.2]}>
          <cylinderGeometry args={[0.06, 0.06, 1.2, 16]} />
          {metalMat('#e0e0e0')}
        </mesh>
      </group>
    );
  };

  // ─────────────────────────────────────────────────────────────────────
  // SCENE ASSEMBLY
  // ─────────────────────────────────────────────────────────────────────
  return (
    <group scale={0.72}>
      <Environment preset="dawn" />

      {/* ── FUSELAGE ── */}
      {/* The TB2 is wider than tall – scale x more than y */}
      <mesh geometry={fuselageGeo} scale={[1.2, 1.0, 1.0]}>
        {bodyMat()}
      </mesh>

      {/* ── CHIN / NOSE CAMERA FAIRING ── */}
      <group position={[0, -0.72, 5.8]}>
        <mesh>
          <cylinderGeometry args={[0.28, 0.28, 0.4, 32]} />
          {darkMat()}
        </mesh>
        <mesh position={[0, -0.28, 0]}>
          <sphereGeometry args={[0.36, 48, 48]} />
          <meshPhysicalMaterial color="#0a0a0a" metalness={1} roughness={0} clearcoat={1} />
        </mesh>
      </group>

      {/* ── PITOT TUBE ── */}
      <mesh position={[0, 0.22, 8.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.012, 1.3, 12]} />
        {metalMat()}
      </mesh>

      {/* ── WINGS (high-mounted, slight dihedral) ── */}
      {/* Right */}
      <mesh geometry={halfWingGeo}
        position={[0.88 + 4.25, 0.35, 1.5]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[1.6, 1.6, 1]}>
        {wingMat()}
      </mesh>
      {/* Left (mirrored) */}
      <mesh geometry={halfWingGeo}
        position={[-(0.88 + 4.25), 0.35, 1.5]}
        rotation={[Math.PI / 2, 0, Math.PI]}
        scale={[1.6, 1.6, 1]}>
        {wingMat()}
      </mesh>

      {/* ── INVERTED V-TAIL ── */}
      {/* Left tail surface (pivots left-down) */}
      <mesh geometry={vTailGeo}
        position={[-0.06, -0.55, -6.1]}
        rotation={[-0.15, -0.22, -0.72]}>
        {wingMat()}
      </mesh>
      {/* Right tail surface */}
      <mesh geometry={vTailGeo}
        position={[0.06, -0.55, -6.1]}
        rotation={[-0.15, 0.22, 0.72]}>
        {wingMat()}
      </mesh>

      {/* ── PUSHER PROPELLER ── */}
      <group position={[0, 0, -7.6]} ref={propRef}>
        {/* Hub */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.45, 32]} />
          {darkMat()}
        </mesh>
        {/* 3 blades – tapered from hub to tip */}
        {[0, 1, 2].map(i => (
          <mesh key={i} rotation={[0, 0, (Math.PI * 2 / 3) * i]}>
            <boxGeometry args={[4.2, 0.07, 0.22]} />
            {darkMat()}
          </mesh>
        ))}
        {/* Spinner cone */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.35, 0]}>
          <coneGeometry args={[0.22, 0.5, 32]} />
          {darkMat()}
        </mesh>
      </group>

      {/* ── MAIN LANDING GEAR (left) ── */}
      <LegStrut from={[-1.6, 0.0, 0.8]} to={[-1.9, -1.55, 0.8]} />
      <LegStrut from={[-1.5, 0.2, 0.8]} to={[-1.9, -1.55, 0.8]} />
      <Wheel pos={[-1.9, -1.8, 0.8]} r={0.24} />

      {/* ── MAIN LANDING GEAR (right) ── */}
      <LegStrut from={[1.6, 0.0, 0.8]} to={[1.9, -1.55, 0.8]} />
      <LegStrut from={[1.5, 0.2, 0.8]} to={[1.9, -1.55, 0.8]} />
      <Wheel pos={[1.9, -1.8, 0.8]} r={0.24} />

      {/* ── NOSE LANDING GEAR ── */}
      <LegStrut from={[0, -0.3, 5.2]} to={[0, -1.55, 5.4]} />
      <Wheel pos={[0, -1.75, 5.4]} r={0.19} />

      {/* ── WEAPON PYLONS + MAM-L MISSILES ── */}
      {/* Right wing – inner + outer */}
      <Missile pos={[2.8, -0.3, 1.8]} />
      <Missile pos={[5.5, -0.28, 1.4]} />
      {/* Left wing – inner + outer */}
      <Missile pos={[-2.8, -0.3, 1.8]} />
      <Missile pos={[-5.5, -0.28, 1.4]} />

      {/* ── ENGINE INTERNALS (X-Ray mode) ── */}
      <EngineInternals />
    </group>
  );
}
