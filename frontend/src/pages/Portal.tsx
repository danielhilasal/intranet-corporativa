import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CampoBusqueda } from '../components/CampoBusqueda';
import { Icono } from '../components/Icono';
import { InsigniaNivel } from '../components/Insignia';
import { useAuth } from '../context/AuthContext';
import { useModulos } from '../context/ModulosContext';
import { AREAS, buscarEmpresa } from '../data/demo';
import type { AreaOperativa, CodigoEmpresa, DepartamentoPortal } from '../types';

type Filtro = AreaOperativa | 'todos';

/**
 * Pantalla Stitch "Portal Intranet HILASAL": módulos por departamento según permisos.
 * El backend solo devuelve los módulos con permiso en la empresa activa: el resto no se muestra.
 */
export function Portal() {
  const { usuario, cambiarEmpresa } = useAuth();
  const { modulos, cargando, error, recargar } = useModulos();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [cambiando, setCambiando] = useState(false);
  const [errorEmpresa, setErrorEmpresa] = useState<string | null>(null);

  const visibles = useMemo(() => modulos.filter((d) => d.nivel !== 'ninguno'), [modulos]);
  const totales = visibles.filter((d) => d.nivel === 'total').length;
  const lectura = visibles.filter((d) => d.nivel === 'lectura').length;

  const termino = busqueda.trim().toLowerCase();
  const grupos = AREAS.filter((a) => filtro === 'todos' || filtro === a.id)
    .map((a) => ({
      ...a,
      departamentos: visibles.filter((d) => d.area === a.id && (!termino || `${d.nombre} ${d.descripcion}`.toLowerCase().includes(termino))),
    }))
    .filter((g) => g.departamentos.length > 0);

  if (!usuario) return null;
  const empresa = buscarEmpresa(usuario.empresaActiva);
  const otrasEmpresas = usuario.empresasAutorizadas.filter((c) => c !== usuario.empresaActiva);

  const irAEmpresa = async (codigo: CodigoEmpresa) => {
    setCambiando(true);
    setErrorEmpresa(null);
    try {
      await cambiarEmpresa(codigo);
    } catch (e) {
      setErrorEmpresa(e instanceof Error ? e.message : 'No se pudo cambiar de empresa.');
    } finally {
      setCambiando(false);
    }
  };

  const filtros: { id: Filtro; texto: string }[] = [
    { id: 'todos', texto: `Todos (${visibles.length})` },
    ...AREAS.map((a) => ({ id: a.id, texto: `${a.nombre} (${visibles.filter((d) => d.area === a.id).length})` })),
  ];

  return (
    <>
      <section className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:p-gutter-lg lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-gutter-xs rounded-full bg-primary-tint px-gutter-sm py-gutter-xs text-on-primary-tint">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-label text-label-md">Sesión activa: {empresa.nombre}</span>
            </span>
            {otrasEmpresas.map((c) => (
              <button
                key={c}
                type="button"
                disabled={cambiando}
                onClick={() => void irAEmpresa(c)}
                className="foco inline-flex min-h-11 items-center gap-gutter-xs rounded-full border border-outline-variant px-gutter-sm font-label text-label-md text-primary hover:bg-surface-container-low disabled:opacity-50"
              >
                <Icono nombre="swap_horiz" tamano={16} />
                Cambiar a {buscarEmpresa(c).nombreCorto}
              </button>
            ))}
            {errorEmpresa && <span className="text-body-sm text-error" role="alert">{errorEmpresa}</span>}
          </div>
          <h1 className="font-headline text-display-lg-mobile text-on-surface sm:text-headline-lg">Módulos por departamento</h1>
          <p className="text-body-md text-on-surface-variant">
            Accede a las áreas habilitadas para tu perfil. Los permisos son gestionados por el administrador del portal.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-gutter-sm">
          <div className="flex flex-col rounded-sm border border-outline-variant bg-success-container/50 px-gutter-md py-gutter-sm text-on-success-container">
            <span className="font-headline text-headline-md tabular-nums">{totales}</span>
            <span className="text-body-sm">Acceso total</span>
          </div>
          <div className="flex flex-col rounded-sm border border-outline-variant bg-warning-container/50 px-gutter-md py-gutter-sm text-on-warning-container">
            <span className="font-headline text-headline-md tabular-nums">{lectura}</span>
            <span className="text-body-sm">Solo lectura</span>
          </div>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-center">
        <CampoBusqueda
          etiqueta="Buscar departamento"
          placeholder="Buscar departamento (ej. Hilados, RRHH)…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="w-full md:w-80"
        />
        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filtrar por área operativa">
          {filtros.map((f) => {
            const activo = f.id === filtro;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                aria-pressed={activo}
                className={`foco min-h-11 rounded-full px-gutter-md font-label text-label-md transition-colors duration-state-change ${
                  activo
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {f.texto}
              </button>
            );
          })}
        </div>
      </section>

      {cargando && (
        <p className="p-gutter-lg text-center text-body-md text-on-surface-variant" role="status">
          Cargando tus módulos…
        </p>
      )}

      {!cargando && error && (
        <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center" role="alert">
          <p className="text-body-md text-error">{error}</p>
          <button type="button" onClick={recargar} className="foco min-h-11 px-gutter-md font-label text-label-lg text-primary hover:underline">
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && visibles.length === 0 && (
        <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center">
          <Icono nombre="lock" tamano={40} className="text-on-surface-variant" />
          <h2 className="text-title-lg text-on-surface">Aún no tienes módulos asignados en {empresa.nombre}</h2>
          <p className="max-w-lg text-body-md text-on-surface-variant">
            Los módulos aparecen aquí cuando el administrador del portal te da acceso. Solicítalo a tu jefatura o al área de Sistemas.
          </p>
        </div>
      )}

      {!cargando && visibles.length > 0 && grupos.length === 0 && (
        <p className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center text-body-md text-on-surface-variant">
          Ningún departamento coincide con «{busqueda}». Si necesitas acceso a un área, solicita habilitación al administrador del portal.
        </p>
      )}

      {grupos.map((g) => (
        <section key={g.id} className="flex flex-col gap-gutter-md" aria-labelledby={`area-${g.id}`}>
          <header className="flex flex-wrap items-baseline justify-between gap-gutter-xs border-b border-outline-variant pb-gutter-xs">
            <h2 id={`area-${g.id}`} className="font-headline text-headline-md text-on-surface">
              {g.nombre}
            </h2>
            <span className="font-label text-label-md tabular-nums text-on-surface-variant">
              {g.departamentos.length} {g.departamentos.length === 1 ? 'departamento' : 'departamentos'}
            </span>
          </header>
          <div className={`grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 ${g.id === 'comercial' ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
            {g.departamentos.map((d) => (
              <TarjetaDepartamento key={d.id} departamento={d} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function TarjetaDepartamento({ departamento: d }: { departamento: DepartamentoPortal }) {
  const esLectura = d.nivel === 'lectura';
  const claseEnlace =
    'foco flex min-h-11 items-center justify-between border-t border-outline-variant pt-gutter-sm font-label text-label-md';

  return (
    <article className="flex h-full flex-col justify-between gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md transition-colors duration-state-change hover:border-primary">
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-primary-tint text-primary">
            <Icono nombre={d.icono} />
          </div>
          <InsigniaNivel nivel={d.nivel} />
        </div>
        <div>
          <h3 className="text-title-md text-on-surface">{d.nombre}</h3>
          <p className="text-body-sm text-on-surface-variant">{d.descripcion}</p>
        </div>
      </div>

      {d.ruta ? (
        <Link to={d.ruta} className={`${claseEnlace} text-primary hover:underline`}>
          {esLectura ? 'Ver reportes' : 'Ingresar al módulo'}
          <Icono nombre={esLectura ? 'visibility' : 'arrow_forward'} tamano={18} />
        </Link>
      ) : (
        <span className={`${claseEnlace} text-on-surface-variant`}>
          Módulo en construcción
          <Icono nombre="build" tamano={18} />
        </span>
      )}
    </article>
  );
}
