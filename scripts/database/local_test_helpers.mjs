import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const platformPackages = {
  win32: 'windows',
  darwin: 'darwin',
  linux: 'linux',
};
const architecturePackages = {
  arm64: 'arm64',
  x64: 'x64',
};
const platformPackage = `@supabase/cli-${platformPackages[process.platform]}-${architecturePackages[process.arch]}`;
const cliBinary = path.join(path.dirname(require.resolve(`${platformPackage}/package.json`)), 'bin', `supabase${process.platform === 'win32' ? '.exe' : ''}`);

function ejecutarNpx(argumentos) {
  return execFileSync(cliBinary, argumentos, {
    cwd: process.cwd(),
    encoding: 'utf8',
    windowsHide: true,
  });
}

export function obtenerConfigLocal() {
  const salida = ejecutarNpx(['status', '-o', 'env']);
  const valores = Object.fromEntries(
    salida.split(/\r?\n/).flatMap(linea => {
      const coincidencia = /^([A-Z][A-Z0-9_]*)=(?:"([^"]*)"|'([^']*)'|(.*))$/.exec(linea.trim());
      return coincidencia
        ? [[coincidencia[1], coincidencia[2] ?? coincidencia[3] ?? coincidencia[4] ?? '']]
        : [];
    }),
  );
  const url = valores.API_URL ?? valores.SUPABASE_URL;
  const anonKey = valores.ANON_KEY ?? valores.PUBLISHABLE_KEY ?? valores.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('No se pudo leer la URL y la llave anon local de `supabase status -o env`.');
  }
  return { url, anonKey };
}

export async function autenticarCuentaLocal({ url, anonKey }, email, password, metadata) {
  const headers = { apikey: anonKey, 'content-type': 'application/json' };
  const iniciarSesion = async () => {
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) return null;
    return response.json();
  };

  const sesionExistente = await iniciarSesion();
  if (sesionExistente) return sesionExistente;

  const registro = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password, ...(metadata ? { data: metadata } : {}) }),
  });
  if (!registro.ok) {
    const detalle = await registro.json().catch(() => ({}));
    throw new Error(`No se pudo crear ${email} por Supabase Auth: ${detalle.msg ?? detalle.message ?? registro.statusText}`);
  }

  const respuestaRegistro = await registro.json();
  if (respuestaRegistro.access_token) return respuestaRegistro;

  const sesionNueva = await iniciarSesion();
  if (!sesionNueva) {
    throw new Error(`Supabase Auth no inició sesión para ${email}; revisa la confirmación de correo local.`);
  }
  return sesionNueva;
}

export async function crearOIniciarCuentaLocal(config, email, password, metadata) {
  return autenticarCuentaLocal(config, email, password, metadata);
}

export async function consultarPerfilLocal(config, sesion) {
  const endpoint = new URL('/rest/v1/profiles', config.url);
  endpoint.searchParams.set('select', 'id,full_name,username,phone');
  endpoint.searchParams.set('id', `eq.${sesion.user.id}`);
  const response = await fetch(endpoint, {
    headers: {
      apikey: config.anonKey,
      authorization: `Bearer ${sesion.access_token}`,
    },
  });
  if (!response.ok) {
    throw new Error(`No se pudo consultar el perfil local en Supabase: HTTP ${response.status}.`);
  }
  const filas = await response.json();
  if (!Array.isArray(filas)) {
    throw new Error('Supabase REST no devolvió filas al consultar el perfil Auth local.');
  }
  return filas;
}

export async function intentarRegistroLocal(config, email, password, metadata) {
  return fetch(`${config.url}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: config.anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, data: metadata }),
  });
}

export function ejecutarConsultaLocal(sqlFile) {
  ejecutarNpx(['db', 'query', '--file', sqlFile]);
}

export function ejecutarSqlLocal(sql) {
  ejecutarNpx(['db', 'query', sql]);
}

export async function probarStorageLocal(config, cuentaA, cuentaB) {
  const rutaAvatarA = `${cuentaA.user.id}/avatar`;
  const baseStorage = `${config.url}/storage/v1/object`;
  const imagenSintetica = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
    'base64',
  );

  async function solicitar(sesion, metodo, ruta, body) {
    return fetch(`${baseStorage}/${ruta}`, {
      method: metodo,
      headers: {
        apikey: config.anonKey,
        ...(sesion ? { authorization: `Bearer ${sesion.access_token}` } : {}),
        'content-type': 'image/png',
        'x-upsert': 'true',
      },
      ...(body ? { body } : {}),
    });
  }

  function exigirAprobado(response, descripcion) {
    if (!response.ok) throw new Error(`${descripcion}: Storage respondio HTTP ${response.status}.`);
  }

  function exigirDenegado(response, descripcion) {
    if (response.ok || ![400, 401, 403, 404].includes(response.status)) {
      throw new Error(`${descripcion}: Storage respondio HTTP ${response.status} y debio denegar acceso.`);
    }
  }

  const rutaBucket = `profile-photos/${rutaAvatarA}`;
  exigirAprobado(
    await solicitar(cuentaA, 'POST', rutaBucket, imagenSintetica),
    'El propietario no pudo subir su avatar',
  );
  exigirAprobado(
    await solicitar(cuentaA, 'GET', `authenticated/${rutaBucket}`),
    'El propietario no pudo leer su avatar privado',
  );
  exigirDenegado(
    await solicitar(cuentaB, 'GET', `authenticated/${rutaBucket}`),
    'Un segundo usuario pudo leer el avatar ajeno',
  );
  exigirDenegado(
    await solicitar(cuentaB, 'POST', rutaBucket, imagenSintetica),
    'Un segundo usuario pudo escribir en la ruta ajena',
  );
  exigirDenegado(
    await solicitar(cuentaB, 'DELETE', rutaBucket),
    'Un segundo usuario pudo borrar el avatar ajeno',
  );
  exigirDenegado(
    await solicitar(null, 'GET', `authenticated/${rutaBucket}`),
    'Un usuario anonimo pudo leer un avatar privado',
  );
  exigirAprobado(
    await solicitar(cuentaA, 'DELETE', rutaBucket),
    'El propietario no pudo borrar su avatar de prueba',
  );

  const rutaAvatarB = `profile-photos/${cuentaB.user.id}/avatar`;
  exigirAprobado(
    await solicitar(cuentaB, 'POST', rutaAvatarB, imagenSintetica),
    'El segundo propietario no pudo subir su avatar',
  );
  exigirAprobado(
    await solicitar(cuentaB, 'GET', `authenticated/${rutaAvatarB}`),
    'El segundo propietario no pudo leer su avatar privado',
  );
  exigirAprobado(
    await solicitar(cuentaB, 'DELETE', rutaAvatarB),
    'El segundo propietario no pudo borrar su avatar de prueba',
  );
}
