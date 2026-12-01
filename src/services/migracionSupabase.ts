import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { supabase, verificarConfiguracionSupabase } from './supabase';

const CLAVE_CUENTAS = 'agenda_cribe_cuentas_v2';
const CLAVE_PLAN = 'agenda_cribe_supabase_import_plan_v1:';
const CLAVE_IMPORTADA = 'agenda_cribe_supabase_importada_v1:';
const CLAVE_NO_IMPORTAR_CORREO = 'agenda_cribe_supabase_no_importar_correo_v1:';
const CLAVE_FOTO = 'agenda_cribe_foto_perfil_v1:';

interface CuentaLocal {
  id: string;
  correo: string;
  fotoPerfil?: string;
}

interface PacienteLocal {
  id: string;
  nombre: string;
  fechaNacimiento?: string;
  telefono?: string;
  correo?: string;
  pronombres?: string;
  archivado?: boolean;
}

interface CitaLocal {
  id: string;
  paciente: string;
  pacienteId?: string;
  pacienteRevisar?: boolean;
  fecha: string;
  hora: string;
  tipo?: string;
  notas?: string;
  estadoConfirmacion?: string;
  confirmada?: boolean;
}

interface PlanImportacion {
  pacientes: Record<string, unknown>[];
  citas: Record<string, unknown>[];
  cuentasLocalId: string;
  fotoPerfil?: string;
}

const normalizar = (valor: string) => valor.trim().toLocaleLowerCase('es');
const normalizarNombre = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
const leerJson = async <T,>(clave: string): Promise<T | null> => {
  const raw = await AsyncStorage.getItem(clave);
  return raw ? JSON.parse(raw) as T : null;
};
const guardarJson = async (clave: string, value: unknown) =>
  AsyncStorage.setItem(clave, JSON.stringify(value));

const generarPlan = async (cuenta: CuentaLocal): Promise<PlanImportacion> => {
  const [pacientesUsuario, citasUsuario, duenoPacientes, duenoCitas, pacientesAntiguos, citasAntiguas] = await Promise.all([
    leerJson<PacienteLocal[]>(`agenda_cribe_pacientes_v2:${cuenta.id}`),
    leerJson<CitaLocal[]>(`agenda_cribe_citas_v2:${cuenta.id}`),
    AsyncStorage.getItem('agenda_cribe_pacientes_dueno_v1'),
    AsyncStorage.getItem('agenda_cribe_citas_dueno_v1'),
    leerJson<PacienteLocal[]>('agenda_cribe_pacientes_v1'),
    leerJson<CitaLocal[]>('agenda_cribe_citas_v1'),
  ]);
  const pacientes = pacientesUsuario ?? (duenoPacientes === cuenta.id ? pacientesAntiguos : null) ?? [];
  const citas = citasUsuario ?? (duenoCitas === cuenta.id ? citasAntiguas : null) ?? [];
  const pacientesValidos = pacientes.filter(p => p && p.archivado !== true);
  const pacienteIdPorIdLocal = new Map<string, string>();
  const rowsPacientes = pacientesValidos.map(paciente => {
    const id = Crypto.randomUUID();
    pacienteIdPorIdLocal.set(String(paciente.id), id);
    return {
      id,
      name: paciente.nombre.trim(),
      birth_date: /^\d{4}-\d{2}-\d{2}$/.test(paciente.fechaNacimiento ?? '') ? paciente.fechaNacimiento : null,
      phone: (paciente.telefono ?? '').replace(/\D/g, ''),
      email: (paciente.correo ?? '').trim(),
      pronouns: paciente.pronombres ?? '',
    };
  }).filter(row => row.name);

  const nombrePacienteCount = new Map<string, number>();
  for (const paciente of pacientesValidos) {
    const nombre = normalizarNombre(paciente.nombre);
    nombrePacienteCount.set(nombre, (nombrePacienteCount.get(nombre) ?? 0) + 1);
  }
  const rowsCitas = citas.filter(cita => cita && cita.fecha && cita.hora && cita.paciente).map(cita => {
    const linkedPatientId = cita.pacienteId ? pacienteIdPorIdLocal.get(String(cita.pacienteId)) : undefined;
    const multipleNameMatches = (nombrePacienteCount.get(normalizarNombre(cita.paciente)) ?? 0) > 1;
    const status = cita.estadoConfirmacion === 'cancelada'
      ? 'cancelada'
      : cita.estadoConfirmacion === 'confirmada' || cita.confirmada === true
        ? 'confirmada'
        : 'pendiente';
    return {
      id: Crypto.randomUUID(),
      patient_id: linkedPatientId ?? null,
      patient_name_snapshot: linkedPatientId ? null : cita.paciente.trim(),
      patient_review_required: !linkedPatientId && (Boolean(cita.pacienteRevisar) || multipleNameMatches),
      appointment_date: cita.fecha,
      appointment_time: cita.hora.length === 5 ? `${cita.hora}:00` : cita.hora,
      appointment_type: cita.tipo?.trim() || 'Terapia individual',
      clinical_notes: cita.notas ?? '',
      confirmation_status: status,
    };
  });

  return { pacientes: rowsPacientes, citas: rowsCitas, cuentasLocalId: cuenta.id, fotoPerfil: cuenta.fotoPerfil };
};

export const importarDatosLocales = async (authUserId: string, email: string) => {
  verificarConfiguracionSupabase();
  const markerKey = `${CLAVE_IMPORTADA}${authUserId}`;
  if (await AsyncStorage.getItem(markerKey)) return;
  const skipImportKey = `${CLAVE_NO_IMPORTAR_CORREO}${normalizar(email)}`;
  if (await AsyncStorage.getItem(skipImportKey)) {
    await AsyncStorage.setItem(markerKey, new Date().toISOString());
    return;
  }

  const cuentas = await leerJson<CuentaLocal[]>(CLAVE_CUENTAS) ?? [];
  const cuentaLocal = cuentas.find(cuenta => normalizar(cuenta.correo) === normalizar(email));
  if (cuentaLocal) {
    const planKey = `${CLAVE_PLAN}${authUserId}`;
    let plan = await leerJson<PlanImportacion>(planKey);
    if (!plan) {
      plan = await generarPlan(cuentaLocal);
      await guardarJson(planKey, plan);
    }

    for (let inicio = 0; inicio < plan.pacientes.length; inicio += 100) {
      const { error } = await supabase.from('patients').upsert(
        plan.pacientes.slice(inicio, inicio + 100).map(row => ({ ...row, owner_id: authUserId })),
        { onConflict: 'id' },
      );
      if (error) throw new Error(`No se pudieron importar los pacientes locales: ${error.message}`);
    }
    for (let inicio = 0; inicio < plan.citas.length; inicio += 100) {
      const { error } = await supabase.from('appointments').upsert(
        plan.citas.slice(inicio, inicio + 100).map(row => ({ ...row, owner_id: authUserId })),
        { onConflict: 'id' },
      );
      if (error) throw new Error(`No se pudieron importar las citas locales: ${error.message}`);
    }

    if (plan.fotoPerfil) await AsyncStorage.setItem(`${CLAVE_FOTO}${authUserId}`, plan.fotoPerfil);
    const restantes = cuentas.filter(cuenta => cuenta.id !== cuentaLocal.id);
    await guardarJson(CLAVE_CUENTAS, restantes);
    await AsyncStorage.removeItem(planKey);
  }
  await AsyncStorage.setItem(markerKey, new Date().toISOString());
};
