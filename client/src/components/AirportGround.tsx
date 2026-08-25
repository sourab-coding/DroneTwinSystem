import React, { useMemo } from 'react';
import * as THREE from 'three';

// Full procedural airport runway environment built with Three.js
export function AirportGround() {
  // ── Tarmac apron (large dark asphalt pad) ──────────────────────────────
  const apronGeo = useMemo(() => new THREE.PlaneGeometry(200, 200), []);

  // ── Runway geometry (narrower, longer strip) ───────────────────────────
  const runwayGeo = useMemo(() => new THREE.PlaneGeometry(18, 260), []);

  // ── Runway center-line dashes ──────────────────────────────────────────
  const centerDashes = useMemo(() => {
    const items: { z: number }[] = [];
    for (let z = -110; z < 110; z += 14) items.push({ z });
    return items;
  }, []);

  // ── Threshold markings (bars across the runway ends) ───────────────────
  const thresholdBars = useMemo(() => {
    const bars: { x: number; z: number }[] = [];
    for (let x = -7; x <= 7; x += 3.5) {
      bars.push({ x, z: -105 });
      bars.push({ x, z: 105 });
    }
    return bars;
  }, []);

  // ── Edge lights ────────────────────────────────────────────────────────
  const edgeLights = useMemo(() => {
    const lights: { x: number; z: number }[] = [];
    for (let z = -120; z <= 120; z += 15) {
      lights.push({ x: -9.5, z });
      lights.push({ x: 9.5, z });
    }
    return lights;
  }, []);

  // ── Touchdown zone stripes ─────────────────────────────────────────────
  const tdzStripes = useMemo(() => {
    const stripes: { z: number }[] = [];
    for (const offset of [-75, -60, -45, 45, 60, 75]) stripes.push({ z: offset });
    return stripes;
  }, []);

  return (
    <group rotation={[0, 0, 0]}>

      {/* ── APRON / TARMAC ── */}
      <mesh geometry={apronGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <meshStandardMaterial color="#1a1c1e" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* ── RUNWAY SURFACE ── */}
      <mesh geometry={runwayGeo} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#2a2c2f" roughness={0.9} metalness={0.05} />
      </mesh>

      {/* ── RUNWAY EDGES (yellow/white paint) ── */}
      {[-8.9, 8.9].map((x, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.001, 0]}>
          <planeGeometry args={[0.25, 250]} />
          <meshStandardMaterial color="#e8e0b0" roughness={0.8} />
        </mesh>
      ))}

      {/* ── CENTER LINE DASHES ── */}
      {centerDashes.map((d, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, d.z]}>
          <planeGeometry args={[0.35, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0.7} />
        </mesh>
      ))}

      {/* ── THRESHOLD BARS ── */}
      {thresholdBars.map((b, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[b.x, 0.002, b.z]}>
          <planeGeometry args={[2.5, 6]} />
          <meshStandardMaterial color="#ffffff" roughness={0.7} />
        </mesh>
      ))}

      {/* ── TOUCHDOWN ZONE STRIPES ── */}
      {tdzStripes.map((s, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, s.z]}>
          <planeGeometry args={[14, 1.5]} />
          <meshStandardMaterial color="#ffffff" roughness={0.7} />
        </mesh>
      ))}

      {/* ── RUNWAY NUMBER "28" paint (at one end) ── */}
      {/* Simple block representing the painted number zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, -95]}>
        <planeGeometry args={[5, 8]} />
        <meshStandardMaterial color="#cccccc" roughness={0.7} opacity={0.6} transparent />
      </mesh>

      {/* ── EDGE LIGHTS (white post lights) ── */}
      {edgeLights.map((l, i) => (
        <group key={i} position={[l.x, 0, l.z]}>
          {/* Post */}
          <mesh>
            <cylinderGeometry args={[0.05, 0.05, 0.6, 8]} />
            <meshStandardMaterial color="#555555" />
          </mesh>
          {/* Light dome */}
          <mesh position={[0, 0.38, 0]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial
              color={Math.abs(l.z) > 100 ? '#ff4444' : '#fffbe0'}
              emissive={Math.abs(l.z) > 100 ? '#ff2222' : '#fff8cc'}
              emissiveIntensity={2.5}
            />
          </mesh>
        </group>
      ))}

      {/* ── PAPI LIGHTS (left side, 4-bar) ── */}
      {[0, 1, 2, 3].map(i => (
        <group key={i} position={[-11 - i * 1.5, 0, 90]}>
          <mesh>
            <boxGeometry args={[1.0, 0.4, 0.6]} />
            <meshStandardMaterial color="#333333" />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.8, 0.08, 0.4]} />
            <meshStandardMaterial
              color={i < 2 ? '#ff3333' : '#ffffff'}
              emissive={i < 2 ? '#ff0000' : '#ffffff'}
              emissiveIntensity={3}
            />
          </mesh>
        </group>
      ))}

      {/* ── FAR TARMAC EXTENSION (feels infinite) ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -200]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#181a1c" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 200]}>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#181a1c" roughness={0.95} />
      </mesh>

      {/* ── AMBIENT FOG PLANES (creates depth haze at edges) ── */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#111315" roughness={1} />
      </mesh>
    </group>
  );
}
