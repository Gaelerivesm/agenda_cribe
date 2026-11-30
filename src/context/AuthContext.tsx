import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Apariencia } from '../theme/tema';
import { validarNombreUsuario } from '../utils/validaciones';
import { contienePalabraInapropiada, validarCorreo } from '../utils/utilidades';

export interface Usuario {
  id: string;
  nombre: string;
  usuario: string;
  correo: string;
  telefono: string;
  passwordHash: string;
  passwordSalt: string;
  especialidad?: string;
  paleta?: string;
  apariencia?: Apariencia;
  modoOscuro?: boolean | 'beige';
  fotoPerfil?: string;
  preguntaSeguridad?: string;
  respuestaSalt?: string;
  respuestaHash?: string;
  intensidadHaptica?: 'baja' | 'media' | 'alta' | 'desactivada';
  notificacionesActivas?: boolean;
  notificarCitasHoy?: boolean;
  notificarPorConfirmar?: boolean;
  notificarCumpleanos?: boolean;
}

interface ResultadoAuth {
  exito: boolean;
  error?: string;
  correo?: string;
  preguntaSeguridad?: string;
}

interface AuthContextType {
  usuarioActual: Usuario | null;
  estaAutenticado: boolean;
  cargandoAuth: boolean;
  iniciarSesion: (usuarioOCorreo: string, password: string) => Promise<ResultadoAuth>;
  registrarse: (nombre: string, usuario: string, correo: string, telefono: string, password: string, especialidad?: string, preguntaSeguridad?: string, respuestaSeguridad?: string) => Promise<ResultadoAuth>;
  cerrarSesion: () => void;
  obtenerPreguntaSeguridad: (correoOUser: string) => Promise<ResultadoAuth>;
  encontrarCorreo: (usuarioOTelefono: string) => Promise<ResultadoAuth>;
  restablecerPassword: (correoOUser: string, respuesta: string, nuevaPassword: string) => Promise<ResultadoAuth>;
  cambiarPassword: (passwordActual: string, nuevaPassword: string) => Promise<ResultadoAuth>;
  verificarPasswordActual: (password: string) => Promise<boolean>;
  actualizarPreguntaSeguridad: (passwordActual: string, pregunta: string, respuesta: string) => Promise<ResultadoAuth>;
  actualizarIntensidadHaptica: (intensidadHaptica: NonNullable<Usuario['intensidadHaptica']>) => Promise<boolean>;
  actualizarPerfil: (nombre: string, especialidad?: string, correo?: string, telefono?: string) => Promise<boolean>;
  actualizarPreferenciasNotificaciones: (preferencias: { activas: boolean; citasHoy: boolean; porConfirmar: boolean; cumpleanos: boolean }) => Promise<boolean>;
  actualizarPaleta: (paleta: string) => Promise<boolean>;
  actualizarApariencia: (apariencia: Apariencia) => Promise<boolean>;
  actualizarFotoPerfil: (fotoPerfil: string | null) => Promise<boolean>;
}

const CLAVE_CUENTAS = 'agenda_cribe_cuentas_v2';
const CLAVE_SESION = 'agenda_cribe_sesion_v2';
const PREFIJO_INTENTOS = 'agenda_cribe_intentos_v1:';
const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

export const validarPassword = (password: string) =>
  password.length >= 8 && /\p{N}/u.test(password) && /\p{Lu}/u.test(password) && /[^\p{L}\p{N}\s]/u.test(password);

