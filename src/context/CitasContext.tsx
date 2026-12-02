import React, { createContext, useState, useEffect, useCallback, useMemo, ReactNode, useContext, useRef } from 'react';
import { Alert } from 'react-native';
import { useAuth } from './AuthContext';
import { PacientesContext } from './PacientesContext';
import { EstadoConfirmacionCita } from '../utils/citas';
import { supabase } from '../services/supabase';

export interface Cita {
  id: string;
  paciente: string;
  pacienteId?: string;
  pacienteRevisar?: boolean;
  fecha: string;
  hora: string;
  tipo: string;
  notas: string;
  estadoConfirmacion: EstadoConfirmacionCita;
  importeCentavos?: number | null;
  estadoPago?: 'sin_cobro' | 'pendiente' | 'pagada';
  pagadaEn?: string | null;
}

export type DatosCita = Omit<Cita, 'id'>;

interface CitasContextType {
  citas: Cita[];
  cargando: boolean;
  errorCarga: string | null;
  recargar: () => Promise<void>;
  agregarCita: (cita: DatosCita) => Promise<string>;
  editarCita: (id: string, datos: DatosCita) => Promise<void>;
  eliminarCita: (id: string) => Promise<void>;
  actualizarPago: (id: string, pagada: boolean) => Promise<void>;
}

export const formatearFecha = (fecha: Date) => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

const normalizarNombrePaciente = (nombre: string) => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

const desdeFila = (row: {
  id: string;
  patient_id: string | null;
  patient_name: string;
  patient_review_required: boolean;
  appointment_date: string;
  appointment_time: string;
  appointment_type: string;
  clinical_notes: string;
  confirmation_status: EstadoConfirmacionCita;
  fee_amount_cents: number | null;
  payment_status: 'sin_cobro' | 'pendiente' | 'pagada';
  paid_at: string | null;
}): Cita => ({
  id: row.id,
  paciente: row.patient_name,
  pacienteId: row.patient_id ?? undefined,
  pacienteRevisar: row.patient_review_required,
  fecha: row.appointment_date,
  hora: row.appointment_time.slice(0, 5),
  tipo: row.appointment_type,
  notas: row.clinical_notes,
  estadoConfirmacion: row.confirmation_status,
  importeCentavos: row.fee_amount_cents,
  estadoPago: row.payment_status,
  pagadaEn: row.paid_at,
});

export const CitasContext = createContext<CitasContextType | undefined>(undefined);

