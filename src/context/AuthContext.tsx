import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Apariencia } from '../theme/tema';
import { validarNombreUsuario } from '../utils/validaciones';
import { contienePalabraInapropiada, validarCorreo } from '../utils/utilidades';
import { importarDatosLocales } from '../services/migracionSupabase';
import { supabase, verificarConfiguracionSupabase } from '../services/supabase';

export interface Usuario {
  id: string;
  nombre: string;
  usuario: string;
  correo: string;
  telefono: string;
  especialidad?: string;
  paleta?: string;
  apariencia?: Apariencia;
  modoOscuro?: boolean | 'beige';
  fotoPerfil?: string;
  intensidadHaptica?: 'baja' | 'media' | 'alta' | 'desactivada';
  notificacionesActivas?: boolean;
  notificarCitasHoy?: boolean;
  notificarPorConfirmar?: boolean;
  notificarCumpleanos?: boolean;
}

interface ResultadoAuth {
  exito: boolean;
  error?: string;
  requiereConfirmacion?: boolean;
}

interface PerfilDB {
  id: string;
  full_name: string;
  username: string | null;
  phone: string | null;
  specialty: string;
  accent_color: string;
  appearance: Apariencia;
  haptic_feedback: Usuario['intensidadHaptica'];
  notifications_enabled: boolean;
  notify_today_appointments: boolean;
  notify_unconfirmed_appointments: boolean;
  notify_birthdays: boolean;
}

export type FotoPerfilInput = string | {
  uri: string;
  base64?: string | null;
  mimeType?: string | null;
};

interface AuthContextType {
  proteccionCaptura: boolean;
  actualizarProteccionCaptura: (passwordActual: string, activa: boolean) => Promise<boolean>;
  usuarioActual: Usuario | null;
  estaAutenticado: boolean;
  cargandoAuth: boolean;
  errorAuth: string | null;
  errorSesion: string | null;
  reintentarSesion: () => Promise<void>;
  iniciarSesion: (correo: string, password: string) => Promise<ResultadoAuth>;
  registrarse: (nombre: string, usuario: string, correo: string, telefono: string, password: string, especialidad?: string) => Promise<ResultadoAuth>;
  cerrarSesion: () => Promise<void>;
  solicitarRestablecimiento: (correo: string) => Promise<ResultadoAuth>;
  cambiarPassword: (passwordActual: string, nuevaPassword: string) => Promise<ResultadoAuth>;
  verificarPasswordActual: (password: string) => Promise<boolean>;
  actualizarIntensidadHaptica: (intensidadHaptica: NonNullable<Usuario['intensidadHaptica']>) => Promise<boolean>;
  actualizarPerfil: (nombre: string, especialidad?: string, correo?: string, telefono?: string) => Promise<boolean>;
  actualizarPreferenciasNotificaciones: (preferencias: { activas: boolean; citasHoy: boolean; porConfirmar: boolean; cumpleanos: boolean }) => Promise<boolean>;
  actualizarPaleta: (paleta: string) => Promise<boolean>;
  actualizarApariencia: (apariencia: Apariencia) => Promise<boolean>;
  actualizarFotoPerfil: (fotoPerfil: FotoPerfilInput | null) => Promise<boolean>;
}

const BUCKET_FOTOS = 'profile-photos';
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;
const CLAVE_FOTO = 'agenda_cribe_foto_perfil_v1:';
const CLAVE_CUENTAS_LOCAL = 'agenda_cribe_cuentas_v2';
const PREFIJO_PREGUNTA_LOCAL = 'agenda_cribe_pregunta_seguridad_v1:';
const columnasPerfil = 'id,full_name,username,phone,specialty,accent_color,appearance,haptic_feedback,notifications_enabled,notify_today_appointments,notify_unconfirmed_appointments,notify_birthdays';
const coloresValidos = new Set(['rosa', 'azul', 'verde', 'turquesa', 'coral', 'ambar']);
const CAMPOS_PREGUNTA_LOCAL = ['preguntaSeguridad', 'respuestaSeguridad', 'respuestaSalt', 'respuestaHash'];

const decodificarBase64 = (base64: string): Uint8Array => {
  const limpio = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s/g, '');
  const binario = atob(limpio);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) {
    bytes[i] = binario.charCodeAt(i);
  }
  return bytes;
};

