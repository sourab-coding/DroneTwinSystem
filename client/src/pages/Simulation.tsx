import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { MapSelector } from '../components/MapSelector';
import { useNavigate } from 'react-router-dom';

export default function Simulation() {
  const navigate = useNavigate();

  return (
    <div className="h-screen w-screen relative bg-[#050B14] overflow-hidden">
      {/* Full Screen Map in 3D perspective */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none overflow-hidden">
        <div className="relative w-[300vw] h-[250vh] flex items-center justify-center">
          <div 
            className="absolute inset-0 pointer-events-auto"
            style={{ 
              transform: 'perspective(1500px) rotateX(55deg) scale(2) translateY(-15%)', 
              transformOrigin: 'center center',
              transition: 'transform 1s ease-out'
            }}
          >
            <MapSelector fullScreen={true} />
          </div>
        </div>
      </div>

      {/* Global Back Button */}
      <div className="absolute top-6 left-6 pointer-events-auto z-50">
        <button 
          onClick={() => navigate('/model')}
          className="flex items-center gap-2 bg-black/50 hover:bg-black/80 backdrop-blur-md text-white px-4 py-2 rounded-lg transition-colors border border-white/10"
        >
          <ArrowLeft size={16} /> Exit Simulation
        </button>
      </div>
    </div>
  );
}

