import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ErrorApi, solicitar } from '../api/cliente';
import { EMPRESAS } from '../data/demo';
import type { CodigoEmpresa, ColaboradorPermisos, DepartamentoOpcion, NuevoUsuarioSolicitud, RolUsuario } from '../types';
import { Boton } from './Boton';
import { Icono } from './Icono';

const ROLES: { valor: RolUsuario; texto: string }[] = [
  { valor: 'EMPLOYEE', texto: 'Colaborador' },
  { valor: 'APPROVER', texto: 'Aprobador' },
  { valor: 'ADMIN', texto: 'Administrador del portal' },
];

/** Contraseña inicial aleatoria de 12 caracteres (sin letras confusas como l, I, O, 0). */
function generarContrasena(): string {
  const letras = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const numeros = '23456789';
  const todos = letras + numeros;
  const azar = new Uint32Array(12);
  crypto.getRandomValues(azar);
  const chars = Array.from(azar, (n) => todos.charAt(n % todos.length));
  // Garantiza al menos una letra y un número.
  chars[0] = letras.charAt((azar[0] ?? 0) % letras.length);
  chars[11] = numeros.charAt((azar[11] ?? 0) % numeros.length);
  return chars.join('');
}

interface Props {
  empresaInicial: CodigoEmpresa;
  alCrear: (colaborador: ColaboradorPermisos, contrasena: string) => void;
  alCancelar: () => void;
}

