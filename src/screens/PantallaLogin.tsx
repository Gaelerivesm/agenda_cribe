import TouchableHaptico from '../components/TouchableHaptico';
import React, { useMemo, useState } from 'react';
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
import { usePreventScreenCapture } from 'expo-screen-capture';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LogoCribe from '../components/LogoCribe';
import SelectorEspecialidad from '../components/SelectorEspecialidad';
import { useAuth, validarPassword } from '../context/AuthContext';
import { ESPECIALIDADES_TERAPIA } from '../utils/catalogos';
import { validarNombreUsuario } from '../utils/validaciones';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { formatearTelefono10, validarCorreo } from '../utils/utilidades';

type ModoPantalla = 'login' | 'registro' | 'recuperar_solicitar' | 'recuperar_verificar' | 'recuperar_correo';

export default function PantallaLogin() {
  usePreventScreenCapture();
  const insets = useSafeAreaInsets();
  const esquemaSistema = useColorScheme();
  const paleta = useMemo(() => obtenerPaleta('rosa', esquemaSistema === 'dark'), [esquemaSistema]);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const { iniciarSesion, registrarse, obtenerPreguntaSeguridad, encontrarCorreo, restablecerPassword } = useAuth();

  const [modo, setModo] = useState<ModoPantalla>('login');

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
  const [correoEncontrado, setCorreoEncontrado] = useState('');
  const [preguntaRegistro, setPreguntaRegistro] = useState('');
  const [respuestaRegistro, setRespuestaRegistro] = useState('');

  // Campos Recuperar Contraseña
  const [identificadorRecuperar, setIdentificadorRecuperar] = useState('');
  const [preguntaRecuperacion, setPreguntaRecuperacion] = useState('');
  const [respuestaRecuperacion, setRespuestaRecuperacion] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarNuevaPassword, setConfirmarNuevaPassword] = useState('');

  const reglasPassword = [
    { texto: 'Al menos 8 caracteres', cumple: passwordRegistro.length >= 8 },
    { texto: 'Incluye un número', cumple: /\p{N}/u.test(passwordRegistro) },
    { texto: 'Incluye una mayúscula', cumple: /\p{Lu}/u.test(passwordRegistro) },
    { texto: 'Incluye un símbolo', cumple: /[^\p{L}\p{N}\s]/u.test(passwordRegistro) },
  ];

  // Manejar Login
  const manejarEntrar = async () => {
    if (!identificadorLogin.trim() || !passwordLogin) {
      Alert.alert('Faltan datos', 'Por favor ingresa tu correo o usuario y tu contraseña.');
      return;
    }

    const resultado = await iniciarSesion(identificadorLogin, passwordLogin);
    if (!resultado.exito) {
      Alert.alert('Error de acceso', resultado.error || 'Credenciales inválidas');
    } else {
      router.replace('/(tabs)');
    }
  };

  // Manejar Registro
  const manejarCrearCuenta = async () => {
    if (
      !nombreRegistro.trim() ||
      !usuarioRegistro.trim() ||
      !correoRegistro.trim() ||
      !telefonoRegistro.trim() ||
      !passwordRegistro.trim()
    ) {
      Alert.alert('Faltan campos', 'Por favor completa los campos obligatorios del registro.');
      return;
    }

    const validacionUsuario = validarNombreUsuario(usuarioRegistro);
    if (!validacionUsuario.valido) {
      Alert.alert('Usuario inválido', validacionUsuario.error);
      return;
    }

    const validacionCorreo = validarCorreo(correoRegistro);
    if (!validacionCorreo.valido) {
      Alert.alert('Correo inválido', validacionCorreo.error);
      return;
    }

    if (!/^\d{10}$/.test(telefonoRegistro.replace(/\D/g, ''))) {
      Alert.alert('Teléfono inválido', 'Ingresa un número de teléfono de exactamente 10 dígitos.');
      return;
    }

    if (!validarPassword(passwordRegistro)) {
      Alert.alert('Contraseña débil', 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.');
      return;
    }

    if (passwordRegistro !== confirmarPassRegistro) {
      Alert.alert('No coincide', 'Las contraseñas ingresadas no son iguales.');
      return;
    }

    const res = await registrarse(
      nombreRegistro,
      usuarioRegistro,
      correoRegistro,
      telefonoRegistro,
      passwordRegistro,
      especialidadRegistro || 'Terapeuta / Psicólogo',
      preguntaRegistro,
      respuestaRegistro
    );
    if (!res.exito) {
      Alert.alert('No se pudo registrar', res.error || 'Error al crear la cuenta');
    } else {
      Alert.alert('¡Bienvenido(a)!', `Cuenta creada con éxito para ${nombreRegistro}.`);
      router.replace('/(tabs)');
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

  const manejarOlvidoCorreo = async () => {
    if (!identificadorRecuperar.trim()) {
      Alert.alert('Dato requerido', 'Escribe tu nombre de usuario o teléfono registrado.');
      return;
    }
    const resultado = await encontrarCorreo(identificadorRecuperar);
    if (!resultado.exito || !resultado.correo) {
      Alert.alert('No encontramos la cuenta', resultado.error || 'Revisa el usuario o teléfono.');
      return;
    }
    const [usuario, dominio] = resultado.correo.split('@');
    setCorreoEncontrado(`${usuario.slice(0, 2)}${'*'.repeat(Math.max(3, usuario.length - 2))}@${dominio}`);
  };

  // Obtener la pregunta de seguridad asociada a la cuenta.
  const manejarSolicitarCodigo = async () => {
    if (!identificadorRecuperar.trim()) {
      Alert.alert('Dato requerido', 'Escribe el correo o usuario de la cuenta que deseas recuperar.');
      return;
    }

    const res = await obtenerPreguntaSeguridad(identificadorRecuperar);
    if (!res.exito) {
      Alert.alert('Error', res.error || 'No se encontró la cuenta');
      return;
    }

    setPreguntaRecuperacion(res.preguntaSeguridad!);
    setRespuestaRecuperacion('');
    setModo('recuperar_verificar');
  };

  // Manejar Restablecer Clave (Paso 2 recuperación)
  const manejarRestablecerClave = async () => {
    if (!respuestaRecuperacion.trim()) {
      Alert.alert('Respuesta faltante', 'Escribe la respuesta de seguridad.');
      return;
    }

    if (!validarPassword(nuevaPassword)) {
      Alert.alert('Contraseña débil', 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.');
      return;
    }

    if (nuevaPassword !== confirmarNuevaPassword) {
      Alert.alert('No coincide', 'Las nuevas contraseñas no coinciden entre sí.');
      return;
    }

    const res = await restablecerPassword(identificadorRecuperar, respuestaRecuperacion, nuevaPassword);
    if (!res.exito) {
      Alert.alert('Error', res.error || 'No se pudo actualizar la contraseña');
      return;
    }

    Alert.alert('¡Éxito!', 'Tu contraseña ha sido actualizada. Ya puedes iniciar sesión con ella.');
    setModo('login');
    setIdentificadorLogin(identificadorRecuperar);
    setPasswordLogin('');
    setIdentificadorRecuperar('');
    setPreguntaRecuperacion('');
    setRespuestaRecuperacion('');
    setNuevaPassword('');
    setConfirmarNuevaPassword('');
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
          <LogoCribe tamano={80} color={paleta.primaria} />
          <Text style={styles.nombreApp}>CRIBE</Text>
          <Text style={styles.subtituloApp}>Agenda para Profesionales</Text>
        </View>

        {/* ============================================================== */}
        {/* MODO 1: INICIAR SESIÓN */}
        {/* ============================================================== */}
        {modo === 'login' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Iniciar Sesión</Text>

            <Text style={styles.etiquetaCampo}>Correo, usuario o teléfono</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="person-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="ej. psicologa.maria"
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
              onPress={() => setModo('recuperar_solicitar')}
              style={styles.olvideBoton}
            >
              <Text style={styles.textoOlvide}>¿Olvidaste tu contraseña?</Text>
            </TouchableHaptico>
            <TouchableHaptico onPress={() => { setIdentificadorRecuperar(''); setCorreoEncontrado(''); setModo('recuperar_correo'); }} style={styles.olvideBoton}>
              <Text style={styles.textoOlvide}>¿Olvidaste tu correo electrónico?</Text>
            </TouchableHaptico>

            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarEntrar}>
              <Text style={styles.textoBotonPrincipal}>Entrar a mi agenda</Text>
            </TouchableHaptico>

            <View style={styles.filaPie}>
              <Text style={styles.textoPie}>¿No tienes cuenta? </Text>
              <TouchableHaptico onPress={() => setModo('registro')}>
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
                placeholder="Dra. María Sánchez"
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

            <Text style={styles.etiquetaCampo}>Pregunta de seguridad (opcional)</Text>
            <Text style={styles.descripcionModo}>Completa ambos campos para habilitar la recuperación de contraseña; puedes dejarlos vacíos.</Text>
            <TextInput style={styles.inputSuelto} value={preguntaRegistro} onChangeText={setPreguntaRegistro} placeholder="Ej. ¿Cuál era el nombre de mi primera escuela?" placeholderTextColor={paleta.textoSecundario} maxLength={100} />
            <Text style={styles.etiquetaCampo}>Respuesta de seguridad (opcional)</Text>
            <TextInput style={styles.inputSuelto} value={respuestaRegistro} onChangeText={setRespuestaRegistro} placeholder="Escribe una respuesta que recuerdes" placeholderTextColor={paleta.textoSecundario} maxLength={80} autoCapitalize="none" />

            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarCrearCuenta}>
              <Text style={styles.textoBotonPrincipal}>Registrarme</Text>
            </TouchableHaptico>

            <View style={styles.filaPie}>
              <Text style={styles.textoPie}>¿Ya tienes cuenta? </Text>
              <TouchableHaptico onPress={() => setModo('login')}>
                <Text style={styles.enlacePie}>Iniciar sesión</Text>
              </TouchableHaptico>
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* MODO 3: RECUPERAR CONTRASEÑA (Paso 1: Solicitar Código) */}
        {/* ============================================================== */}
        {modo === 'recuperar_solicitar' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Recuperar Contraseña</Text>
            <Text style={styles.descripcionModo}>
              Ingresa el correo, usuario o teléfono vinculado a tu cuenta para continuar con la pregunta de seguridad.
            </Text>

            <Text style={styles.etiquetaCampo}>Correo, usuario o teléfono</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="search-outline" size={20} color="#6b7280" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="ej. usuario@correo.com"
                placeholderTextColor="#9ca3af"
                value={identificadorRecuperar}
                onChangeText={setIdentificadorRecuperar}
                autoCapitalize="none"
              />
            </View>

            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarSolicitarCodigo}>
              <Text style={styles.textoBotonPrincipal}>Ver pregunta</Text>
            </TouchableHaptico>

            <TouchableHaptico
              style={styles.botonSecundarioTexto}
              onPress={() => setModo('login')}
            >
              <Text style={styles.textoBotonSecundario}>Volver al inicio de sesión</Text>
            </TouchableHaptico>
          </View>
        )}

        {modo === 'recuperar_correo' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Recuperar correo</Text>
            <Text style={styles.descripcionModo}>Ingresa tu usuario o teléfono registrado. Por privacidad mostraremos el correo parcialmente oculto.</Text>
            <Text style={styles.etiquetaCampo}>Usuario o teléfono *</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="person-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput style={styles.input} value={identificadorRecuperar} onChangeText={setIdentificadorRecuperar} placeholder="Usuario o teléfono" placeholderTextColor={paleta.textoSecundario} autoCapitalize="none" />
            </View>
            {correoEncontrado ? <Text style={styles.descripcionModo}>El correo de tu cuenta es: <Text style={{ color: paleta.texto, fontWeight: '700' }}>{correoEncontrado}</Text></Text> : null}
            <TouchableHaptico style={styles.botonPrincipal} onPress={() => { void manejarOlvidoCorreo(); }}><Text style={styles.textoBotonPrincipal}>Buscar mi correo</Text></TouchableHaptico>
            <TouchableHaptico style={styles.botonSecundarioTexto} onPress={() => setModo('login')}><Text style={styles.textoBotonSecundario}>Volver al inicio de sesión</Text></TouchableHaptico>
          </View>
        )}

        {/* ============================================================== */}
        {/* MODO 4: RECUPERAR CONTRASEÑA (Paso 2: Verificar y Cambiar) */}
        {/* ============================================================== */}
        {modo === 'recuperar_verificar' && (
          <View style={styles.tarjetaFormulario}>
            <Text style={styles.tituloForm}>Nueva Contraseña</Text>
            <Text style={styles.descripcionModo}>
              Responde la pregunta que configuraste al crear la cuenta.
            </Text>

            <Text style={styles.etiquetaPregunta}>{preguntaRecuperacion}</Text>
            <Text style={styles.etiquetaCampo}>Respuesta de seguridad</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="key-outline" size={20} color={paleta.textoSecundario} style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Tu respuesta"
                placeholderTextColor={paleta.textoSecundario}
                value={respuestaRecuperacion}
                onChangeText={setRespuestaRecuperacion}
                autoCapitalize="none"
              />
            </View>

            <Text style={styles.etiquetaCampo}>Nueva Contraseña</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="lock-closed-outline" size={20} color="#6b7280" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor="#9ca3af"
                value={nuevaPassword}
                onChangeText={setNuevaPassword}
                secureTextEntry
              />
            </View>
            <Text style={styles.pistaSeguridad}>
              Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.
            </Text>

            <Text style={styles.etiquetaCampo}>Confirmar Nueva Contraseña</Text>
            <View style={styles.cajaInput}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#6b7280" style={styles.iconoInput} />
              <TextInput
                style={styles.input}
                placeholder="Repite la nueva contraseña"
                placeholderTextColor="#9ca3af"
                value={confirmarNuevaPassword}
                onChangeText={setConfirmarNuevaPassword}
                secureTextEntry
              />
            </View>

            <TouchableHaptico style={styles.botonPrincipal} onPress={manejarRestablecerClave}>
              <Text style={styles.textoBotonPrincipal}>Actualizar Contraseña</Text>
            </TouchableHaptico>

            <TouchableHaptico
              style={styles.botonSecundarioTexto}
              onPress={() => setModo('recuperar_solicitar')}
            >
              <Text style={styles.textoBotonSecundario}>Atrás</Text>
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
