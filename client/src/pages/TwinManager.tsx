import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { Cpu, Trash2, Shield, Activity, Calendar } from 'lucide-react';

interface DigitalTwin {
  id: string;
  name: string;
  createdAt: string;
  uav: {
    uavType: string;
    takeoff_weight: number;
    cruise_altitude: number;
    mission_range: number;
  };
  engines: {
    name: string;
    engine_type: string;
    cylinders: number;
  }[];
}

export default function TwinManager() {
  const [twins, setTwins] = useState<DigitalTwin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTwins();
  }, []);

  const fetchTwins = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('digital_twins')
        .select(`
          id, name, created_at, uav_type, takeoff_weight, cruise_altitude, mission_range,
          engines (
            name, engine_type, cylinders
          )
        `);
      
      if (error) throw error;

      // Map Supabase schema to component state format
      const formattedTwins = data?.map(twin => ({
        id: twin.id,
        name: twin.name,
        createdAt: twin.created_at,
        uav: {
          uavType: twin.uav_type,
          takeoffWeight: twin.takeoff_weight,
          cruiseAltitude: twin.cruise_altitude,
          missionRange: twin.mission_range
        },
        engines: twin.engines
      })) as any;

      setTwins(formattedTwins || []);
    } catch (err) {
      console.error('Error fetching twins from Supabase:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this Digital Twin configuration?')) {
      try {
        const { error } = await supabase
          .from('digital_twins')
          .delete()
          .eq('id', id);
        
        if (error) throw error;
        
        fetchTwins();
      } catch (err) {
        console.error('Error deleting twin:', err);
      }
    }
  };

  return (
    <div className="space-y-6">
      
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">Digital Twin Manager</h1>
          <p className="text-slate-400 mt-1">Manage, delete, and view configurations of your aero twin simulations.</p>
        </div>
        <Link to="/twins/new" className="btn-primary">
          Create New Twin
        </Link>
      </div>

      {loading ? (
        <p className="text-slate-400 py-10 text-center">Loading configurations...</p>
      ) : twins.length === 0 ? (
        <div className="glass-panel text-center py-16 space-y-4">
          <Cpu className="mx-auto text-slate-600" size={56} />
          <div>
            <h3 className="text-xl font-bold text-slate-300">No Digital Twins Found</h3>
            <p className="text-slate-500 mt-1">Create a digital twin to model UAV performance, engine diagnostics, and environments.</p>
          </div>
          <Link to="/twins/new" className="btn-primary inline-flex">
            Get Started
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {twins.map(twin => (
            <div key={twin.id} className="glass-panel p-6 flex flex-col justify-between border border-slate-700/60 hover:border-slate-600 transition-all">
              <div className="space-y-4">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-primary/20 text-primary">
                      <Cpu size={24} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-200">{twin.name}</h3>
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Calendar size={12} /> {new Date(twin.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDelete(twin.id)} 
                    className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-800/80 rounded-lg transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 py-2 border-y border-slate-700/30 text-sm">
                  <div>
                    <span className="text-slate-400 text-xs block">UAV platform</span>
                    <span className="font-semibold text-slate-200">{twin.uav.uavType}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-xs block">Engine Specs</span>
                    <span className="font-semibold text-slate-200">{twin.engines?.[0]?.engine_type} ({twin.engines?.[0]?.cylinders} Cyl)</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-xs block">Mission Range</span>
                    <span className="font-semibold text-slate-200">{twin.uav.missionRange} km</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-xs block">Cruise Altitude</span>
                    <span className="font-semibold text-slate-200">{twin.uav.cruiseAltitude.toLocaleString()} ft</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Link to="/simulate/new" className="btn-primary flex-1 py-2 text-center text-sm">
                  <Activity size={16} /> Run Simulation
                </Link>
                <button className="btn-secondary py-2 text-sm flex items-center gap-1.5" disabled>
                  <Shield size={16} className="text-slate-500" /> Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
