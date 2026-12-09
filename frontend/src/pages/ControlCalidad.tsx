import { VistaDetalleEntidad } from '../components/modulo/VistaDetalleEntidad';
import { DETALLE_CALIDAD, OPCIONES_CALIDAD } from '../data/demo';
import { ModuloLayout } from '../layouts/ModuloLayout';

/** Pantalla Stitch "Módulo — Control de Calidad" (resumen de lote). Datos de ejemplo. */
export function ControlCalidad() {
  return (
    <ModuloLayout departamento="Control de Calidad" opciones={OPCIONES_CALIDAD} placeholderBusqueda="Buscar lote, orden, colección…">
      <VistaDetalleEntidad datos={DETALLE_CALIDAD} />
    </ModuloLayout>
  );
}
