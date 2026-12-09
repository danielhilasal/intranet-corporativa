import { Link, Outlet } from 'react-router-dom';
import { useModulos } from '../context/ModulosContext';
import { Icono } from './Icono';

/**
 * Exige permiso (lectura o total) sobre un módulo en la empresa activa.
 * Es solo para la interfaz: las APIs de cada módulo también validan con requiereModulo en el backend.
 */
export function RutaModulo({ codigo }: { codigo: string }) {
  const { cargando, nivelDe } = useModulos();

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center text-body-md text-on-surface-variant" role="status">
        Verificando permisos…
      </div>
    );
  }

  if (nivelDe(codigo) === 'ninguno') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-gutter-md p-page-margin text-center">
        <Icono nombre="lock" tamano={48} className="text-on-surface-variant" />
        <h1 className="font-headline text-headline-md text-on-surface">No tienes acceso a este módulo</h1>
        <p className="max-w-md text-body-md text-on-surface-variant">
          Solicita el permiso a tu jefatura o al área de Sistemas. Si ya te lo asignaron, revisa que estés en la empresa correcta.
        </p>
        <Link to="/" className="foco inline-flex min-h-11 items-center rounded-sm px-gutter-md font-label text-label-lg text-primary hover:underline">
          Volver al portal
        </Link>
      </main>
    );
  }

  return <Outlet />;
}
