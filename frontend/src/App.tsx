import { Navigate, Route, Routes } from 'react-router-dom';
import { RutaModulo } from './components/RutaModulo';
import { RutaProtegida } from './components/RutaProtegida';
import { AppLayout } from './layouts/AppLayout';
import { KioskLayout } from './layouts/KioskLayout';
import { AdminPermisos } from './pages/AdminPermisos';
import { ComunicadoTV } from './pages/ComunicadoTV';
import { ControlCalidad } from './pages/ControlCalidad';
import { Login } from './pages/Login';
import { Portal } from './pages/Portal';
import { Tintoreria } from './pages/Tintoreria';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route path="/tv" element={<KioskLayout />}>
        <Route index element={<ComunicadoTV />} />
      </Route>

      <Route element={<RutaProtegida />}>
        <Route element={<AppLayout />}>
          <Route index element={<Portal />} />
          <Route element={<RutaProtegida roles={['ADMIN']} />}>
            <Route path="admin/permisos" element={<AdminPermisos />} />
          </Route>
        </Route>
        {/* Cada módulo exige permiso en la empresa activa (código = PortalModule.code) */}
        <Route element={<RutaModulo codigo="calidad" />}>
          <Route path="modulos/control-calidad" element={<ControlCalidad />} />
        </Route>
        <Route element={<RutaModulo codigo="tintoreria" />}>
          <Route path="modulos/tintoreria" element={<Tintoreria />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
