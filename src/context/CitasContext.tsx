import React, { createContext, useState, useEffect, useCallback, useMemo, ReactNode, useContext, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { useAuth } from './AuthContext';
import { PacientesContext } from './PacientesContext';
import { EstadoConfirmacionCita } from '../utils/citas';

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
}

export type DatosCita = Omit<Cita, 'id'>;

interface CitasContextType {
  citas: Cita[];
  cargando: boolean;
  recargar: () => Promise<void>;
  agregarCita: (cita: DatosCita) => void;
  editarCita: (id: string, datos: DatosCita) => void;
  eliminarCita: (id: string) => void;
}

const CLAVE_ALMACENAMIENTO = 'agenda_cribe_citas_v2';
const CLAVE_ANTIGUA = 'agenda_cribe_citas_v1';
const CLAVE_DUENO_ANTIGUO = 'agenda_cribe_citas_dueno_v1';

export const formatearFecha = (fecha: Date) => {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
};

const normalizarNombrePaciente = (nombre: string) => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

const normalizarCitasGuardadas = (valor: unknown): Cita[] => {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((entrada: unknown) => {
    if (!entrada || typeof entrada !== 'object') return [];
    const cita = { ...(entrada as Record<string, unknown>) };
    const estado = cita.estadoConfirmacion;
    cita.estadoConfirmacion = estado === 'confirmada' || estado === 'cancelada' || estado === 'pendiente'
      ? estado
      : cita.confirmada === true ? 'confirmada' : 'pendiente';
    delete cita.confirmada;
    return [cita as unknown as Cita];
  });
};

export const CitasContext = createContext<CitasContextType | undefined>(undefined);

export const CitasProvider = ({ children }: { children: ReactNode }) => {
  const { usuarioActual, cargandoAuth } = useAuth();
  const pacientesContext = useContext(PacientesContext);
  const usuarioId = usuarioActual?.id ?? null;
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [usuarioDatosId, setUsuarioDatosId] = useState<string | null>(null);
  const cargaToken = useRef(0);
  const usuarioAlertaMigracion = useRef<string | null>(null);

  const cargarCitas = useCallback(async (id: string) => {
    const token = ++cargaToken.current;
    setCargando(true);
    const claveUsuario = `${CLAVE_ALMACENAMIENTO}:${id}`;
    try {
      const guardado = await AsyncStorage.getItem(claveUsuario);
      if (token !== cargaToken.current) return;
      if (guardado) {
        setCitas(normalizarCitasGuardadas(JSON.parse(guardado)));
      } else {
        const [duenoAntiguo, antiguo] = await Promise.all([
          AsyncStorage.getItem(CLAVE_DUENO_ANTIGUO),
          AsyncStorage.getItem(CLAVE_ANTIGUA),
        ]);
        if (token !== cargaToken.current) return;
        if (!duenoAntiguo && antiguo) {
          await AsyncStorage.setItem(claveUsuario, antiguo);
          if (token !== cargaToken.current) return;
          await AsyncStorage.setItem(CLAVE_DUENO_ANTIGUO, id);
          if (token !== cargaToken.current) return;
          setCitas(normalizarCitasGuardadas(JSON.parse(antiguo)));
        } else {
          setCitas([]);
        }
      }
      setUsuarioDatosId(id);
    } catch (error) {
      console.log('Error al cargar citas', error);
      if (token === cargaToken.current) setCitas([]);
    } finally {
      if (token === cargaToken.current) setCargando(false);
    }
  }, []);

  const recargar = useCallback(async () => {
    if (!usuarioId || cargandoAuth) return;
    await cargarCitas(usuarioId);
  }, [usuarioId, cargandoAuth, cargarCitas]);

  useEffect(() => {
    let activo = true;
    if (cargandoAuth) return;
    const sincronizar = async () => {
      if (!usuarioId) {
        cargaToken.current += 1;
        await Promise.resolve();
        if (!activo) return;
        setCitas([]);
        setUsuarioDatosId(null);
        setCargando(false);
        return;
      }
      setCitas([]);
      setUsuarioDatosId(null);
      await cargarCitas(usuarioId);
    };
    void sincronizar();
    return () => {
      activo = false;
      cargaToken.current += 1;
    };
  }, [cargandoAuth, usuarioId, cargarCitas]);

  useEffect(() => {
    if (!pacientesContext || pacientesContext.cargando || !usuarioId || usuarioDatosId !== usuarioId) return;
    const citasAmbiguas = citas.filter(cita => !cita.pacienteId && pacientesContext.pacientes.filter(p => normalizarNombrePaciente(p.nombre) === normalizarNombrePaciente(cita.paciente)).length > 1);
    if (citasAmbiguas.length > 0 && usuarioAlertaMigracion.current !== usuarioId) {
      usuarioAlertaMigracion.current = usuarioId;
      Alert.alert('Citas por revisar', `${citasAmbiguas.length} cita${citasAmbiguas.length === 1 ? '' : 's'} coincide${citasAmbiguas.length === 1 ? '' : 'n'} con pacientes que comparten nombre. Edita cada cita y selecciona la ficha correcta para vincularla.`);
    }
    const temporizador = setTimeout(() => setCitas(actuales => {
      let cambio = false;
      const migradas = actuales.map(cita => {
        if (cita.pacienteId) return cita;
        const coincidencias = pacientesContext.pacientes.filter(p => normalizarNombrePaciente(p.nombre) === normalizarNombrePaciente(cita.paciente));
        if (coincidencias.length === 1) {
          cambio = true;
          return { ...cita, pacienteId: coincidencias[0].id };
        }
        if (coincidencias.length > 1 && !cita.pacienteRevisar) {
          cambio = true;
          return { ...cita, pacienteRevisar: true };
        }
        return cita;
      });
      return cambio ? migradas : actuales;
    }), 0);
    return () => clearTimeout(temporizador);
  }, [citas, pacientesContext, usuarioId, usuarioDatosId]);

  useEffect(() => {
    if (cargando || !usuarioId || usuarioDatosId !== usuarioId) return;
    AsyncStorage.setItem(`${CLAVE_ALMACENAMIENTO}:${usuarioId}`, JSON.stringify(citas)).catch(error =>
      console.log('Error al guardar citas', error)
    );
  }, [citas, cargando, usuarioId, usuarioDatosId]);

  const agregarCita = useCallback((datos: DatosCita) => {
    const nueva: Cita = { ...datos, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    setCitas(prev => [...prev, nueva]);
  }, []);

  const editarCita = useCallback((id: string, datos: DatosCita) => {
    setCitas(prev => prev.map(c => (c.id === id ? { ...datos, id } : c)));
  }, []);

  const eliminarCita = useCallback((id: string) => {
    setCitas(prev => prev.filter(c => c.id !== id));
  }, []);

  const valor = useMemo(() => ({
    citas: usuarioId && usuarioDatosId === usuarioId ? citas : [],
    cargando: cargando || Boolean(usuarioId && usuarioDatosId !== usuarioId),
    recargar,
    agregarCita,
    editarCita,
    eliminarCita,
  }), [citas, cargando, usuarioId, usuarioDatosId, recargar, agregarCita, editarCita, eliminarCita]);

  return <CitasContext.Provider value={valor}>{children}</CitasContext.Provider>;
};