/** Alta de colaborador (POST /api/users). Se crea sin módulos: los permisos se asignan después. */
export function FormNuevoUsuario({ empresaInicial, alCrear, alCancelar }: Props) {
  const [departamentos, setDepartamentos] = useState<DepartamentoOpcion[]>([]);
  const [empresas, setEmpresas] = useState<Set<CodigoEmpresa>>(() => new Set([empresaInicial]));
  const [contrasena, setContrasena] = useState(generarContrasena);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primerCampo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    primerCampo.current?.focus();
    solicitar<DepartamentoOpcion[]>('/users/departamentos')
      .then(setDepartamentos)
      .catch(() => setDepartamentos([]));
  }, []);

  const alternarEmpresa = (codigo: CodigoEmpresa) =>
    setEmpresas((s) => {
      const nuevo = new Set(s);
      if (nuevo.has(codigo)) nuevo.delete(codigo);
      else nuevo.add(codigo);
      return nuevo;
    });

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const texto = (campo: string) => String(datos.get(campo) ?? '').trim();
    if (empresas.size === 0) {
      setError('Selecciona al menos una empresa.');
      return;
    }

    const solicitud: NuevoUsuarioSolicitud = {
      nombreCompleto: texto('nombreCompleto'),
      usuario: texto('usuario').toLowerCase(),
      codigoEmpleado: texto('codigoEmpleado') || null,
      cargo: texto('cargo') || null,
      correo: texto('correo') || null,
      rol: texto('rol') as RolUsuario,
      departmentId: texto('departmentId') || null,
      contrasena,
      empresas: [...empresas],
    };

    setEnviando(true);
    setError(null);
    try {
      const creado = await solicitar<ColaboradorPermisos>('/users', { method: 'POST', json: solicitud });
      alCrear(creado, contrasena);
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : 'No se pudo crear el colaborador.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section
      aria-labelledby="titulo-nuevo-usuario"
      className="flex flex-col gap-gutter-md rounded-md border-2 border-primary bg-surface-container-lowest p-gutter-md sm:p-gutter-lg"
    >
      <header className="flex items-start justify-between gap-gutter-sm">
        <div>
          <h2 id="titulo-nuevo-usuario" className="font-headline text-headline-md text-on-surface">
            Nuevo colaborador
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            Se crea sin módulos visibles. Después de crearlo, asígnale los módulos en el panel de permisos.
          </p>
        </div>
        <button
          type="button"
          onClick={alCancelar}
          aria-label="Cerrar formulario"
          className="foco inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:text-on-surface"
        >
          <Icono nombre="close" />
        </button>
      </header>

      {error && (
        <p className="flex items-center gap-gutter-xs rounded-sm bg-error-container px-gutter-md py-gutter-xs text-body-md text-on-error-container" role="alert">
          <Icono nombre="error" />
          {error}
        </p>
      )}

      <form onSubmit={(e) => void enviar(e)} className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
        <Campo etiqueta="Nombre completo *" className="sm:col-span-2">
          <input ref={primerCampo} name="nombreCompleto" required minLength={3} maxLength={150} autoComplete="off" className="campo" placeholder="Ej. María José Hernández" />
        </Campo>
        <Campo etiqueta="Usuario *" ayuda="Para iniciar sesión. Minúsculas, sin tildes ni espacios.">
          <input
            name="usuario"
            required
            pattern="[a-zA-Z0-9._\-]{3,60}"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="campo"
            placeholder="Ej. mhernandez"
          />
        </Campo>
        <Campo etiqueta="Código de empleado" ayuda="También sirve para iniciar sesión.">
          <input name="codigoEmpleado" maxLength={20} pattern="[a-zA-Z0-9\-]{2,20}" autoComplete="off" className="campo uppercase" placeholder="Ej. EMP-1350" />
        </Campo>
        <Campo etiqueta="Cargo">
          <input name="cargo" maxLength={100} autoComplete="off" className="campo" placeholder="Ej. Supervisora de Costurería" />
        </Campo>
        <Campo etiqueta="Correo">
          <input name="correo" type="email" maxLength={150} autoComplete="off" className="campo" placeholder="Opcional" />
        </Campo>
        <Campo etiqueta="Departamento">
          <select name="departmentId" className="campo" defaultValue="">
            <option value="">Sin departamento</option>
            {departamentos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Rol *" ayuda="El rol no da acceso a módulos; solo Administrador entra a esta pantalla.">
          <select name="rol" className="campo" defaultValue="EMPLOYEE">
            {ROLES.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.texto}
              </option>
            ))}
          </select>
        </Campo>

        <fieldset className="flex flex-col gap-gutter-xs sm:col-span-2">
          <legend className="mb-gutter-xs font-label text-label-md text-on-surface">Empresas autorizadas *</legend>
          <div className="flex flex-wrap gap-gutter-sm">
            {EMPRESAS.map((emp) => (
              <label
                key={emp.codigo}
                className="flex min-h-11 cursor-pointer items-center gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container-low px-gutter-md"
              >
                <input
                  type="checkbox"
                  checked={empresas.has(emp.codigo)}
                  onChange={() => alternarEmpresa(emp.codigo)}
                  className="foco h-5 w-5 rounded-xs border-outline-variant bg-surface-container-lowest text-primary focus:ring-primary"
                />
                <span className="text-body-md text-on-surface">{emp.nombre}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Campo etiqueta="Contraseña inicial *" ayuda="Mínimo 10 caracteres con letras y números. Entrégala al colaborador por un canal seguro." className="sm:col-span-2" agrupado>
          <div className="flex flex-col gap-gutter-xs sm:flex-row">
            <input
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              required
              minLength={10}
              maxLength={200}
              autoComplete="new-password"
              spellCheck={false}
              className="campo flex-1 font-mono"
              aria-label="Contraseña inicial"
            />
            <Boton variante="contorno" icono="replay" onClick={() => setContrasena(generarContrasena())}>
              Generar otra
            </Boton>
          </div>
        </Campo>

        <div className="flex flex-col-reverse gap-gutter-sm sm:col-span-2 sm:flex-row sm:justify-end">
          <Boton variante="contorno" onClick={alCancelar}>
            Cancelar
          </Boton>
          <Boton type="submit" icono="person_add" disabled={enviando}>
            {enviando ? 'Creando…' : 'Crear colaborador'}
          </Boton>
        </div>
      </form>
    </section>
  );
}

interface CampoProps {
  etiqueta: string;
  ayuda?: string;
  className?: string;
  /** true cuando el contenido incluye un botón: se usa <div> en vez de <label>. */
  agrupado?: boolean;
  children: ReactNode;
}

function Campo({ etiqueta, ayuda, className = '', agrupado = false, children }: CampoProps) {
  const Contenedor = agrupado ? 'div' : 'label';
  return (
    <Contenedor className={`flex flex-col gap-gutter-xs ${className}`}>
      <span className="font-label text-label-md text-on-surface">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-body-sm text-on-surface-variant">{ayuda}</span>}
    </Contenedor>
  );
}
