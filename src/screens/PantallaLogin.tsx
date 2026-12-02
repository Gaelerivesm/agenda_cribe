import TouchableHaptico from '../components/TouchableHaptico';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ScreenCapture from 'expo-screen-capture';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LogoPsicologia from '../components/LogoCribe';
import SelectorEspecialidad from '../components/SelectorEspecialidad';
import { useAuth, validarPassword } from '../context/AuthContext';
import { ESPECIALIDADES_TERAPIA } from '../utils/catalogos';
import { validarNombreUsuario } from '../utils/validaciones';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { formatearTelefono10, validarCorreo } from '../utils/utilidades';

type ModoPantalla = 'login' | 'registro' | 'recuperar_solicitar';

export default function PantallaLogin() {
  const insets = useSafeAreaInsets();
  const esquemaSistema = useColorScheme();
  const paleta = useMemo(() => obtenerPaleta('rosa', esquemaSistema === 'dark'), [esquemaSistema]);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const { iniciarSesion, registrarse, solicitarRestablecimiento, errorAuth } = useAuth();

  const [modo, setModo] = useState<ModoPantalla>('login');
  const [creandoCuenta, setCreandoCuenta] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<{ tipo: 'error' | 'info'; texto: string } | null>(null);
  const registroEnCurso = useRef(false);

  const cambiarModo = (nuevoModo: ModoPantalla) => {
    setMensajeEstado(null);
    setModo(nuevoModo);
  };

  const mostrarError = (titulo: string, texto: string) => {
    setMensajeEstado({ tipo: 'error', texto });
    Alert.alert(titulo, texto);
  };

  const avisoVisible = mensajeEstado ?? (errorAuth ? { tipo: 'error' as const, texto: errorAuth } : null);

  // Campos Login
  const [identificadorLogin, setIdentificadorLogin] = useState('');
  const [passwordLogin, setPasswordLogin] = useState('');
  const [mostrarPassLogin, setMostrarPassLogin] = useState(false);

  // Campos Registro
  const [nombreRegistro, setNombreRegistro] = useState('');
  const [usuarioRegistro, setUsuarioRegistro] = useState('');
  const [correoRegistro, setCorreoRegistro] = useState('');
  const [telefonoRegistro, setTelefonoRegistro] = useState('');
  const [especialidadRegistro, setEspecialidadRegistro] = useState<string>(ESPECIALIDADES_TERAPIA[0]);
  const [passwordRegistro, setPasswordRegistro] = useState('');
  const [mostrarPassRegistro, setMostrarPassRegistro] = useState(false);
  const [confirmarPassRegistro, setConfirmarPassRegistro] = useState('');
  const [mostrarConfirmarPassRegistro, setMostrarConfirmarPassRegistro] = useState(false);
  // Recuperación por correo de Supabase Auth
  const [identificadorRecuperar, setIdentificadorRecuperar] = useState('');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenCapture.preventScreenCaptureAsync('login').catch(error => {
      console.warn('No se pudo proteger la pantalla de inicio de sesión', error);
    });
    return () => {
      void ScreenCapture.allowScreenCaptureAsync('login').catch(error => {
        console.warn('No se pudo liberar la protección de la pantalla de inicio de sesión', error);
      });
    };
  }, []);

  const reglasPassword = [
    { texto: 'Al menos 8 caracteres', cumple: passwordRegistro.length >= 8 },
    { texto: 'Incluye un número', cumple: /\p{N}/u.test(passwordRegistro) },
    { texto: 'Incluye una mayúscula', cumple: /\p{Lu}/u.test(passwordRegistro) },
    { texto: 'Incluye un símbolo', cumple: /[^\p{L}\p{N}\s]/u.test(passwordRegistro) },
  ];

  useEffect(() => {
    if (errorAuth) Alert.alert('No se pudo cargar la cuenta', errorAuth);
  }, [errorAuth]);

  // Manejar Login
  const manejarEntrar = async () => {
    setMensajeEstado(null);
    if (!identificadorLogin.trim() || !passwordLogin) {
      mostrarError('Faltan datos', 'Ingresa tu correo electrónico y contraseña.');
      return;
    }

    const resultado = await iniciarSesion(identificadorLogin, passwordLogin);
    if (!resultado.exito) {
      mostrarError('Error de acceso', resultado.error || 'Credenciales inválidas');
    } else {
      router.replace('/(tabs)');
    }
  };

  // Manejar Registro
  const manejarCrearCuenta = async () => {
    if (registroEnCurso.current) return;
    setMensajeEstado(null);
    if (
      !nombreRegistro.trim() ||
      !usuarioRegistro.trim() ||
      !correoRegistro.trim() ||
      !telefonoRegistro.trim() ||
      !passwordRegistro.trim()
    ) {
      mostrarError('Faltan campos', 'Por favor completa los campos obligatorios del registro.');
      return;
    }

    const validacionUsuario = validarNombreUsuario(usuarioRegistro);
    if (!validacionUsuario.valido) {
      mostrarError('Usuario inválido', validacionUsuario.error ?? 'Revisa el nombre de usuario.');
      return;
    }

    const validacionCorreo = validarCorreo(correoRegistro);
    if (!validacionCorreo.valido) {
      mostrarError('Correo inválido', validacionCorreo.error ?? 'Revisa el correo electrónico.');
      return;
    }

    if (!/^\d{10}$/.test(telefonoRegistro.replace(/\D/g, ''))) {
      mostrarError('Teléfono inválido', 'Ingresa un número de teléfono de exactamente 10 dígitos.');
      return;
    }

    if (!validarPassword(passwordRegistro)) {
      mostrarError('Contraseña débil', 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.');
      return;
    }

    if (passwordRegistro !== confirmarPassRegistro) {
      mostrarError('No coincide', 'Las contraseñas ingresadas no son iguales.');
      return;
    }

    registroEnCurso.current = true;
    setCreandoCuenta(true);
    try {
      const res = await registrarse(
        nombreRegistro,
        usuarioRegistro,
        correoRegistro,
        telefonoRegistro,
        passwordRegistro,
        especialidadRegistro || 'Terapeuta / Psicólogo',
      );
      if (!res.exito) {
        mostrarError('No se pudo registrar', res.error || 'Error al crear la cuenta');
      } else {
        if (res.requiereConfirmacion) {
          const msg = `Enviamos un enlace de confirmación a ${correoRegistro}. Inicia sesión después de confirmar tu cuenta.`;
          setMensajeEstado({ tipo: 'info', texto: msg });
          Alert.alert('Confirma tu correo', msg);
          setModo('login');
          setIdentificadorLogin(correoRegistro);
          return;
        }
        router.replace('/(tabs)');
      }
    } finally {
      registroEnCurso.current = false;
      setCreandoCuenta(false);
    }
  };

  const manejarCambioTelefono = (valor: string) => {
    setTelefonoRegistro(formatearTelefono10(valor));
  };

  const manejarCambioUsuario = (valor: string) => {
    let digitos = 0;
    setUsuarioRegistro(valor.replace(/\p{N}/gu, digito => {
      digitos += 1;
      return digitos <= 3 ? digito : '';
    }));
  };

  const manejarRestablecimiento = async () => {
    setMensajeEstado(null);
    if (!identificadorRecuperar.trim()) {
      mostrarError('Dato requerido', 'Escribe el correo electrónico de tu cuenta.');
      return;
    }
    const res = await solicitarRestablecimiento(identificadorRecuperar);
    if (!res.exito) {
      mostrarError('No se pudo enviar el correo', res.error || 'Inténtalo de nuevo.');
      return;
    }
    const msg = 'Si existe una cuenta con ese correo, recibirás instrucciones para restablecer la contraseña.';
    setMensajeEstado({ tipo: 'info', texto: msg });
    Alert.alert('Revisa tu correo', msg);
    setModo('login');
    setIdentificadorLogin(identificadorRecuperar);
    setIdentificadorRecuperar('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: paleta.fondo }}
    >
      <ScrollView
        contentContainerStyle={[
          styles.contenedorScroll,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        {/* Cabecera con Logo */}
        <View style={styles.seccionLogo}>
          <LogoPsicologia tamano={80} color={paleta.primaria} />
          <Text style={styles.nombreApp}>CRIBE</Text>
          <Text style={styles.subtituloApp}>Agenda para Profesionales</Text>
        </View>

        {avisoVisible ? (
          <View
            accessibilityRole="alert"
            style={[styles.bannerAviso, avisoVisible.tipo === 'error' ? styles.bannerError : styles.bannerInfo]}
          >
            <Ionicons
              name={avisoVisible.tipo === 'error' ? 'alert-circle-outline' : 'information-circle-outline'}
              size={18}
              color={avisoVisible.tipo === 'error' ? '#b91c1c' : paleta.primaria}
            />
            <Text style={[styles.textoAviso, avisoVisible.tipo === 'error' ? styles.textoAvisoError : styles.textoAvisoInfo]}>
              {avisoVisible.texto}
            </Text>
          </View>
        ) : null}

        {/* ============================================================== */}
        {/* MODO 1: INICIAR SESIÓN */}
        {/* ============================================================== */}
        {modo === 'login' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Iniciar Sesión</Text>

            <Text style={styles.etiquetaCampo}>Correo electrónico</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="person-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="correo@ejemplo.com"
                placeholderTextColor={paleta.textoSecundario}
                value={identificadorLogin}
                onChangeText={setIdentificadorLogin}
                autoCapitalize="none"
              />
            </View>

            <Text style={styles.etiquetaCampo}>Contraseña</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="lock-closed-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={paleta.textoSecundario}
                value={passwordLogin}
                onChangeText={setPasswordLogin}
                secureTextEntry={!mostrarPassLogin}
              />
              <TouchableHaptico
                onPress={() => setMostrarPassLogin(!mostrarPassLogin)}
                style={styles.botonOjo}
              >
                <Ionicons
                  name={mostrarPassLogin ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="#6b7280"
                />
              </TouchableHaptico>
            </View>

            <TouchableHaptico
              onPress={() => cambiarModo('recuperar_solicitar')}
              style={styles.olvideBoton}
            >
              <Text style={styles.textoOlvide}>¿Olvidaste tu contraseña?</Text>
            </TouchableHaptico>
            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarEntrar}>
              <Text style={styles.textoBotonPrincipal}>Entrar a mi agenda</Text>
            </TouchableHaptico>

            <View style={styles.filaPie}>
              <Text style={styles.textoPie}>¿No tienes cuenta? </Text>
              <TouchableHaptico onPress={() => cambiarModo('registro')}>
                <Text style={styles.enlacePie}>Crear cuenta</Text>
              </TouchableHaptico>
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* MODO 2: REGISTRO */}
        {/* ============================================================== */}
        {modo === 'registro' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Crear Cuenta</Text>

            <Text style={styles.etiquetaCampo}>Nombre y Apellidos *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="person-circle-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="María Sánchez"
                placeholderTextColor={paleta.textoSecundario}
                value={nombreRegistro}
                onChangeText={setNombreRegistro}
                maxLength={60}
              />
            </View>

            <Text style={styles.etiquetaCampo}>Nombre de usuario *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="at-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="maria.psico"
                placeholderTextColor={paleta.textoSecundario}
                value={usuarioRegistro}
                onChangeText={manejarCambioUsuario}
                autoCapitalize="none"
                maxLength={30}
              />
            </View>

            <Text style={styles.etiquetaCampo}>Correo electrónico *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="mail-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="maria@gmail.com"
                placeholderTextColor={paleta.textoSecundario}
                value={correoRegistro}
                onChangeText={setCorreoRegistro}
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={80}
              />
            </View>

            <View style={styles.filaEtiqueta}>
              <Text style={styles.etiquetaCampo}>Teléfono (10 dígitos) *</Text>
              <Text style={styles.contadorDigitos}>
                {telefonoRegistro.replace(/\D/g, '').length}/10
              </Text>
            </View>
            <View style={styles.cajaInput}>
              <Ionicons name="call-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="614 555 0101"
                placeholderTextColor={paleta.textoSecundario}
                value={telefonoRegistro}
                onChangeText={manejarCambioTelefono}
                keyboardType="phone-pad"
                maxLength={12}
              />
            </View>

            <Text style={styles.etiquetaCampo}>Especialidad</Text>
            <SelectorEspecialidad value={especialidadRegistro} onChange={setEspecialidadRegistro} paleta={paleta} />

            <Text style={styles.etiquetaCampo}>Contraseña segura *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="lock-closed-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor={paleta.textoSecundario}
                value={passwordRegistro}
                onChangeText={setPasswordRegistro}
                secureTextEntry={!mostrarPassRegistro}
              />
              <TouchableHaptico
                onPress={() => setMostrarPassRegistro(mostrar => !mostrar)}
                style={styles.botonOjo}
                accessibilityRole="button"
                accessibilityLabel={mostrarPassRegistro ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <Ionicons
                  name={mostrarPassRegistro ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={paleta.textoSecundario}
                />
              </TouchableHaptico>
            </View>
            <View style={styles.listaRequisitos}>
              {reglasPassword.map(regla => (
                <View key={regla.texto} style={styles.filaRequisito}>
                  <Ionicons name={regla.cumple ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={regla.cumple ? '#15803D' : paleta.textoSecundario} />
                  <Text style={[styles.textoRequisito, regla.cumple && styles.requisitoCumplido]}>{regla.texto}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.etiquetaCampo}>Confirmar contraseña *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#6b7280" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Repite tu contraseña"
                placeholderTextColor={paleta.textoSecundario}
                value={confirmarPassRegistro}
                onChangeText={setConfirmarPassRegistro}
                secureTextEntry={!mostrarConfirmarPassRegistro}
              />
              <TouchableHaptico onPress={() => setMostrarConfirmarPassRegistro(mostrar => !mostrar)} style={styles.botonOjo} accessibilityRole="button" accessibilityLabel={mostrarConfirmarPassRegistro ? 'Ocultar contraseña de confirmación' : 'Mostrar contraseña de confirmación'}>
                <Ionicons name={mostrarConfirmarPassRegistro ? 'eye-off-outline' : 'eye-outline'} size={20} color={paleta.textoSecundario} />
              </TouchableHaptico>
            </View>

            <TouchableHaptico
              style={[styles.botonPrincipal, creandoCuenta && styles.botonDesactivado]}
              onPress={manejarCrearCuenta}
              disabled={creandoCuenta}
              accessibilityState={{ disabled: creandoCuenta, busy: creandoCuenta }}
            >
              <Text style={styles.textoBotonPrincipal}>{creandoCuenta ? 'Creando cuenta…' : 'Registrarme'}</Text>
            </TouchableHaptico>

            <View style={styles.filaPie}>
              <Text style={styles.textoPie}>¿Ya tienes cuenta? </Text>
              <TouchableHaptico onPress={() => cambiarModo('login')}>
                <Text style={styles.enlacePie}>Iniciar sesión</Text>
              </TouchableHaptico>
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* MODO 3: RECUPERAR CONTRASEÑA */}
        {/* ============================================================== */}
        {modo === 'recuperar_solicitar' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Recuperar Contraseña</Text>
            <Text style={styles.descripcionModo}>
              Te enviaremos un enlace de recuperación al correo asociado a tu cuenta.
            </Text>

            <Text style={styles.etiquetaCampo}>Correo electrónico</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="mail-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="correo@ejemplo.com"
                placeholderTextColor="#9ca3af"
                value={identificadorRecuperar}
                onChangeText={setIdentificadorRecuperar}
                autoCapitalize="none"
              />
            </View>

            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarRestablecimiento}>
              <Text style={styles.textoBotonPrincipal}>Enviar enlace de recuperación</Text>
            </TouchableHaptico>
            <TouchableHaptico style={styles.botonSecundarioTexto} onPress={() => cambiarModo('login')}>
              <Text style={styles.textoBotonSecundario}>Volver al inicio de sesión</Text>
            </TouchableHaptico>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedorScroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    backgroundColor: paleta.fondo,
    justifyContent: 'center',
  },
  seccionLogo: {
    alignItems: 'center',
    marginBottom: 24,
  },
  nombreApp: {
    fontSize: 28,
    fontWeight: '800',
    color: paleta.primaria,
    letterSpacing: 2,
    marginTop: 8,
  },
  subtituloApp: {
    fontSize: 14,
    color: paleta.textoSecundario,
    marginTop: 2,
  },
  tarjetaFormulario: {
    backgroundColor: paleta.tarjeta,
    borderRadius: 24,
    padding: 24,
    shadowColor: paleta.primaria,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    borderWidth: 1,
    borderColor: paleta.borde,
  },
  tituloForm: {
    fontSize: 20,
    fontWeight: '700',
    color: paleta.texto,
    marginBottom: 16,
    textAlign: 'center',
  },
  descripcionModo: {
    fontSize: 13,
    color: paleta.textoSecundario,
    lineHeight: 18,
    marginBottom: 16,
    textAlign: 'center',
  },
  etiquetaCampo: {
    fontSize: 13,
    fontWeight: '600',
    color: paleta.textoSecundario,
    marginTop: 10,
    marginBottom: 6,
  },
  filaEtiqueta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  contadorDigitos: {
    fontSize: 12,
    fontWeight: '600',
    color: paleta.textoSecundario,
    marginTop: 10,
    marginBottom: 6,
  },
  cajaInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: paleta.inputFondo,
    borderWidth: 1,
    borderColor: paleta.inputBorde,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  iconoInput: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: paleta.texto,
  },
  inputSuelto: { minHeight: 48, paddingHorizontal: 12, marginBottom: 14, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, color: paleta.texto },
  etiquetaPregunta: { color: paleta.texto, fontSize: 15, fontWeight: '700', padding: 12, marginVertical: 8, borderRadius: 12, backgroundColor: paleta.suave },
  botonOjo: {
    padding: 4,
  },
  pistaSeguridad: {
    fontSize: 11,
    color: paleta.textoSecundario,
    marginTop: 4,
    marginBottom: 2,
  },
  listaRequisitos: { marginTop: 8, marginBottom: 4, gap: 5 },
  filaRequisito: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  textoRequisito: { fontSize: 12, color: paleta.textoSecundario },
  requisitoCumplido: { color: '#15803D' },
  olvideBoton: {
    alignSelf: 'flex-start',
    marginTop: 4,
    marginBottom: 4,
  },
  textoOlvide: {
    fontSize: 13,
    color: paleta.primaria,
    fontWeight: '600',
  },
  botonPrincipal: {
    backgroundColor: paleta.primaria,
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    shadowColor: paleta.primaria,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  botonDesactivado: { opacity: 0.65 },
  textoBotonPrincipal: {
    color: colorTextoContraste(paleta.primaria),
    fontSize: 16,
    fontWeight: '700',
  },
  filaPie: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
    alignItems: 'center',
  },
  textoPie: {
    fontSize: 14,
    color: paleta.textoSecundario,
  },
  enlacePie: {
    fontSize: 14,
    color: paleta.primaria,
    fontWeight: '700',
  },
  botonSecundarioTexto: {
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 8,
  },
  textoBotonSecundario: {
    fontSize: 14,
    color: paleta.textoSecundario,
    fontWeight: '600',
  },
  bannerAviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  bannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  bannerInfo: {
    backgroundColor: paleta.suave,
    borderColor: paleta.borde,
  },
  textoAviso: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  textoAvisoError: {
    color: '#991B1B',
  },
  textoAvisoInfo: {
    color: paleta.texto,
  },
  bannerCodigo: {
    backgroundColor: paleta.suave,
    borderColor: paleta.borde,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  etiquetaCodigoDemo: {
    fontSize: 12,
    color: paleta.texto,
  },
  valorCodigoDemo: {
    fontSize: 24,
    fontWeight: '800',
    color: paleta.primaria,
    letterSpacing: 4,
    marginTop: 4,
  },
});
