import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { 
  Activity, LayoutDashboard, Database, 
  Settings, PlaySquare, HeartPulse, 
  BarChart3, FileText, Server, AlertTriangle, Box
} from 'lucide-react';

export default function MainLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      
      {/* Collapsible Sidebar on Hover */}
      <aside className="group w-16 hover:w-64 transition-all duration-300 ease-in-out bg-surface border-r border-slate-700/50 flex flex-col z-50">
        
        <div className="flex-1 overflow-y-auto py-4 custom-scrollbar overflow-x-hidden">
          <nav className="px-2 space-y-6">
            
            <div>
              <p className="px-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap">Digital Twins</p>
              <SidebarLink to="/twins" icon={<Database size={20} className="flex-shrink-0" />} label="Twin Manager" />
              <SidebarLink to="/twins/new" icon={<Settings size={20} className="flex-shrink-0" />} label="Twin Configuration" />
              <SidebarLink to="/model" icon={<Box size={20} className="flex-shrink-0" />} label="3D Model Viewer" />
            </div>
            
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative bg-transparent">
        <div className="relative z-10 p-6 h-full">
          <Outlet />
        </div>
      </main>
      
    </div>
  );
}

function SidebarLink({ to, icon, label }: { to: string, icon: React.ReactNode, label: string }) {
  return (
    <NavLink 
      to={to} 
      className={({isActive}) => `
        flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 mb-1 whitespace-nowrap overflow-hidden
        ${isActive 
          ? 'bg-white/10 text-white border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.1)]' 
          : 'text-neutral-500 hover:text-white hover:bg-white/5'
        }
      `}
      title={label}
    >
      {icon}
      <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 delay-75">{label}</span>
    </NavLink>
  );
}
