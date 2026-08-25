import React, { useMemo } from 'react';
import { MapContainer, TileLayer, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { ThreeCityOverlay } from './ThreeBuildingMarker';

// Fix leaflet default icons issue in react
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Indian Army Flight Test Location (Ambala Domestic Airport)
const TEST_RANGE_CENTER: [number, number] = [30.3695, 76.8166];
const RADIUS_METERS = 100000;

// 100km max bounds around Ambala
const maxBounds = L.latLngBounds(
  [29.4695, 75.9166], // South-West
  [31.2695, 77.7166]  // North-East
);

export function MapSelector({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={fullScreen ? "absolute inset-0 h-full w-full z-0" : "h-48 w-full rounded-xl overflow-hidden border border-white/10 mt-4 relative z-0"}>
      <MapContainer 
        center={TEST_RANGE_CENTER} 
        zoom={12} 
        style={{ height: '100%', width: '100%' }} 
        attributionControl={false} 
        zoomControl={!fullScreen}
      >
        {/* Dark Mode CartoDB Tile Layer */}
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {/* 3D Realistic City Buildings Overlay */}
        <ThreeCityOverlay position={TEST_RANGE_CENTER} />

        {/* Red circular border for the 100km radius */}
        <Circle 
          center={TEST_RANGE_CENTER}
          radius={RADIUS_METERS}
          pathOptions={{ color: '#ef4444', fill: false, weight: 2, dashArray: "10, 10" }}
        />
      </MapContainer>
    </div>
  );
}
