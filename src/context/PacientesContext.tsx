import React, { createContext, useState, useEffect, useCallback, useMemo, ReactNode, useRef } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../services/supabase';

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
  errorCarga: string | null;
  recargar: () => Promise<void>;
  agregarPaciente: (datos: DatosPaciente) => Promise<string>;
  editarPaciente: (id: string, datos: DatosPaciente) => Promise<void>;
  eliminarPaciente: (id: string) => Promise<void>;
}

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
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [usuarioDatosId, setUsuarioDatosId] = useState<string | null>(null);
  const cargaToken = useRef(0);

  const cargarPacientes = useCallback(async (id: string) => {
    const token = ++cargaToken.current;
    setCargando(true);
    setErrorCarga(null);
    try {
      const { data, error } = await supabase.from('patients')
        .select('id,name,birth_date,phone,email,pronouns')
        .eq('owner_id', id)
        .order('name');
      if (error) throw new Error(`No se pudieron cargar los pacientes: ${error.message}`);
      if (token !== cargaToken.current) return;
      setPacientes((data ?? []).map(row => ({
        id: row.id,
        nombre: row.name,
        fechaNacimiento: row.birth_date ?? '',
        telefono: row.phone,
        correo: row.email,
        pronombres: row.pronouns,
      })));
      setUsuarioDatosId(id);
    } catch (error) {
      if (token !== cargaToken.current) return;
      const mensaje = error instanceof Error ? error.message : 'No se pudieron cargar los pacientes.';
      setErrorCarga(mensaje);
      throw error;
    } finally {
      if (token === cargaToken.current) setCargando(false);
    }
  }, []);

  const recargar = useCallback(async () => {
    if (usuarioId && !cargandoAuth) await cargarPacientes(usuarioId);
  }, [usuarioId, cargandoAuth, cargarPacientes]);

  useEffect(() => {
    if (cargandoAuth) return;
    let activo = true;
    if (!usuarioId) {
      cargaToken.current += 1;
      const timer = setTimeout(() => {
        if (!activo) return;
        setPacientes([]);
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
      void cargarPacientes(usuarioId).catch(error => {
        if (activo) console.error('Error al cargar pacientes', error);
      });
    }, 0);
    return () => {
      activo = false;
      clearTimeout(timer);
      cargaToken.current += 1;
    };
  }, [cargandoAuth, usuarioId, cargarPacientes]);

  const agregarPaciente = useCallback(async (datos: DatosPaciente) => {
    if (!usuarioId) throw new Error('Inicia sesión para guardar un paciente.');
    const { data, error } = await supabase.from('patients').insert({
      owner_id: usuarioId,
      name: datos.nombre.trim(),
      birth_date: datos.fechaNacimiento || null,
      phone: datos.telefono.replace(/\D/g, ''),
      email: datos.correo.trim(),
      pronouns: datos.pronombres ?? '',
    }).select('id').single();
    if (error) throw new Error(`No se pudo guardar el paciente: ${error.message}`);
    const nuevo = { ...datos, id: data.id };
    setPacientes(actuales => [...actuales, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
    return nuevo.id;
  }, [usuarioId]);

  const editarPaciente = useCallback(async (id: string, datos: DatosPaciente) => {
    const { error } = await supabase.from('patients').update({
      name: datos.nombre.trim(),
      birth_date: datos.fechaNacimiento || null,
      phone: datos.telefono.replace(/\D/g, ''),
      email: datos.correo.trim(),
      pronouns: datos.pronombres ?? '',
    }).eq('id', id);
    if (error) throw new Error(`No se pudo actualizar el paciente: ${error.message}`);
    setPacientes(actuales => actuales.map(paciente => paciente.id === id ? { ...datos, id } : paciente));
  }, []);

  const eliminarPaciente = useCallback(async (id: string) => {
    const { error } = await supabase.from('patients').delete().eq('id', id);
    if (error) throw new Error(`No se pudo eliminar el paciente: ${error.message}`);
    setPacientes(actuales => actuales.filter(paciente => paciente.id !== id));
  }, []);

  const valor = useMemo(() => ({
    pacientes: usuarioId && usuarioDatosId === usuarioId && !cargando ? pacientes : [],
    cargando: Boolean(usuarioId && !errorCarga && (cargando || cargandoAuth || usuarioDatosId !== usuarioId)),
    errorCarga,
    recargar,
    agregarPaciente,
    editarPaciente,
    eliminarPaciente,
  }), [pacientes, cargando, errorCarga, usuarioId, usuarioDatosId, cargandoAuth, recargar, agregarPaciente, editarPaciente, eliminarPaciente]);

  return <PacientesContext.Provider value={valor}>{children}</PacientesContext.Provider>;
};