export const CitasProvider = ({ children }: { children: ReactNode }) => {
  const { usuarioActual, cargandoAuth } = useAuth();
  const pacientesContext = useContext(PacientesContext);
  const usuarioId = usuarioActual?.id ?? null;
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [usuarioDatosId, setUsuarioDatosId] = useState<string | null>(null);
  const cargaToken = useRef(0);
  const usuarioAlertaMigracion = useRef<string | null>(null);

  const cargarCitas = useCallback(async (id: string) => {
    const token = ++cargaToken.current;
    setCargando(true);
    setErrorCarga(null);
    try {
      const { data, error } = await supabase.from('appointments_with_patient')
        .select('id,patient_id,patient_name,patient_review_required,appointment_date,appointment_time,appointment_type,clinical_notes,confirmation_status,fee_amount_cents,payment_status,paid_at')
        .eq('owner_id', id)
        .order('appointment_date')
        .order('appointment_time');
      if (error) throw new Error(`No se pudieron cargar las citas: ${error.message}`);
      if (token !== cargaToken.current) return;
      setCitas((data ?? []).map(row => desdeFila(row)));
      setUsuarioDatosId(id);
    } catch (error) {
      if (token !== cargaToken.current) return;
      const mensaje = error instanceof Error ? error.message : 'No se pudieron cargar las citas.';
      setErrorCarga(mensaje);
      throw error;
    } finally {
      if (token === cargaToken.current) setCargando(false);
    }
  }, []);

  const recargar = useCallback(async () => {
    if (usuarioId && !cargandoAuth) await cargarCitas(usuarioId);
  }, [usuarioId, cargandoAuth, cargarCitas]);

  useEffect(() => {
    if (cargandoAuth) return;
    let activo = true;
    if (!usuarioId) {
      cargaToken.current += 1;
      const timer = setTimeout(() => {
        if (!activo) return;
        setCitas([]);
        setUsuarioDatosId(null);
        setErrorCarga(null);
        setCargando(false);
      }, 0);
      return () => {
        activo = false;
        clearTimeout(timer);
      };
    }
    const timer = setTimeout(() => {
      void cargarCitas(usuarioId).catch(error => {
        if (activo) console.error('Error al cargar citas', error);
      });
    }, 0);
    return () => {
      activo = false;
      clearTimeout(timer);
      cargaToken.current += 1;
    };
  }, [cargandoAuth, usuarioId, cargarCitas]);

  useEffect(() => {
    if (!pacientesContext || pacientesContext.cargando || cargando || !usuarioId) return;
    const pacientes = pacientesContext.pacientes;
    const ambiguas = citas.filter(cita => !cita.pacienteId && pacientes.filter(p => normalizarNombrePaciente(p.nombre) === normalizarNombrePaciente(cita.paciente)).length > 1);
    if (ambiguas.length > 0 && usuarioAlertaMigracion.current !== usuarioId) {
      usuarioAlertaMigracion.current = usuarioId;
      Alert.alert('Citas por revisar', `${ambiguas.length} cita${ambiguas.length === 1 ? '' : 's'} coincide${ambiguas.length === 1 ? '' : 'n'} con pacientes que comparten nombre. Edita cada cita y selecciona la ficha correcta para vincularla.`);
    }
    const vinculos = citas.flatMap(cita => {
      if (cita.pacienteId) return [];
      const coincidencias = pacientes.filter(p => normalizarNombrePaciente(p.nombre) === normalizarNombrePaciente(cita.paciente));
      return coincidencias.length === 1 ? [{ cita, paciente: coincidencias[0] }] : [];
    });
    if (vinculos.length === 0) return;
    void Promise.all(vinculos.map(async ({ cita, paciente }) => {
      const { error } = await supabase.from('appointments').update({
        patient_id: paciente.id,
        patient_name_snapshot: null,
        patient_review_required: false,
      }).eq('id', cita.id);
      if (error) throw new Error(`No se pudo vincular la cita con el paciente: ${error.message}`);
      setCitas(actuales => actuales.map(actual => actual.id === cita.id
        ? { ...actual, pacienteId: paciente.id, paciente: paciente.nombre, pacienteRevisar: false }
        : actual));
    })).catch(error => console.error('Error al vincular citas heredadas con pacientes', error));
  }, [citas, pacientesContext, usuarioId, cargando]);

  const agregarCita = useCallback(async (datos: DatosCita) => {
    if (!usuarioId) throw new Error('Inicia sesión para guardar una cita.');
    const row = {
      owner_id: usuarioId,
      patient_id: datos.pacienteId ?? null,
      patient_name_snapshot: datos.pacienteId ? null : datos.paciente.trim(),
      patient_review_required: datos.pacienteRevisar ?? false,
      appointment_date: datos.fecha,
      appointment_time: datos.hora.length === 5 ? `${datos.hora}:00` : datos.hora,
      appointment_type: datos.tipo.trim() || 'Terapia individual',
      clinical_notes: datos.notas,
      confirmation_status: datos.estadoConfirmacion,
      fee_amount_cents: datos.importeCentavos ?? null,
      payment_status: datos.importeCentavos ? 'pendiente' : 'sin_cobro',
      paid_at: null,
    };
    const { data, error } = await supabase.from('appointments').insert(row).select('id').single();
    if (error) throw new Error(`No se pudo guardar la cita: ${error.message}`);
    setCitas(actuales => [...actuales, { ...datos, id: data.id, estadoPago: datos.importeCentavos ? 'pendiente' : 'sin_cobro', pagadaEn: null }]);
    return data.id;
  }, [usuarioId]);

  const editarCita = useCallback(async (id: string, datos: DatosCita) => {
    const actual = citas.find(cita => cita.id === id);
    const cambiaImporte = datos.importeCentavos !== undefined && datos.importeCentavos !== actual?.importeCentavos;
    const cobro = cambiaImporte ? {
      fee_amount_cents: datos.importeCentavos,
      payment_status: datos.importeCentavos ? 'pendiente' : 'sin_cobro',
      paid_at: null,
    } : {};
    const { error } = await supabase.from('appointments').update({
      ...cobro,
      patient_id: datos.pacienteId ?? null,
      patient_name_snapshot: datos.pacienteId ? null : datos.paciente.trim(),
      patient_review_required: datos.pacienteRevisar ?? false,
      appointment_date: datos.fecha,
      appointment_time: datos.hora.length === 5 ? `${datos.hora}:00` : datos.hora,
      appointment_type: datos.tipo.trim() || 'Terapia individual',
      clinical_notes: datos.notas,
      confirmation_status: datos.estadoConfirmacion,
    }).eq('id', id);
    if (error) throw new Error(`No se pudo actualizar la cita: ${error.message}`);
    setCitas(actuales => actuales.map(cita => cita.id === id ? {
      ...cita, ...datos, id,
      estadoPago: cambiaImporte ? (datos.importeCentavos ? 'pendiente' : 'sin_cobro') : cita.estadoPago,
      pagadaEn: cambiaImporte ? null : cita.pagadaEn,
    } : cita));
  }, [citas]);

  const actualizarPago = useCallback(async (id: string, pagada: boolean) => {
    if (!usuarioId) throw new Error('Inicia sesión para actualizar el pago.');
    const { data, error } = await supabase.from('appointments').update({
      payment_status: pagada ? 'pagada' : 'pendiente',
      paid_at: pagada ? new Date().toISOString() : null,
    }).eq('id', id).eq('owner_id', usuarioId)
      .select('fee_amount_cents,payment_status,paid_at').single();
    if (error) throw new Error(`No se pudo actualizar el pago: ${error.message}`);
    setCitas(actuales => actuales.map(cita => cita.id === id ? {
      ...cita, importeCentavos: data.fee_amount_cents, estadoPago: data.payment_status, pagadaEn: data.paid_at,
    } : cita));
  }, [usuarioId]);

  const eliminarCita = useCallback(async (id: string) => {
    const { error } = await supabase.from('appointments').delete().eq('id', id);
    if (error) throw new Error(`No se pudo eliminar la cita: ${error.message}`);
    setCitas(actuales => actuales.filter(cita => cita.id !== id));
  }, []);

  const valor = useMemo(() => ({
    citas: usuarioId && usuarioDatosId === usuarioId && !cargando ? citas : [],
    cargando: Boolean(usuarioId && !errorCarga && (cargando || cargandoAuth || usuarioDatosId !== usuarioId)),
    errorCarga,
    recargar,
    agregarCita,
    editarCita,
    eliminarCita,
    actualizarPago,
  }), [citas, cargando, errorCarga, usuarioId, usuarioDatosId, cargandoAuth, recargar, agregarCita, editarCita, eliminarCita, actualizarPago]);

  return <CitasContext.Provider value={valor}>{children}</CitasContext.Provider>;
};
