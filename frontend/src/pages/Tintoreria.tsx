import { VistaDetalleEntidad } from '../components/modulo/VistaDetalleEntidad';
import { DETALLE_TINTORERIA, OPCIONES_TINTORERIA } from '../data/demo';
import { ModuloLayout } from '../layouts/ModuloLayout';

/** Pantalla Stitch "Módulo — Tintorería" (resumen de tina). Datos de ejemplo. */
export function Tintoreria() {
  return (
    <ModuloLayout departamento="Tintorería" opciones={OPCIONES_TINTORERIA} placeholderBusqueda="Buscar tina, receta, orden…">
      <VistaDetalleEntidad datos={DETALLE_TINTORERIA} />
    </ModuloLayout>
  );
}
