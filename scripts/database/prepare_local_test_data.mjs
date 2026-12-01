import { randomBytes } from 'node:crypto';
import {
  crearOIniciarCuentaLocal,
  ejecutarConsultaLocal,
  ejecutarSqlLocal,
  obtenerConfigLocal,
  consultarPerfilLocal,
  intentarRegistroLocal,
  probarStorageLocal,
} from './local_test_helpers.mjs';

const password = `${randomBytes(32).toString('hex')}Aa1!`;
const cuentasFixtures = [
  {
    email: 'test.a@example.com',
    metadata: {
      full_name: 'Profesional de prueba A',
      username: 'test_profesional_a',
      phone: '5550000101',
      specialty: 'Psicología',
    },
  },
  {
    email: 'test.b@example.com',
    metadata: {
      full_name: 'Profesional de prueba B',
      username: 'test_profesional_b',
      phone: '5550000102',
      specialty: 'Psicología',
    },
  },
];

const config = obtenerConfigLocal();
const sesiones = [];
for (const cuenta of cuentasFixtures) {
  sesiones.push(await crearOIniciarCuentaLocal(config, cuenta.email, password, cuenta.metadata));
}

const cuentaSinMetadata = await crearOIniciarCuentaLocal(
  config,
  'metadata.missing@example.test',
  password,
);
const [perfilSinMetadata] = await consultarPerfilLocal(config, cuentaSinMetadata);
if (
  !perfilSinMetadata
  || perfilSinMetadata.full_name !== 'metadata.missing'
  || perfilSinMetadata.username !== null
  || perfilSinMetadata.phone !== null
) {
  throw new Error('El trigger no creó un perfil válido cuando la metadata llegó vacía.');
}

await crearOIniciarCuentaLocal(config, 'metadata.duplicate.owner@example.test', password, {
  full_name: 'Dueño de metadata duplicada',
  username: 'metadata_duplicada',
  phone: '5550000199',
});

for (const [email, metadata] of [
  ['metadata.duplicate.username@example.test', {
    full_name: 'Usuario repetido',
    username: 'metadata_duplicada',
    phone: '5550000198',
  }],
  ['metadata.duplicate.phone@example.test', {
    full_name: 'Teléfono repetido',
    username: 'telefono_repetido',
    phone: '5550000199',
  }],
]) {
  const response = await intentarRegistroLocal(config, email, password, metadata);
  if (response.ok) {
    throw new Error(`Auth aceptó indebidamente el duplicado de prueba ${email}.`);
  }
}

ejecutarConsultaLocal('scripts/database/test_fixtures.sql');
ejecutarSqlLocal('create extension if not exists pgtap with schema extensions;');
await probarStorageLocal(config, sesiones[0], sesiones[1]);

console.log('Auth, perfiles, fixtures y aislamiento de Storage locales preparados.');