const normalizarMimeFoto = (mime?: string | null, uri?: string): string => {
  const limpio = mime?.trim().toLowerCase();
  if (limpio === 'image/png' || limpio === 'image/webp' || limpio === 'image/jpeg') return limpio;
  if (limpio === 'image/jpg') return 'image/jpeg';
  const ref = uri?.toLowerCase() ?? '';
  if (ref.startsWith('data:image/png') || ref.endsWith('.png')) return 'image/png';
  if (ref.startsWith('data:image/webp') || ref.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};

const leerBytesFoto = async (foto: FotoPerfilInput): Promise<{ bytes: Uint8Array; contentType: string }> => {
  const uri = typeof foto === 'string' ? foto : foto.uri;
  const base64 = typeof foto === 'string' ? undefined : foto.base64;
  const mime = typeof foto === 'string' ? undefined : foto.mimeType;

  if (base64) {
    return { bytes: decodificarBase64(base64), contentType: normalizarMimeFoto(mime, uri) };
  }
  const dataUriMatch = /^data:([^;,]+);base64,(.+)$/i.exec(uri);
  if (dataUriMatch) {
    return { bytes: decodificarBase64(dataUriMatch[2]), contentType: normalizarMimeFoto(mime ?? dataUriMatch[1], uri) };
  }
  const respuesta = await fetch(uri);
  if (!respuesta.ok) throw new Error('No se pudo leer la imagen seleccionada.');
  const buffer = await respuesta.arrayBuffer();
  return {
    bytes: new Uint8Array(buffer),
    contentType: normalizarMimeFoto(mime ?? respuesta.headers.get('content-type'), uri),
  };
};

const obtenerFotoPerfilRemota = async (userId: string): Promise<string | undefined> => {
  const { data: lista, error: errorLista } = await supabase.storage.from(BUCKET_FOTOS).list(userId, { limit: 10 });
  if (errorLista) {
    console.warn('No se pudo consultar la foto de perfil en Storage', errorLista);
    return undefined;
  }
  if (!lista?.some(item => item.name === 'avatar')) return undefined;
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrl(`${userId}/avatar`, 3600);
  if (error) {
    console.warn('No se pudo obtener la URL firmada de la foto de perfil', error);
    return undefined;
  }
  return data.signedUrl;
};

const eliminarDatosPreguntaLocal = async () => {
  const keys = await AsyncStorage.getAllKeys();
  const preguntasGuardadas = keys.filter(key => key.startsWith(PREFIJO_PREGUNTA_LOCAL));
  if (preguntasGuardadas.length > 0) await AsyncStorage.multiRemove(preguntasGuardadas);

  const cuentasGuardadas = await AsyncStorage.getItem(CLAVE_CUENTAS_LOCAL);
  if (!cuentasGuardadas) return;
  const cuentasParseadas: unknown = JSON.parse(cuentasGuardadas);
  if (!Array.isArray(cuentasParseadas) || cuentasParseadas.some(cuenta => !cuenta || typeof cuenta !== 'object' || Array.isArray(cuenta))) {
    throw new Error('No se pudieron limpiar los datos locales de seguridad porque el registro de cuentas no tiene un formato válido.');
  }
  const cuentas = cuentasParseadas as Record<string, unknown>[];
  let modificadas = false;
  for (const cuenta of cuentas) {
    for (const campo of CAMPOS_PREGUNTA_LOCAL) {
      if (campo in cuenta) {
        delete cuenta[campo];
        modificadas = true;
      }
    }
  }
  if (modificadas) await AsyncStorage.setItem(CLAVE_CUENTAS_LOCAL, JSON.stringify(cuentas));
};

export const validarPassword = (password: string) =>
  password.length >= 8 && /\p{N}/u.test(password) && /\p{Lu}/u.test(password) && /[^\p{L}\p{N}\s]/u.test(password);

const normalizar = (valor: string) => valor.trim().toLocaleLowerCase('es');

const aUsuario = (perfil: PerfilDB, email: string, fotoPerfil?: string): Usuario => ({
  id: perfil.id,
  nombre: perfil.full_name,
  usuario: perfil.username ?? '',
  correo: email,
  telefono: perfil.phone ?? '',
  especialidad: perfil.specialty,
  paleta: perfil.accent_color,
  apariencia: perfil.appearance,
  modoOscuro: perfil.appearance === 'beige' ? 'beige' : perfil.appearance === 'oscuro',
  fotoPerfil,
  intensidadHaptica: perfil.haptic_feedback ?? 'baja',
  notificacionesActivas: perfil.notifications_enabled,
  notificarCitasHoy: perfil.notify_today_appointments,
  notificarPorConfirmar: perfil.notify_unconfirmed_appointments,
  notificarCumpleanos: perfil.notify_birthdays,
});

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const esquemaSistema = useColorScheme();
  const [usuarioActual, setUsuarioActual] = useState<Usuario | null>(null);
  const [cargandoAuth, setCargandoAuth] = useState(true);
  const [errorAuth, setErrorAuth] = useState<string | null>(null);
  const [errorSesion, setErrorSesion] = useState<string | null>(null);
  const [proteccionCaptura, setProteccionCaptura] = useState(true);
  const hidrataciones = useRef(new Map<string, Promise<Usuario>>());

  const usuarioVisible = useMemo(() => {
    if (!usuarioActual) return null;
    const apariencia = usuarioActual.apariencia ?? 'sistema';
    const modoOscuro: boolean | 'beige' = apariencia === 'beige'
      ? 'beige'
      : apariencia === 'oscuro' || (apariencia === 'sistema' && esquemaSistema === 'dark');
    return { ...usuarioActual, apariencia, modoOscuro };
  }, [usuarioActual, esquemaSistema]);

  const hidratarSesion = useCallback(async (authUserId: string, email: string): Promise<Usuario> => {
    const existente = hidrataciones.current.get(authUserId);
    if (existente) return existente;
    const trabajo = (async () => {
      verificarConfiguracionSupabase();
      await importarDatosLocales(authUserId, email);
      const { data, error } = await supabase.from('profiles').select(columnasPerfil).eq('id', authUserId).single();
      if (error?.code === 'PGRST116') {
        const { error: errorCerrarSesion } = await supabase.auth.signOut({ scope: 'local' });
        if (errorCerrarSesion) console.warn('La sesión local obsoleta se eliminó, pero Supabase no confirmó el cierre remoto.', errorCerrarSesion);
        setUsuarioActual(null);
        throw new Error('La sesión guardada ya no corresponde a una cuenta activa. Inicia sesión o crea una cuenta nueva.');
      }
      if (error) throw new Error(`No se pudo cargar el perfil remoto: ${error.message}`);
      let fotoPerfil = await obtenerFotoPerfilRemota(authUserId);
      if (!fotoPerfil) {
        const fotoLocal = await AsyncStorage.getItem(`${CLAVE_FOTO}${authUserId}`);
        if (fotoLocal) {
          try {
            const { bytes, contentType } = await leerBytesFoto(fotoLocal);
            if (bytes.byteLength > 0 && bytes.byteLength <= LIMITE_FOTO_BYTES) {
              const { error: errorSubida } = await supabase.storage.from(BUCKET_FOTOS).upload(`${authUserId}/avatar`, bytes, { contentType, upsert: true });
              if (!errorSubida) {
                await AsyncStorage.removeItem(`${CLAVE_FOTO}${authUserId}`);
                fotoPerfil = await obtenerFotoPerfilRemota(authUserId);
              }
            }
          } catch {
            fotoPerfil = undefined;
          }
        }
      }
      const usuario = aUsuario(data as PerfilDB, email, fotoPerfil);
      const { data: authData, error: errorUsuario } = await supabase.auth.getUser();
      if (errorUsuario || authData.user?.id !== authUserId) throw new Error('No se pudo verificar la configuración de privacidad.');
      setProteccionCaptura(authData.user.user_metadata.proteccion_captura !== false);
      setUsuarioActual(usuario);
      setErrorSesion(null);
      setErrorAuth(null);
      return usuario;
    })();
    hidrataciones.current.set(authUserId, trabajo);
    try {
      return await trabajo;
    } finally {
      hidrataciones.current.delete(authUserId);
    }
  }, []);

  const reintentarSesion = useCallback(async () => {
      setCargandoAuth(true);
      let sesionGuardada = false;
      try {
        await eliminarDatosPreguntaLocal();
        verificarConfiguracionSupabase();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        sesionGuardada = Boolean(data.session);
        if (data.session?.user.email) {
          await hidratarSesion(data.session.user.id, data.session.user.email);
        } else {
          setUsuarioActual(null);
        }
        setErrorSesion(null);
        setErrorAuth(null);
      } catch (error) {
        const mensaje = error instanceof Error ? error.message : 'No se pudo restaurar la sesión.';
        setErrorAuth(mensaje);
        // Una sesión guardada sin perfil sincronizado no representa una agenda vacía.
        setErrorSesion(sesionGuardada ? mensaje : null);
        console.error('No se pudo restaurar la sesión de Supabase', error);
        setUsuarioActual(null);
      } finally {
        setCargandoAuth(false);
      }
  }, [hidratarSesion]);

  useEffect(() => {
    let activo = true;
    // Mantener la suscripción incluso si la restauración inicial falla por la red.
    const listener = supabase.auth.onAuthStateChange((evento, session) => {
          if (evento === 'INITIAL_SESSION') return;
          setTimeout(() => {
            if (!activo) return;
            if (evento === 'SIGNED_OUT' || !session) {
              setUsuarioActual(null);
              setErrorSesion(null);
              setErrorAuth(null);
              return;
            }
            if (session.user.email) {
              void hidratarSesion(session.user.id, session.user.email).catch(error => {
                setErrorAuth(error instanceof Error ? error.message : 'No se pudo cargar el perfil remoto.');
                setErrorSesion(error instanceof Error ? error.message : 'No se pudo cargar el perfil remoto.');
                console.error('No se pudo sincronizar el perfil autenticado', error);
              });
            }
          }, 0);
        });
    const inicio = setTimeout(() => { void reintentarSesion(); }, 0);
    return () => {
      activo = false;
      clearTimeout(inicio);
      listener.data.subscription.unsubscribe();
    };
  }, [hidratarSesion, reintentarSesion]);

  const iniciarSesion = useCallback(async (correo: string, password: string): Promise<ResultadoAuth> => {
    if (!correo.trim() || !password) return { exito: false, error: 'Ingresa tu correo electrónico y contraseña.' };
    try {
      setErrorAuth(null);
      verificarConfiguracionSupabase();
      const { data, error } = await supabase.auth.signInWithPassword({ email: normalizar(correo), password });
      if (error) {
        return {
          exito: false,
          error: error.code === 'email_not_confirmed'
            ? 'Confirma tu correo electrónico antes de iniciar sesión.'
            : 'No se pudo iniciar sesión. Revisa tu correo y contraseña.',
        };
      }
      if (!data.user?.email) return { exito: false, error: 'La cuenta autenticada no tiene un correo electrónico.' };
      await hidratarSesion(data.user.id, data.user.email);
      return { exito: true };
    } catch (error) {
      return { exito: false, error: error instanceof Error ? error.message : 'No se pudo conectar con Supabase.' };
    }
  }, [hidratarSesion]);

  const registrarse = useCallback(async (
    nombre: string,
    usuario: string,
    correo: string,
    telefono: string,
    password: string,
    especialidad?: string,
  ): Promise<ResultadoAuth> => {
    const email = normalizar(correo);
    const user = normalizar(usuario);
    const validacionUsuario = validarNombreUsuario(user);
    if (!validacionUsuario.valido) return { exito: false, error: validacionUsuario.error };
    if (!user || /^\p{N}+$/u.test(user)) return { exito: false, error: 'El nombre de usuario debe incluir letras y no puede ser solo números.' };
    if (contienePalabraInapropiada(user) || contienePalabraInapropiada(nombre)) return { exito: false, error: 'El nombre y el usuario no pueden incluir palabras ofensivas.' };
    const phone = telefono.replace(/\D/g, '');
    const validacionCorreo = validarCorreo(email);
    if (!validacionCorreo.valido) return { exito: false, error: validacionCorreo.error };
    if (!/^\d{10}$/.test(phone)) return { exito: false, error: 'El teléfono debe tener exactamente 10 dígitos.' };
    if (!validarPassword(password)) return { exito: false, error: 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.' };
    try {
      verificarConfiguracionSupabase();
      const noImportKey = `agenda_cribe_supabase_no_importar_correo_v1:${email}`;
      await AsyncStorage.setItem(noImportKey, 'true');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: nombre.trim(), username: user, phone, specialty: especialidad?.trim() || 'Terapeuta / Psicólogo', tutorial_pendiente: true },
        },
      });
      if (error) {
        await AsyncStorage.removeItem(noImportKey);
        const limiteCorreo = error.code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(error.message);
        const errorGuardadoPerfil = /database error saving new user/i.test(error.message);
        return {
          exito: false,
          error: limiteCorreo
            ? 'Supabase alcanzó temporalmente el límite de correos de registro. El borrado de cuentas no reinicia ese contador; espera a que se renueve o configura un SMTP personalizado. La confirmación por correo y la restricción de un solo usuario por email siguen activas.'
            : errorGuardadoPerfil
              ? 'No se pudo guardar el perfil. El teléfono o el usuario podrían estar asociados a otra cuenta; verifica esos datos y vuelve a intentarlo.'
            : error.message,
        };
      }
      if (data.session && data.user?.email) {
        await hidratarSesion(data.user.id, data.user.email);
        return { exito: true };
      }
      return { exito: true, requiereConfirmacion: true };
    } catch (error) {
      return { exito: false, error: error instanceof Error ? error.message : 'No se pudo crear la cuenta.' };
    }
  }, [hidratarSesion]);

  const cerrarSesion = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(`No se pudo cerrar la sesión: ${error.message}`);
    setUsuarioActual(null);
  }, []);

  const solicitarRestablecimiento = useCallback(async (correo: string): Promise<ResultadoAuth> => {
    const validacion = validarCorreo(correo);
    if (!validacion.valido) return { exito: false, error: validacion.error };
    try {
      verificarConfiguracionSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizar(correo));
      if (error) return { exito: false, error: error.message };
      return { exito: true };
    } catch (error) {
      return { exito: false, error: error instanceof Error ? error.message : 'No se pudo enviar el correo de recuperación.' };
    }
  }, []);

  const verificarPasswordActual = useCallback(async (password: string) => {
    if (!usuarioActual?.correo || !password) return false;
    const { error } = await supabase.auth.signInWithPassword({ email: usuarioActual.correo, password });
    return !error;
  }, [usuarioActual]);

  const cambiarPassword = useCallback(async (passwordActual: string, nuevaPassword: string): Promise<ResultadoAuth> => {
    if (!validarPassword(nuevaPassword)) return { exito: false, error: 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.' };
    if (!await verificarPasswordActual(passwordActual)) return { exito: false, error: 'La contraseña actual es incorrecta.' };
    const { error } = await supabase.auth.updateUser({ password: nuevaPassword });
    return error ? { exito: false, error: error.message } : { exito: true };
  }, [verificarPasswordActual]);

  const actualizarProteccionCaptura = useCallback(async (passwordActual: string, activa: boolean) => {
    if (!await verificarPasswordActual(passwordActual)) return false;
    const { error } = await supabase.auth.updateUser({ data: { proteccion_captura: activa } });
    if (error) return false;
    setProteccionCaptura(activa);
    return true;
  }, [verificarPasswordActual]);

  const actualizarPerfil = useCallback(async (nombre: string, especialidad?: string, correo?: string, telefono?: string) => {
    if (!usuarioActual || !nombre.trim()) return false;
    try {
      const phone = telefono === undefined ? usuarioActual.telefono : telefono.replace(/\D/g, '');
      if (phone && !/^\d{10}$/.test(phone)) return false;
      const emailChanged = Boolean(correo && normalizar(correo) !== normalizar(usuarioActual.correo));
      if (correo && emailChanged && !validarCorreo(correo).valido) return false;
      const cambios = {
        full_name: nombre.trim(),
        specialty: especialidad?.trim() || usuarioActual.especialidad || 'Terapeuta / Psicólogo',
        phone: phone || null,
      };
      const { data, error } = await supabase.from('profiles').update(cambios).eq('id', usuarioActual.id).select(columnasPerfil).single();
      if (error) {
        console.error('No se pudo actualizar el perfil', error);
        return false;
      }
      let correoActual = usuarioActual.correo;
      if (emailChanged && correo) {
        const { data: authData, error: authError } = await supabase.auth.updateUser({ email: normalizar(correo) });
        if (authError) {
          console.error('No se pudo actualizar el correo de Auth', authError);
          setUsuarioActual(aUsuario(data as PerfilDB, usuarioActual.correo, usuarioActual.fotoPerfil));
          return false;
        }
        correoActual = authData.user?.email === normalizar(correo) ? normalizar(correo) : usuarioActual.correo;
      }
      setUsuarioActual(aUsuario(data as PerfilDB, correoActual, usuarioActual.fotoPerfil));
      return true;
    } catch (error) {
      console.error('No se pudo guardar la información del perfil', error);
      return false;
    }
  }, [usuarioActual]);

  const actualizarCampoPerfil = useCallback(async (campo: string, valor: string | boolean) => {
    if (!usuarioActual) return false;
    const { data, error } = await supabase.from('profiles').update({ [campo]: valor }).eq('id', usuarioActual.id).select(columnasPerfil).single();
    if (error) {
      console.error(`No se pudo actualizar ${campo} en el perfil`, error);
      return false;
    }
    setUsuarioActual(aUsuario(data as PerfilDB, usuarioActual.correo, usuarioActual.fotoPerfil));
    return true;
  }, [usuarioActual]);

  const actualizarIntensidadHaptica = useCallback((valor: NonNullable<Usuario['intensidadHaptica']>) =>
    actualizarCampoPerfil('haptic_feedback', valor), [actualizarCampoPerfil]);

  const actualizarPreferenciasNotificaciones = useCallback(async (preferencias: { activas: boolean; citasHoy: boolean; porConfirmar: boolean; cumpleanos: boolean }) => {
    if (!usuarioActual) return false;
    const { data, error } = await supabase.from('profiles').update({
      notifications_enabled: preferencias.activas,
      notify_today_appointments: preferencias.citasHoy,
      notify_unconfirmed_appointments: preferencias.porConfirmar,
      notify_birthdays: preferencias.cumpleanos,
    }).eq('id', usuarioActual.id).select(columnasPerfil).single();
    if (error) {
      console.error('No se pudieron guardar las preferencias de notificaciones', error);
      return false;
    }
    setUsuarioActual(aUsuario(data as PerfilDB, usuarioActual.correo, usuarioActual.fotoPerfil));
    return true;
  }, [usuarioActual]);

  const actualizarPaleta = useCallback(async (paleta: string) => {
    if (!coloresValidos.has(paleta)) return false;
    return actualizarCampoPerfil('accent_color', paleta);
  }, [actualizarCampoPerfil]);

  const actualizarApariencia = useCallback(async (apariencia: Apariencia) =>
    actualizarCampoPerfil('appearance', apariencia), [actualizarCampoPerfil]);

  const actualizarFotoPerfil = useCallback(async (fotoPerfil: FotoPerfilInput | null) => {
    if (!usuarioActual) return false;
    const ruta = `${usuarioActual.id}/avatar`;
    const key = `${CLAVE_FOTO}${usuarioActual.id}`;
    try {
      if (!fotoPerfil) {
        const { error } = await supabase.storage.from(BUCKET_FOTOS).remove([ruta]);
        if (error) {
          console.error('No se pudo eliminar la foto de perfil en Supabase Storage', error);
          return false;
        }
        await AsyncStorage.removeItem(key);
        setUsuarioActual(actual => actual ? { ...actual, fotoPerfil: undefined } : actual);
        return true;
      }

      const { bytes, contentType } = await leerBytesFoto(fotoPerfil);
      if (bytes.byteLength === 0 || bytes.byteLength > LIMITE_FOTO_BYTES) {
        console.error('La imagen seleccionada está vacía o excede el límite de 5 MB.');
        return false;
      }

      const { error: errorSubida } = await supabase.storage.from(BUCKET_FOTOS).upload(ruta, bytes, { contentType, upsert: true });
      if (errorSubida) {
        console.error('No se pudo subir la foto de perfil a Supabase Storage', errorSubida);
        return false;
      }

      const { data: urlData, error: errorUrl } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrl(ruta, 3600);
      if (errorUrl || !urlData?.signedUrl) {
        console.error('No se pudo obtener la URL firmada de la foto de perfil', errorUrl);
        return false;
      }

      await AsyncStorage.removeItem(key);
      setUsuarioActual(actual => actual ? { ...actual, fotoPerfil: urlData.signedUrl } : actual);
      return true;
    } catch (error) {
      console.error('No se pudo sincronizar la foto de perfil en Supabase Storage', error);
      return false;
    }
  }, [usuarioActual]);

  const valor = useMemo(() => ({
    proteccionCaptura,
    actualizarProteccionCaptura,
    usuarioActual: usuarioVisible,
    estaAutenticado: Boolean(usuarioActual),
    cargandoAuth,
    errorAuth,
    errorSesion,
    reintentarSesion,
    iniciarSesion,
    registrarse,
    cerrarSesion,
    solicitarRestablecimiento,
    cambiarPassword,
    verificarPasswordActual,
    actualizarIntensidadHaptica,
    actualizarPerfil,
    actualizarPreferenciasNotificaciones,
    actualizarPaleta,
    actualizarApariencia,
    actualizarFotoPerfil,
  }), [
    proteccionCaptura, actualizarProteccionCaptura, usuarioVisible, usuarioActual, cargandoAuth, errorAuth, errorSesion, reintentarSesion, iniciarSesion, registrarse, cerrarSesion,
    solicitarRestablecimiento, cambiarPassword, verificarPasswordActual, actualizarIntensidadHaptica,
    actualizarPerfil, actualizarPreferenciasNotificaciones, actualizarPaleta, actualizarApariencia, actualizarFotoPerfil,
  ]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
};