const normalizar = (valor: string) => valor.trim().toLowerCase();
const digitosHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const hashPassword = (password: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`);

const leerCuentas = async (): Promise<Usuario[]> => {
  try {
    const valor = await AsyncStorage.getItem(CLAVE_CUENTAS);
    return valor ? JSON.parse(valor) as Usuario[] : [];
  } catch {
    return [];
  }
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const esquemaSistema = useColorScheme();
  const [cuentas, setCuentas] = useState<Usuario[]>([]);
  const [usuarioActual, setUsuarioActual] = useState<Usuario | null>(null);
  const [cargandoAuth, setCargandoAuth] = useState(true);

  const usuarioVisible = useMemo(() => {
    if (!usuarioActual) return null;
    const apariencia = usuarioActual.apariencia ?? (usuarioActual.modoOscuro === true ? 'oscuro' : 'sistema');
    const modoOscuro: boolean | 'beige' = apariencia === 'beige'
      ? 'beige'
      : apariencia === 'oscuro' || (apariencia === 'sistema' && esquemaSistema === 'dark');
    return { ...usuarioActual, apariencia, modoOscuro };
  }, [usuarioActual, esquemaSistema]);

  useEffect(() => {
    let activo = true;
    const inicializar = async () => {
      try {
        const [cuentasGuardadas, sesionId] = await Promise.all([
          leerCuentas(),
          AsyncStorage.getItem(CLAVE_SESION),
        ]);
        if (!activo) return;
        setCuentas(cuentasGuardadas);
        setUsuarioActual(cuentasGuardadas.find(c => c.id === sesionId) ?? null);
        if (sesionId && !cuentasGuardadas.some(c => c.id === sesionId)) {
          await AsyncStorage.removeItem(CLAVE_SESION);
        }
      } catch (error) {
        console.log('No se pudo restaurar la sesión local', error);
      } finally {
        if (activo) setCargandoAuth(false);
      }
    };
    void inicializar();
    return () => { activo = false; };
  }, []);

  const guardarCuentas = useCallback(async (nuevas: Usuario[]) => {
    try {
      await AsyncStorage.setItem(CLAVE_CUENTAS, JSON.stringify(nuevas));
      setCuentas(nuevas);
      return true;
    } catch (error) {
      console.log('No se pudo guardar la cuenta local', error);
      return false;
    }
  }, []);

  const iniciarSesion = useCallback(async (usuarioOCorreo: string, password: string): Promise<ResultadoAuth> => {
    const ident = normalizar(usuarioOCorreo);
    const telefonoIdentificador = ident.replace(/\D/g, '');
    const identificadorNormalizado = /^\d{10}$/.test(telefonoIdentificador) ? telefonoIdentificador : ident;
    const cuenta = cuentas.find(c => c.correo === identificadorNormalizado || c.usuario === identificadorNormalizado || c.telefono === identificadorNormalizado);
    if (!cuenta) return { exito: false, error: 'Usuario inválido. Revisa el correo, usuario o teléfono.' };
    const claveIntentos = `${PREFIJO_INTENTOS}${cuenta?.id ?? identificadorNormalizado}`;
    const ahora = Date.now();
    let intentos = { cantidad: 0, bloqueadoHasta: 0 };
    try {
      const guardado = await AsyncStorage.getItem(claveIntentos);
      if (guardado) intentos = { ...intentos, ...JSON.parse(guardado) };
    } catch { /* Si el registro de intentos falla, el acceso sigue verificándose. */ }

    if (intentos.bloqueadoHasta > ahora) {
      const minutos = Math.ceil((intentos.bloqueadoHasta - ahora) / 60000);
      return { exito: false, error: `Demasiados intentos. Vuelve a probar en ${minutos} min.` };
    }

    const hashIngresado = await hashPassword(password, cuenta.passwordSalt);
    if (hashIngresado !== cuenta.passwordHash) {
      const previos = intentos.bloqueadoHasta > 0 && intentos.bloqueadoHasta <= ahora ? 0 : intentos.cantidad;
      const cantidad = previos + 1;
      const bloqueadoHasta = cantidad >= MAX_INTENTOS ? ahora + BLOQUEO_MS : 0;
      await AsyncStorage.setItem(claveIntentos, JSON.stringify({ cantidad, bloqueadoHasta }));
      return {
        exito: false,
        error: bloqueadoHasta
          ? 'Alcanzaste 5 intentos fallidos. El acceso se bloqueó durante 15 minutos.'
          : `Usuario o contraseña incorrectos. Intentos restantes: ${MAX_INTENTOS - cantidad}.`,
      };
    }

    try {
      await AsyncStorage.removeItem(claveIntentos);
      await AsyncStorage.setItem(CLAVE_SESION, cuenta.id);
    } catch {
      return { exito: false, error: 'No se pudo guardar la sesión en este dispositivo.' };
    }
    setUsuarioActual(cuenta);
    return { exito: true };
  }, [cuentas]);

  const registrarse = useCallback(async (
    nombre: string,
    usuario: string,
    correo: string,
    telefono: string,
    password: string,
    especialidad?: string,
    preguntaSeguridad?: string,
    respuestaSeguridad?: string
  ): Promise<ResultadoAuth> => {
    const email = normalizar(correo);
    const user = normalizar(usuario);
    const validacionUsuario = validarNombreUsuario(user);
    if (!validacionUsuario.valido) return { exito: false, error: validacionUsuario.error };
    if (!user || /^\p{N}+$/u.test(user)) {
      return { exito: false, error: 'El nombre de usuario debe incluir letras y no puede ser solo números.' };
    }
    if (contienePalabraInapropiada(user) || contienePalabraInapropiada(nombre)) {
      return { exito: false, error: 'El nombre y el usuario no pueden incluir palabras ofensivas.' };
    }
    const phone = telefono.replace(/\D/g, '');
    const pregunta = preguntaSeguridad?.trim() ?? '';
    const respuesta = respuestaSeguridad?.trim() ?? '';
    const validacionCorreo = validarCorreo(email);
    if (!validacionCorreo.valido) return { exito: false, error: validacionCorreo.error };
    if (!/^\d{10}$/.test(phone)) return { exito: false, error: 'El teléfono debe tener exactamente 10 dígitos.' };
    if (!validarPassword(password)) return { exito: false, error: 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.' };
    if (Boolean(pregunta) !== Boolean(respuesta)) return { exito: false, error: 'Completa tanto la pregunta como la respuesta de seguridad, o deja ambos campos vacíos.' };
    if (cuentas.some(c => c.correo === email)) return { exito: false, error: 'Ese correo ya está registrado.' };
    if (cuentas.some(c => c.usuario === user)) return { exito: false, error: 'Ese nombre de usuario ya está en uso.' };
    if (cuentas.some(c => c.telefono === phone)) return { exito: false, error: 'Ese teléfono ya está registrado.' };

    const passwordSalt = digitosHex(await Crypto.getRandomBytesAsync(16));
    const passwordHash = await hashPassword(password, passwordSalt);
    const respuestaSalt = pregunta ? digitosHex(await Crypto.getRandomBytesAsync(16)) : undefined;
    const respuestaHash = respuestaSalt ? await hashPassword(normalizar(respuesta), respuestaSalt) : undefined;
    const nueva: Usuario = {
      id: Crypto.randomUUID(),
      nombre: nombre.trim(),
      usuario: user,
      correo: email,
      telefono: phone,
      passwordSalt,
      passwordHash,
      preguntaSeguridad: pregunta || undefined,
      respuestaSalt,
      respuestaHash,
      especialidad: especialidad?.trim() || 'Terapeuta / Psicólogo',
      paleta: 'rosa',
      apariencia: 'sistema',
      notificacionesActivas: true,
      notificarCitasHoy: true,
      notificarPorConfirmar: true,
      notificarCumpleanos: true,
    };
    const nuevas = [...cuentas, nueva];
    if (!await guardarCuentas(nuevas)) return { exito: false, error: 'No se pudo guardar la cuenta en este dispositivo.' };
    try {
      await AsyncStorage.setItem(CLAVE_SESION, nueva.id);
    } catch {
      return { exito: false, error: 'La cuenta se guardó, pero no se pudo iniciar la sesión. Intenta entrar de nuevo.' };
    }
    setUsuarioActual(nueva);
    return { exito: true };
  }, [cuentas, guardarCuentas]);

  const cerrarSesion = useCallback(() => {
    setUsuarioActual(null);
    void AsyncStorage.removeItem(CLAVE_SESION);
  }, []);

  const obtenerPreguntaSeguridad = useCallback(async (correoOUser: string): Promise<ResultadoAuth> => {
    const busqueda = normalizar(correoOUser);
    const telefonoBusqueda = busqueda.replace(/\D/g, '');
    const identificadorNormalizado = /^\d{10}$/.test(telefonoBusqueda) ? telefonoBusqueda : busqueda;
    const cuenta = cuentas.find(c => c.correo === identificadorNormalizado || c.usuario === identificadorNormalizado || c.telefono === identificadorNormalizado);
    if (!cuenta) return { exito: false, error: 'No encontramos ninguna cuenta con ese usuario o correo.' };

    if (!cuenta.preguntaSeguridad || !cuenta.respuestaSalt || !cuenta.respuestaHash) {
      return { exito: false, error: 'Esta cuenta no tiene una pregunta de seguridad. Contacta al soporte para recuperar el acceso.' };
    }
    return { exito: true, preguntaSeguridad: cuenta.preguntaSeguridad };
  }, [cuentas]);

  const encontrarCorreo = useCallback(async (usuarioOTelefono: string): Promise<ResultadoAuth> => {
    const busqueda = normalizar(usuarioOTelefono);
    const telefonoBusqueda = busqueda.replace(/\D/g, '');
    const identificadorNormalizado = /^\d{10}$/.test(telefonoBusqueda) ? telefonoBusqueda : busqueda;
    const cuenta = cuentas.find(c => c.usuario === identificadorNormalizado || c.telefono === identificadorNormalizado);
    if (!cuenta) return { exito: false, error: 'No encontramos una cuenta con ese usuario o teléfono.' };
    return { exito: true, correo: cuenta.correo };
  }, [cuentas]);

  const restablecerPassword = useCallback(async (
    correoOUser: string,
    respuesta: string,
    nuevaPassword: string
  ): Promise<ResultadoAuth> => {
    if (!validarPassword(nuevaPassword)) return { exito: false, error: 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.' };
    const busqueda = normalizar(correoOUser);
    const telefonoBusqueda = busqueda.replace(/\D/g, '');
    const identificadorNormalizado = /^\d{10}$/.test(telefonoBusqueda) ? telefonoBusqueda : busqueda;
    const index = cuentas.findIndex(c => c.correo === identificadorNormalizado || c.usuario === identificadorNormalizado || c.telefono === identificadorNormalizado);
    if (index === -1) return { exito: false, error: 'Cuenta no encontrada.' };
    const cuenta = cuentas[index];
    if (!cuenta.respuestaSalt || !cuenta.respuestaHash) return { exito: false, error: 'Esta cuenta no tiene una pregunta de seguridad configurada.' };
    if (await hashPassword(normalizar(respuesta), cuenta.respuestaSalt) !== cuenta.respuestaHash) {
      return { exito: false, error: 'La respuesta de seguridad no coincide.' };
    }
    const passwordSalt = digitosHex(await Crypto.getRandomBytesAsync(16));
    const nuevas = [...cuentas];
    nuevas[index] = { ...nuevas[index], passwordSalt, passwordHash: await hashPassword(nuevaPassword, passwordSalt) };
    if (!await guardarCuentas(nuevas)) return { exito: false, error: 'No se pudo guardar la contraseña en este dispositivo.' };
    return { exito: true };
  }, [cuentas, guardarCuentas]);

  const cambiarPassword = useCallback(async (passwordActual: string, nuevaPassword: string): Promise<ResultadoAuth> => {
    if (!usuarioActual) return { exito: false, error: 'Inicia sesión para cambiar la contraseña.' };
    const hashActual = await hashPassword(passwordActual, usuarioActual.passwordSalt);
    if (hashActual !== usuarioActual.passwordHash) return { exito: false, error: 'La contraseña actual es incorrecta.' };
    if (!validarPassword(nuevaPassword)) return { exito: false, error: 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.' };
    const passwordSalt = digitosHex(await Crypto.getRandomBytesAsync(16));
    const actualizado = { ...usuarioActual, passwordSalt, passwordHash: await hashPassword(nuevaPassword, passwordSalt) };
    const nuevas = cuentas.map(c => c.id === actualizado.id ? actualizado : c);
    if (!await guardarCuentas(nuevas)) return { exito: false, error: 'No se pudo guardar la contraseña en este dispositivo.' };
    setUsuarioActual(actualizado);
    return { exito: true };
  }, [cuentas, guardarCuentas, usuarioActual]);

  const verificarPasswordActual = useCallback(async (password: string) => {
    if (!usuarioActual) return false;
    return await hashPassword(password, usuarioActual.passwordSalt) === usuarioActual.passwordHash;
  }, [usuarioActual]);

  const actualizarPreguntaSeguridad = useCallback(async (passwordActual: string, pregunta: string, respuesta: string): Promise<ResultadoAuth> => {
    if (!usuarioActual) return { exito: false, error: 'Inicia sesión para actualizar tu pregunta de seguridad.' };
    if (!await verificarPasswordActual(passwordActual)) return { exito: false, error: 'La contraseña actual es incorrecta.' };
    if (!pregunta.trim() || !respuesta.trim()) return { exito: false, error: 'Completa la pregunta y la respuesta.' };
    const respuestaSalt = digitosHex(await Crypto.getRandomBytesAsync(16));
    const actualizado = {
      ...usuarioActual,
      preguntaSeguridad: pregunta.trim(),
      respuestaSalt,
      respuestaHash: await hashPassword(normalizar(respuesta), respuestaSalt),
    };
    const guardado = await guardarCuentas(cuentas.map(c => c.id === actualizado.id ? actualizado : c));
    if (guardado) setUsuarioActual(actualizado);
    return guardado ? { exito: true } : { exito: false, error: 'No se pudo guardar el cambio en este dispositivo.' };
  }, [cuentas, guardarCuentas, usuarioActual, verificarPasswordActual]);

  const actualizarUsuario = useCallback(async (cambios: Partial<Usuario>): Promise<boolean> => {
    if (!usuarioActual) return false;
    const actualizado = { ...usuarioActual, ...cambios };
    const guardado = await guardarCuentas(cuentas.map(c => c.id === actualizado.id ? actualizado : c));
    if (!guardado) return false;
    setUsuarioActual(actualizado);
    return true;
  }, [cuentas, guardarCuentas, usuarioActual]);

  const actualizarIntensidadHaptica = useCallback((intensidadHaptica: NonNullable<Usuario['intensidadHaptica']>) => actualizarUsuario({ intensidadHaptica }), [actualizarUsuario]);

  const actualizarPerfil = useCallback((nombre: string, especialidad?: string, correo?: string, telefono?: string) => {
    if (!usuarioActual) return Promise.resolve(false);
    const email = correo !== undefined ? normalizar(correo) : usuarioActual.correo;
    const phone = telefono !== undefined ? telefono.replace(/\D/g, '') : usuarioActual.telefono;
    if (correo !== undefined) {
      const validacionCorreo = validarCorreo(email);
      if (!validacionCorreo.valido) return Promise.resolve(false);
    }
    if (telefono !== undefined && !/^\d{10}$/.test(phone)) return Promise.resolve(false);
    if (correo !== undefined && cuentas.some(c => c.id !== usuarioActual.id && c.correo === email)) return Promise.resolve(false);
    if (telefono !== undefined && cuentas.some(c => c.id !== usuarioActual.id && c.telefono === phone)) return Promise.resolve(false);
    return actualizarUsuario({
      nombre: nombre.trim(),
      especialidad: especialidad !== undefined ? especialidad.trim() : usuarioActual.especialidad,
      correo: email,
      telefono: phone,
    });
  }, [actualizarUsuario, cuentas, usuarioActual]);

  const actualizarPreferenciasNotificaciones = useCallback((preferencias: { activas: boolean; citasHoy: boolean; porConfirmar: boolean; cumpleanos: boolean }) =>
    actualizarUsuario({
      notificacionesActivas: preferencias.activas,
      notificarCitasHoy: preferencias.citasHoy,
      notificarPorConfirmar: preferencias.porConfirmar,
      notificarCumpleanos: preferencias.cumpleanos,
    }), [actualizarUsuario]);

  const actualizarPaleta = useCallback((paleta: string) => actualizarUsuario({ paleta }), [actualizarUsuario]);

  const actualizarApariencia = useCallback((apariencia: Apariencia) => actualizarUsuario({ apariencia }), [actualizarUsuario]);

  const actualizarFotoPerfil = useCallback((fotoPerfil: string | null) => actualizarUsuario({ fotoPerfil: fotoPerfil ?? undefined }), [actualizarUsuario]);

  const valor = useMemo(() => ({
    usuarioActual: usuarioVisible,
    estaAutenticado: usuarioVisible !== null,
    cargandoAuth,
    iniciarSesion,
    registrarse,
    cerrarSesion,
    obtenerPreguntaSeguridad,
    encontrarCorreo,
    restablecerPassword,
    cambiarPassword,
    verificarPasswordActual,
    actualizarPreguntaSeguridad,
    actualizarIntensidadHaptica,
    actualizarPerfil,
    actualizarPreferenciasNotificaciones,
    actualizarPaleta,
    actualizarApariencia,
    actualizarFotoPerfil,
  }), [usuarioVisible, cargandoAuth, iniciarSesion, registrarse, cerrarSesion, obtenerPreguntaSeguridad, encontrarCorreo, restablecerPassword, cambiarPassword, verificarPasswordActual, actualizarPreguntaSeguridad, actualizarIntensidadHaptica, actualizarPerfil, actualizarPreferenciasNotificaciones, actualizarPaleta, actualizarApariencia, actualizarFotoPerfil]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  return context;
};
