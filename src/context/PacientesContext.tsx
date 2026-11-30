import React, { createContext, useState, useEffect, useCallback, useMemo, ReactNode, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';

export interface Paciente {
  id: string;
  nombre: string;
  fechaNacimiento: string;
  telefono: string;
  correo: string;
  pronombres?: string;
}

export type DatosPaciente = Omit<Paciente, 'id'>;

interface PacientesContextType {
  pacientes: Paciente[];
  cargando: boolean;
  recargar: () => Promise<void>;
  agregarPaciente: (datos: DatosPaciente) => string;
  editarPaciente: (id: string, datos: DatosPaciente) => void;
  eliminarPaciente: (id: string) => void;
}

const CLAVE_ALMACENAMIENTO = 'agenda_cribe_pacientes_v2';
const CLAVE_ANTIGUA = 'agenda_cribe_pacientes_v1';
const CLAVE_DUENO_ANTIGUO = 'agenda_cribe_pacientes_dueno_v1';

const limpiarArchivados = (valor: unknown): Paciente[] =>
  Array.isArray(valor)
    ? (valor as (Paciente & { archivado?: boolean })[])
      .filter(paciente => paciente.archivado !== true)
      .map(({ archivado: _archivado, ...paciente }) => paciente)
    : [];

const parsearNacimiento = (fecha: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) return null;
  return { anio: Number(m[1]), mes: Number(m[2]) - 1, dia: Number(m[3]) };
};

export const diasParaCumple = (fechaNacimiento: string, ref: Date = new Date()): number | null => {
  const n = parsearNacimiento(fechaNacimiento);
  if (!n) return null;
  const hoy = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  let proximo = new Date(ref.getFullYear(), n.mes, n.dia);
  if (proximo.getTime() < hoy.getTime()) proximo = new Date(ref.getFullYear() + 1, n.mes, n.dia);
  return Math.round((proximo.getTime() - hoy.getTime()) / 86400000);
};

export const calcularEdad = (fechaNacimiento: string, ref: Date = new Date()): number | null => {
  const n = parsearNacimiento(fechaNacimiento);
  if (!n) return null;
  let edad = ref.getFullYear() - n.anio;
  const aunNoCumple = ref.getMonth() < n.mes || (ref.getMonth() === n.mes && ref.getDate() < n.dia);
  if (aunNoCumple) edad -= 1;
  return edad;
};

export const edadQueCumple = (fechaNacimiento: string, ref: Date = new Date()): number | null => {
  const n = parsearNacimiento(fechaNacimiento);
  const dias = diasParaCumple(fechaNacimiento, ref);
  if (!n || dias === null) return null;
  const anioCumple = dias === 0 ? ref.getFullYear() : new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + dias).getFullYear();
  return anioCumple - n.anio;
};

export const PacientesContext = createContext<PacientesContextType | undefined>(undefined);

export const PacientesProvider = ({ children }: { children: ReactNode }) => {
  const { usuarioActual, cargandoAuth } = useAuth();
  const usuarioId = usuarioActual?.id ?? null;
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [usuarioDatosId, setUsuarioDatosId] = useState<string | null>(null);
  const cargaToken = useRef(0);

  const cargarPacientes = useCallback(async (id: string) => {
    const token = ++cargaToken.current;
    setCargando(true);
    const claveUsuario = `${CLAVE_ALMACENAMIENTO}:${id}`;
    try {
      const guardado = await AsyncStorage.getItem(claveUsuario);
      if (token !== cargaToken.current) return;
      if (guardado) {
        const pacientesGuardados = JSON.parse(guardado) as (Paciente & { archivado?: boolean })[];
        const activos = pacientesGuardados
          .filter(paciente => paciente.archivado !== true)
          .map(({ archivado: _archivado, ...paciente }) => paciente);
        setPacientes(activos);
        await AsyncStorage.setItem(claveUsuario, JSON.stringify(activos));
      } else {
        const [duenoAntiguo, antiguo] = await Promise.all([
          AsyncStorage.getItem(CLAVE_DUENO_ANTIGUO),
          AsyncStorage.getItem(CLAVE_ANTIGUA),
        ]);
        if (token !== cargaToken.current) return;
        if (!duenoAntiguo && antiguo) {
          const pacientesMigrados = limpiarArchivados(JSON.parse(antiguo));
          await AsyncStorage.setItem(claveUsuario, JSON.stringify(pacientesMigrados));
          if (token !== cargaToken.current) return;
          await AsyncStorage.setItem(CLAVE_DUENO_ANTIGUO, id);
          if (token !== cargaToken.current) return;
          setPacientes(pacientesMigrados);
        } else {
          setPacientes([]);
        }
      }
      setUsuarioDatosId(id);
    } catch (error) {
      console.log('Error al cargar pacientes', error);
      if (token === cargaToken.current) setPacientes([]);
    } finally {
      if (token === cargaToken.current) setCargando(false);
    }
  }, []);

  const recargar = useCallback(async () => {
    if (!usuarioId || cargandoAuth) return;
    await cargarPacientes(usuarioId);
  }, [usuarioId, cargandoAuth, cargarPacientes]);

  useEffect(() => {
    let activo = true;
    if (cargandoAuth) return;
    const sincronizar = async () => {
      if (!usuarioId) {
        cargaToken.current += 1;
        await Promise.resolve();
        if (!activo) return;
        setPacientes([]);
        setUsuarioDatosId(null);
        setCargando(false);
        return;
      }
      setPacientes([]);
      setUsuarioDatosId(null);
      await cargarPacientes(usuarioId);
    };
    void sincronizar();
    return () => {
      activo = false;
      cargaToken.current += 1;
    };
  }, [cargandoAuth, usuarioId, cargarPacientes]);

  useEffect(() => {
    if (cargando || !usuarioId || usuarioDatosId !== usuarioId) return;
    AsyncStorage.setItem(`${CLAVE_ALMACENAMIENTO}:${usuarioId}`, JSON.stringify(pacientes)).catch(error =>
      console.log('Error al guardar pacientes', error)
    );
  }, [pacientes, cargando, usuarioId, usuarioDatosId]);

  const agregarPaciente = useCallback((datos: DatosPaciente) => {
    const nuevo: Paciente = { ...datos, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    setPacientes(prev => [...prev, nuevo]);
    return nuevo.id;
  }, []);

  const editarPaciente = useCallback((id: string, datos: DatosPaciente) => {
    setPacientes(prev => prev.map(p => (p.id === id ? { ...datos, id } : p)));
  }, []);

  const eliminarPaciente = useCallback((id: string) => {
    setPacientes(prev => prev.filter(p => p.id !== id));
  }, []);

  const valor = useMemo(() => ({
    pacientes: usuarioId && usuarioDatosId === usuarioId ? pacientes : [],
    cargando: cargando || Boolean(usuarioId && usuarioDatosId !== usuarioId),
    recargar,
    agregarPaciente,
    editarPaciente,
    eliminarPaciente,
  }), [pacientes, cargando, usuarioId, usuarioDatosId, recargar, agregarPaciente, editarPaciente, eliminarPaciente]);

  return <PacientesContext.Provider value={valor}>{children}</PacientesContext.Provider>;
};
