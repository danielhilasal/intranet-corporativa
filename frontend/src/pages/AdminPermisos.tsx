import { useCallback, useEffect, useMemo, useState } from 'react';
import { solicitar } from '../api/cliente';
import { Boton } from '../components/Boton';
import { CampoBusqueda } from '../components/CampoBusqueda';
import { FormNuevoUsuario } from '../components/FormNuevoUsuario';
import { Icono } from '../components/Icono';
import { Insignia } from '../components/Insignia';
import { MODO_DEMO } from '../context/AuthContext';
import { AREAS, EMPRESAS } from '../data/demo';
import type { CodigoEmpresa, ColaboradorPermisos, DepartamentoPortal, NivelPermiso, PermisosColaborador } from '../types';

const OPCIONES_NIVEL: { valor: NivelPermiso; texto: string }[] = [
  { valor: 'ninguno', texto: 'Sin acceso (oculto)' },
  { valor: 'lectura', texto: 'Solo lectura' },
  { valor: 'total', texto: 'Acceso total' },
];

type Aviso = { tono: 'exito' | 'error'; texto: string };
type Borrador = Record<string, NivelPermiso>;

const mensajeDe = (e: unknown, porDefecto: string) => (e instanceof Error ? e.message : porDefecto);

/**
 * Pantalla Stitch "Administrador de Permisos": colaboradores (izquierda) y, por empresa,
 * el nivel de acceso a cada módulo del portal (derecha). Sin permiso = el módulo no se muestra.
 * API: /api/users (solo rol ADMIN).
 */
