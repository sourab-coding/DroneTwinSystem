import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useMap } from 'react-leaflet';
import * as THREE from 'three';
import L from 'leaflet';
import { createPortal } from 'react-dom';

const CityBuildings = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  const buildings = useMemo(() => {
    const b = [];
    // The coordinate system is fixed to 1000 units (representing ~50km)
    // 1 unit = 50 meters.
    const gridSize = 1000; 
    const blockSize = 1.2; // 60 meters
    const roadWidth = 0.4; // 20 meters

    for (let x = -gridSize/2; x < gridSize/2; x += blockSize + roadWidth) {
      for (let z = -gridSize/2; z < gridSize/2; z += blockSize + roadWidth) {
        
        // Randomly skip to create realistic density
        if (Math.random() > 0.4) continue; 

        // Leave gap for center point / runway
        if (Math.abs(x) < 20 && Math.abs(z) < 15) continue;

        const numBuildings = Math.floor(Math.random() * 3) + 1;
        for (let i = 0; i < numBuildings; i++) {
          const bx = x + (Math.random() - 0.5) * (blockSize * 0.8);
          const bz = z + (Math.random() - 0.5) * (blockSize * 0.8);
          
          let height = 0.2 + Math.random() * 0.5; // base residential height (10-25m)
          
          // Dense commercial / city center areas
          if (Math.abs(x + 50) < 40 && Math.abs(z - 20) < 40) { 
            height += Math.random() * 2; 
          } 
          if (Math.abs(x - 80) < 30 && Math.abs(z + 40) < 30) { 
            height += Math.random() * 3; 
          }
          
          b.push({ x: bx, y: height / 2, z: bz, h: height, w: 0.4 + Math.random() * 0.6, d: 0.4 + Math.random() * 0.6 });
        }
      }
    }
    return b;
  }, []);

  useEffect(() => {
    if (meshRef.current) {
      for(let i = 0; i < buildings.length; i++) {
        dummy.position.set(buildings[i].x, buildings[i].y, buildings[i].z);
        dummy.scale.set(buildings[i].w, buildings[i].h, buildings[i].d);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [buildings, dummy]);

  return (
    <instancedMesh ref={meshRef} args={[undefined as any, undefined as any, buildings.length]} castShadow receiveShadow>
      <boxGeometry />
      <meshStandardMaterial color="#b5b5ac" roughness={0.8} metalness={0.1} />
    </instancedMesh>
  );
};

const CameraController = () => {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 1000, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
};

export function ThreeCityOverlay({ position }: { position: [number, number] }) {
  const map = useMap();
  const [portalNode] = useState(() => document.createElement("div"));
  const [key, setKey] = useState(0);
  
  useEffect(() => {
    const pane = map.getPane("overlayPane");
    if (pane) pane.appendChild(portalNode);

    // 0.22 degrees is roughly 25km. So +/- 0.22 creates a 50km x 50km square.
    const bounds = L.latLngBounds(
      [position[0] - 0.22, position[1] - 0.22],
      [position[0] + 0.22, position[1] + 0.22]
    );

    const updatePosition = () => {
      const nw = map.latLngToLayerPoint(bounds.getNorthWest());
      const se = map.latLngToLayerPoint(bounds.getSouthEast());
      
      portalNode.style.position = "absolute";
      portalNode.style.left = `${nw.x}px`;
      portalNode.style.top = `${nw.y}px`;
      portalNode.style.width = `${se.x - nw.x}px`;
      portalNode.style.height = `${se.y - nw.y}px`;
      portalNode.style.pointerEvents = "none";
      portalNode.style.zIndex = "1000";
      
      // Force R3F to resize its internal buffers when the DOM node drastically changes size
      setKey(k => k + 1);
    };

    updatePosition();
    map.on("zoom", updatePosition);

    return () => {
      map.off("zoom", updatePosition);
      if (pane && portalNode.parentNode === pane) {
        pane.removeChild(portalNode);
      }
    };
  }, [map, position, portalNode]);

  return createPortal(
    <div style={{ width: "100%", height: "100%", overflow: "visible" }}>
      <Canvas key={key} orthographic camera={{ left: -500, right: 500, top: 500, bottom: -500, near: 0.1, far: 5000 }} gl={{ alpha: true }}>
        <ambientLight intensity={1.5} color="#ffffff" />
        <directionalLight position={[-500, 1000, 500]} intensity={3.5} color="#ffffff" castShadow />
        <CameraController />
        <CityBuildings />
      </Canvas>
    </div>,
    portalNode
  );
}
