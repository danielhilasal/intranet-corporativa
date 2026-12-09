import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { solicitar } from '../api/cliente';
import { DEPARTAMENTOS_PORTAL } from '../data/demo';
import type { DepartamentoPortal, NivelPermiso } from '../types';
import { MODO_DEMO, useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

interface ValorModulos {
  /** Solo los módulos con permiso en la empresa activa (el resto no se muestra). */
  modulos: DepartamentoPortal[];
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  nivelDe: (codigo: string) => NivelPermiso;
}

const ModulosContext = createContext<ValorModulos | null>(null);

/**
 * Módulos permitidos al usuario en su empresa activa (GET /api/portal/modulos).
 * Se recargan al cambiar de usuario o empresa y cuando el backend avisa por Socket.io
 * que un administrador cambió sus permisos.
 */
export function ModulosProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const { socket } = useSocket();
  const [modulos, setModulos] = useState<DepartamentoPortal[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const usuarioId = usuario?.id;
  const empresa = usuario?.empresaActiva;
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!usuarioId) {
      setModulos([]);
      setCargando(false);
      return;
    }
    if (MODO_DEMO) {
      setModulos(DEPARTAMENTOS_PORTAL.filter((d) => d.nivel !== 'ninguno'));
      setCargando(false);
      return;
    }

    let vigente = true;
    setCargando(true);
    setError(null);
    solicitar<DepartamentoPortal[]>('/portal/modulos')
      .then((lista) => {
        if (vigente) setModulos(lista);
      })
      .catch((e: unknown) => {
        if (vigente) setError(e instanceof Error ? e.message : 'No se pudieron cargar los módulos.');
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [usuarioId, empresa, version]);

  useEffect(() => {
    if (!socket) return;
    socket.on('permisos:actualizados', recargar);
    return () => {
      socket.off('permisos:actualizados', recargar);
    };
  }, [socket, recargar]);

  const nivelDe = useCallback(
    (codigo: string): NivelPermiso => modulos.find((m) => m.id === codigo)?.nivel ?? 'ninguno',
    [modulos],
  );

  const valor = useMemo(
    () => ({ modulos, cargando, error, recargar, nivelDe }),
    [modulos, cargando, error, recargar, nivelDe],
  );
  return <ModulosContext.Provider value={valor}>{children}</ModulosContext.Provider>;
}

export function useModulos(): ValorModulos {
  const valor = useContext(ModulosContext);
  if (!valor) throw new Error('useModulos debe usarse dentro de <ModulosProvider>');
  return valor;
}
