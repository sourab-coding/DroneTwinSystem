import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import TwinManager from './pages/TwinManager';
import TwinConfigWizard from './pages/TwinConfigWizard';
import ModelViewer from './pages/ModelViewer';
import Simulation from './pages/Simulation';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Navigate to="/twins" replace />} />
          <Route path="twins" element={<TwinManager />} />
          <Route path="twins/new" element={<TwinConfigWizard />} />
          <Route path="model" element={<ModelViewer />} />
        </Route>
        <Route path="/simulation" element={<Simulation />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