export function AdminPermisos() {
  const [empresaVista, setEmpresaVista] = useState<CodigoEmpresa>('TSA');
  const [colaboradores, setColaboradores] = useState<ColaboradorPermisos[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [permisos, setPermisos] = useState<PermisosColaborador | null>(null);
  const [borrador, setBorrador] = useState<Borrador>({});
  const [cargandoPermisos, setCargandoPermisos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [versionLista, setVersionLista] = useState(0);
  const [formUsuarioAbierto, setFormUsuarioAbierto] = useState(false);

  // Lista de colaboradores (los contadores de módulos dependen de la empresa vista).
  useEffect(() => {
    if (MODO_DEMO) return;
    let vigente = true;
    setCargandoLista(true);
    solicitar<ColaboradorPermisos[]>(`/users?empresa=${empresaVista}`)
      .then((lista) => {
        if (!vigente) return;
        setColaboradores(lista);
        setSeleccionadoId((actual) => actual ?? lista[0]?.id ?? null);
      })
      .catch((e: unknown) => vigente && setAviso({ tono: 'error', texto: mensajeDe(e, 'No se pudo cargar la lista.') }))
      .finally(() => vigente && setCargandoLista(false));
    return () => {
      vigente = false;
    };
  }, [empresaVista, versionLista]);

  const cargarPermisos = useCallback(async (id: string, empresa: CodigoEmpresa) => {
    setCargandoPermisos(true);
    try {
      const datos = await solicitar<PermisosColaborador>(`/users/${id}/permisos?empresa=${empresa}`);
      setPermisos(datos);
      setBorrador(Object.fromEntries(datos.modulos.map((m) => [m.id, m.nivel])));
    } catch (e) {
      setPermisos(null);
      setAviso({ tono: 'error', texto: mensajeDe(e, 'No se pudieron cargar los permisos.') });
    } finally {
      setCargandoPermisos(false);
    }
  }, []);

  useEffect(() => {
    if (seleccionadoId) void cargarPermisos(seleccionadoId, empresaVista);
  }, [seleccionadoId, empresaVista, cargarPermisos]);

  const cambios = useMemo(
    () => (permisos?.modulos ?? []).filter((m) => borrador[m.id] && borrador[m.id] !== m.nivel).map((m) => ({ modulo: m.id, nivel: borrador[m.id] as NivelPermiso })),
    [permisos, borrador],
  );

  const descartarSiHayCambios = () =>
    cambios.length === 0 || window.confirm('Hay cambios de permisos sin guardar. ¿Descartarlos?');

  const seleccionado = colaboradores.find((c) => c.id === seleccionadoId);
  const termino = busqueda.trim().toLowerCase();
  const filtrados = colaboradores.filter((c) => !termino || `${c.nombre} ${c.codigo}`.toLowerCase().includes(termino));
  const empresa = EMPRESAS.find((e) => e.codigo === empresaVista);

  const seleccionar = (c: ColaboradorPermisos) => {
    if (c.id === seleccionadoId || !descartarSiHayCambios()) return;
    setAviso(null);
    setSeleccionadoId(c.id);
  };

  const verEmpresa = (codigo: CodigoEmpresa) => {
    if (codigo === empresaVista || !descartarSiHayCambios()) return;
    setEmpresaVista(codigo);
  };

  const alternarEmpresa = async (codigo: CodigoEmpresa) => {
    if (!seleccionado) return;
    const habilitar = !seleccionado.empresas[codigo];
    const nombre = EMPRESAS.find((e) => e.codigo === codigo)?.nombre ?? codigo;
    if (!habilitar && !window.confirm(`Se quitará el acceso a ${nombre} y todos sus permisos de módulos en esa empresa. ¿Continuar?`)) return;

    const empresas = Object.entries({ ...seleccionado.empresas, [codigo]: habilitar })
      .filter(([, activa]) => activa)
      .map(([c]) => c);
    try {
      await solicitar(`/users/${seleccionado.id}/empresas`, { method: 'PUT', json: { empresas } });
      setAviso({ tono: 'exito', texto: `${habilitar ? 'Habilitado' : 'Quitado'} el acceso a ${nombre} para ${seleccionado.nombre}.` });
      setVersionLista((v) => v + 1);
      await cargarPermisos(seleccionado.id, empresaVista);
    } catch (e) {
      setAviso({ tono: 'error', texto: mensajeDe(e, 'No se pudo actualizar la empresa.') });
    }
  };

  const guardar = async () => {
    if (!seleccionado || cambios.length === 0) return;
    setGuardando(true);
    try {
      const datos = await solicitar<PermisosColaborador>(`/users/${seleccionado.id}/permisos`, {
        method: 'PUT',
        json: { empresa: empresaVista, permisos: cambios },
      });
      setPermisos(datos);
      setBorrador(Object.fromEntries(datos.modulos.map((m) => [m.id, m.nivel])));
      setAviso({ tono: 'exito', texto: `Permisos de ${seleccionado.nombre} guardados (${cambios.length} cambio${cambios.length === 1 ? '' : 's'}). Se aplican de inmediato.` });
      setVersionLista((v) => v + 1);
    } catch (e) {
      setAviso({ tono: 'error', texto: mensajeDe(e, 'No se pudieron guardar los permisos.') });
    } finally {
      setGuardando(false);
    }
  };

  const usuarioCreado = (c: ColaboradorPermisos, contrasena: string) => {
    setFormUsuarioAbierto(false);
    setColaboradores((lista) => [...lista, c].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setSeleccionadoId(c.id);
    setAviso({
      tono: 'exito',
      texto: `Colaborador ${c.nombre} creado. Contraseña inicial: ${contrasena} — anótala ahora, no se vuelve a mostrar. Asígnale sus módulos abajo.`,
    });
    setVersionLista((v) => v + 1);
  };

  const fijarArea = (area: string, nivel: NivelPermiso) => {
    setBorrador((b) => {
      const nuevo = { ...b };
      for (const m of permisos?.modulos ?? []) if (m.area === area) nuevo[m.id] = nivel;
      return nuevo;
    });
  };

  if (MODO_DEMO) {
    return (
      <p className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg text-center text-body-md text-on-surface-variant">
        El Administrador de Permisos necesita el backend. Quita VITE_MODO_DEMO=true y levanta la API.
      </p>
    );
  }

  const empresaHabilitada = permisos?.tieneAccesoEmpresa ?? false;

  return (
    <>
      <section className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-center">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-display-lg-mobile text-on-surface sm:text-headline-lg">Gestión de accesos y permisos</h1>
          <p className="text-body-md text-on-surface-variant">
            Por defecto ningún módulo es visible: asigna a cada colaborador las empresas y los módulos que puede usar.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-gutter-sm">
          <Boton
            variante="secundario"
            icono="person_add"
            onClick={() => descartarSiHayCambios() && setFormUsuarioAbierto(true)}
            aria-expanded={formUsuarioAbierto}
          >
            Nuevo usuario
          </Boton>
          {cambios.length > 0 && (
            <Boton variante="contorno" onClick={() => permisos && setBorrador(Object.fromEntries(permisos.modulos.map((m) => [m.id, m.nivel])))}>
              Descartar
            </Boton>
          )}
          <Boton icono="save" onClick={() => void guardar()} disabled={cambios.length === 0 || guardando}>
            {guardando ? 'Guardando…' : cambios.length > 0 ? `Guardar permisos (${cambios.length})` : 'Guardar permisos'}
          </Boton>
        </div>
      </section>

      {aviso && (
        <div
          className={`flex items-center justify-between gap-gutter-sm rounded-sm border border-outline-variant px-gutter-md py-gutter-xs ${
            aviso.tono === 'exito' ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container'
          }`}
          role={aviso.tono === 'exito' ? 'status' : 'alert'}
        >
          <div className="flex items-center gap-gutter-sm">
            <Icono nombre={aviso.tono === 'exito' ? 'check_circle' : 'error'} />
            <span className="text-body-md">{aviso.texto}</span>
          </div>
          <button type="button" onClick={() => setAviso(null)} className="foco min-h-11 px-gutter-xs font-label text-label-md hover:underline">
            Cerrar
          </button>
        </div>
      )}

      {formUsuarioAbierto && (
        <FormNuevoUsuario empresaInicial={empresaVista} alCrear={usuarioCreado} alCancelar={() => setFormUsuarioAbierto(false)} />
      )}

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        {/* Colaboradores: tarjetas apiladas en móvil, tabla desde 768px (CLAUDE.md §3.2) */}
        <section className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md lg:col-span-5">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Colaboradores</h2>
            <span className="font-label text-label-md tabular-nums text-on-surface-variant">
              {cargandoLista ? 'Cargando…' : `${colaboradores.length} usuarios`}
            </span>
          </div>
          <CampoBusqueda etiqueta="Buscar colaborador" placeholder="Buscar por nombre o código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <p className="text-body-sm text-on-surface-variant">Módulos visibles en {empresa?.nombreCorto ?? empresaVista}</p>

          <ul className="flex flex-col gap-gutter-sm md:hidden">
            {filtrados.map((c) => {
              const activo = c.id === seleccionadoId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => seleccionar(c)}
                    aria-pressed={activo}
                    className={`foco flex min-h-11 w-full items-center justify-between gap-gutter-sm rounded-sm border p-gutter-sm text-left ${
                      activo ? 'border-primary bg-primary-tint/50' : 'border-outline-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="flex flex-col">
                      <span className={`text-title-md ${activo ? 'text-primary' : 'text-on-surface'}`}>{c.nombre}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant">{c.codigo}</span>
                      <span className="text-body-sm text-on-surface-variant">{resumenEmpresas(c)}</span>
                    </span>
                    <span className="font-label text-label-md tabular-nums text-on-surface-variant">
                      {c.modulosActivos} / {c.modulosTotales}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-y border-outline-variant bg-surface-container-low">
                <tr>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">Usuario</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">Empresas</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs text-right font-label text-label-md text-on-surface-variant">Módulos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtrados.map((c) => {
                  const activo = c.id === seleccionadoId;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => seleccionar(c)}
                      className={`cursor-pointer transition-colors duration-state-change ${activo ? 'bg-primary-tint/50' : 'hover:bg-surface-container-low'}`}
                    >
                      <td className="px-gutter-sm py-gutter-sm">
                        {/* Botón dentro de la fila: permite seleccionar con teclado o control remoto */}
                        <button type="button" onClick={() => seleccionar(c)} aria-pressed={activo} className="foco flex min-h-11 flex-col items-start rounded-xs text-left">
                          <span className={`text-title-md ${activo ? 'text-primary' : 'text-on-surface'}`}>{c.nombre}</span>
                          <span className="font-mono text-mono-sm text-on-surface-variant">{c.codigo}</span>
                        </button>
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-body-sm text-on-surface-variant">{resumenEmpresas(c)}</td>
                      <td className={`px-gutter-sm py-gutter-sm text-right font-label text-label-md tabular-nums ${activo ? 'text-primary' : 'text-on-surface-variant'}`}>
                        {c.modulosActivos} / {c.modulosTotales}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!cargandoLista && filtrados.length === 0 && (
            <p className="text-body-sm text-on-surface-variant">{termino ? `Sin coincidencias para «${busqueda}».` : 'No hay colaboradores activos.'}</p>
          )}
        </section>

        {seleccionado && (
          <section className="flex flex-col gap-gutter-lg rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:p-gutter-lg lg:col-span-7">
            <header className="flex flex-col justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md sm:flex-row sm:items-center">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <h2 className="font-headline text-headline-md text-on-surface">{seleccionado.nombre}</h2>
                  <span className="rounded-xs bg-surface-container-low px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface-variant">{seleccionado.codigo}</span>
                </div>
                {seleccionado.cargo && <p className="text-body-sm text-on-surface-variant">{seleccionado.cargo}</p>}
              </div>
              <span className="self-start sm:self-auto">
                <Insignia tono="exito" punto>
                  Usuario activo
                </Insignia>
              </span>
            </header>

            {/* Paso 1: Empresa */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="text-title-md text-on-surface">1. Empresas autorizadas</h3>
                <span className="text-body-sm text-on-surface-variant">La casilla habilita el ingreso; la tarjeta elige qué empresa configurar</span>
              </div>
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                {EMPRESAS.map((emp) => {
                  const activa = emp.codigo === empresaVista;
                  const habilitada = seleccionado.empresas[emp.codigo] ?? false;
                  return (
                    <div
                      key={emp.codigo}
                      className={`flex items-start justify-between gap-gutter-sm rounded-sm p-gutter-md transition-colors duration-state-change ${
                        activa ? 'border-2 border-primary bg-primary-tint/50' : 'border border-outline-variant bg-surface-container-low hover:border-primary'
                      }`}
                    >
                      <button type="button" onClick={() => verEmpresa(emp.codigo)} aria-pressed={activa} className="foco flex min-h-11 flex-1 flex-col gap-gutter-xs rounded-xs text-left">
                        <span className={`font-label text-label-lg ${activa ? 'text-primary' : 'text-on-surface'}`}>{emp.nombre}</span>
                        <span className="text-body-sm text-on-surface-variant">
                          {habilitada ? 'Con acceso' : 'Sin acceso'} · {activa ? 'Configurando' : 'Clic para configurar'}
                        </span>
                      </button>
                      <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          checked={habilitada}
                          onChange={() => void alternarEmpresa(emp.codigo)}
                          aria-label={`Acceso a ${emp.nombre}`}
                          className="foco h-5 w-5 rounded-xs border-outline-variant bg-surface-container-lowest text-primary focus:ring-primary"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Paso 2: Módulos por área */}
            <div className="flex flex-col gap-gutter-md">
              <div>
                <h3 className="text-title-md text-on-surface">2. Módulos del portal</h3>
                <p className="text-body-sm text-on-surface-variant">Configurando permisos para {empresa?.nombre}</p>
              </div>

              {cargandoPermisos && <p className="text-body-md text-on-surface-variant" role="status">Cargando permisos…</p>}

              {!cargandoPermisos && permisos && !empresaHabilitada && (
                <p className="rounded-sm border border-outline-variant bg-warning-container/50 p-gutter-md text-body-md text-on-warning-container">
                  {seleccionado.nombre} no tiene acceso a {empresa?.nombre}. Marca la casilla de la empresa para poder asignarle módulos.
                </p>
              )}

              {!cargandoPermisos &&
                permisos &&
                empresaHabilitada &&
                AREAS.map((area) => {
                  const lista = permisos.modulos.filter((m) => m.area === area.id);
                  if (lista.length === 0) return null;
                  return (
                    <BloqueArea
                      key={area.id}
                      nombre={area.nombre}
                      modulos={lista}
                      borrador={borrador}
                      alCambiar={(codigo, nivel) => setBorrador((b) => ({ ...b, [codigo]: nivel }))}
                      alOcultarTodo={() => fijarArea(area.id, 'ninguno')}
                    />
                  );
                })}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function resumenEmpresas(c: ColaboradorPermisos): string {
  const activas = EMPRESAS.filter((e) => c.empresas[e.codigo]).map((e) => e.nombreCorto);
  return activas.length ? activas.join(' + ') : 'Sin empresa';
}

interface BloqueAreaProps {
  nombre: string;
  modulos: DepartamentoPortal[];
  borrador: Borrador;
  alCambiar: (codigo: string, nivel: NivelPermiso) => void;
  alOcultarTodo: () => void;
}

function BloqueArea({ nombre, modulos, borrador, alCambiar, alOcultarTodo }: BloqueAreaProps) {
  const visibles = modulos.filter((m) => (borrador[m.id] ?? m.nivel) !== 'ninguno').length;

  return (
    <div className="overflow-hidden rounded-sm border border-outline-variant bg-surface-container-lowest">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm bg-surface-container-low px-gutter-md py-gutter-xs">
        <span className="text-title-md text-on-surface">{nombre}</span>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md tabular-nums text-primary">
            {visibles} de {modulos.length} visibles
          </span>
          {visibles > 0 && (
            <Boton variante="contorno" onClick={alOcultarTodo}>
              Ocultar todos
            </Boton>
          )}
        </div>
      </div>

      <ul className="divide-y divide-outline-variant px-gutter-md">
        {modulos.map((m) => {
          const nivel = borrador[m.id] ?? m.nivel;
          const cambiado = nivel !== m.nivel;
          const oculto = nivel === 'ninguno';
          return (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-gutter-sm py-gutter-xs">
              <div className="flex min-w-0 items-center gap-gutter-sm">
                <Icono nombre={m.icono} className={oculto ? 'text-on-surface-variant' : 'text-primary'} />
                <span className={`text-body-md ${oculto ? 'text-on-surface-variant' : 'text-on-surface'}`}>{m.nombre}</span>
                {cambiado && <span className="font-label text-label-md text-primary">· sin guardar</span>}
              </div>
              <select
                value={nivel}
                onChange={(e) => alCambiar(m.id, e.target.value as NivelPermiso)}
                aria-label={`Permiso para el módulo ${m.nombre}`}
                className={`campo min-h-11 w-auto py-1 font-label text-label-md ${oculto ? 'text-on-surface-variant' : ''}`}
              >
                {OPCIONES_NIVEL.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
