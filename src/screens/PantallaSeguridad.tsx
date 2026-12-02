import TouchableHaptico from '../components/TouchableHaptico';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, AppState, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ScreenCapture from 'expo-screen-capture';
import { useAuth, validarPassword } from '../context/AuthContext';
import { obtenerPaleta, colorTextoContraste } from '../theme/tema';

export default function PantallaSeguridad() {
  const insets = useSafeAreaInsets();
  const { usuarioActual, cambiarPassword, verificarPasswordActual, proteccionCaptura, actualizarProteccionCaptura } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const [password, setPassword] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [desbloqueado, setDesbloqueado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [mostrarPasswordActual, setMostrarPasswordActual] = useState(false);
  const [mostrarNuevaPassword, setMostrarNuevaPassword] = useState(false);
  const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
  const reglasPassword = [
    { texto: 'Al menos 8 caracteres', cumple: nuevaPassword.length >= 8 },
    { texto: 'Incluye un número', cumple: /\p{N}/u.test(nuevaPassword) },
    { texto: 'Incluye una mayúscula', cumple: /\p{Lu}/u.test(nuevaPassword) },
    { texto: 'Incluye un símbolo', cumple: /[^\p{L}\p{N}\s]/u.test(nuevaPassword) },
  ];

  React.useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenCapture.preventScreenCaptureAsync('seguridad');
    return () => { void ScreenCapture.allowScreenCaptureAsync('seguridad'); };
  }, []);

  React.useEffect(() => {
    const suscripcion = AppState.addEventListener('change', estado => {
      if (estado !== 'active') {
        setDesbloqueado(false);
        setPassword('');
        setNuevaPassword('');
        setConfirmacion('');
      }
    });
    return () => suscripcion.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(() => {
      setDesbloqueado(false);
      setPassword('');
      setNuevaPassword('');
      setConfirmacion('');
      setAviso('');
    }, 0);
    return () => clearTimeout(timer);
  }, []));

  const autenticar = async () => {
    if (ocupado) return;
    setOcupado(true);
    setAviso('');
    try {
      if (!await verificarPasswordActual(password)) {
        setAviso('Contraseña incorrecta. Escribe tu contraseña actual para continuar.');
        Alert.alert('Contraseña incorrecta', 'Escribe tu contraseña actual para continuar.');
        return;
      }
      setDesbloqueado(true);
    } catch (error) {
      setAviso('No se pudo verificar la contraseña. Comprueba tu conexión.');
      Alert.alert('No se pudo verificar', error instanceof Error ? error.message : 'Comprueba tu conexión e inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  };

  const cambiarProteccion = async (activa: boolean) => {
    if (!desbloqueado || ocupado || Platform.OS === 'web') return;
    setOcupado(true);
    try {
      const guardado = await actualizarProteccionCaptura(password, activa);
      setAviso(guardado ? 'Preferencia de privacidad guardada.' : 'No se pudo guardar. Verifica tu contraseña y conexión.');
    } catch {
      setAviso('No se pudo guardar. Comprueba tu conexión e inténtalo de nuevo.');
    } finally {
      setOcupado(false);
      setDesbloqueado(false);
      setPassword('');
    }
  };

  const guardarPassword = async () => {
    if (!validarPassword(nuevaPassword)) {
      Alert.alert('Contraseña débil', 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.');
      return;
    }
    if (nuevaPassword !== confirmacion) {
      Alert.alert('No coincide', 'La nueva contraseña y su confirmación deben ser iguales.');
      return;
    }
    const resultado = await cambiarPassword(password, nuevaPassword);
    if (!resultado.exito) {
      Alert.alert('No se pudo cambiar', resultado.error ?? 'Verifica los datos e inténtalo de nuevo.');
      return;
    }
    setPassword(''); setNuevaPassword(''); setConfirmacion('');
    Alert.alert('Contraseña actualizada', 'Tu contraseña se cambió correctamente.');
  };

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 10 }]}>
      <View style={styles.encabezado}>
        <TouchableHaptico style={styles.botonIcono} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/perfil')}><Ionicons name="chevron-back" size={24} color={paleta.texto} /></TouchableHaptico>
        <Text style={styles.titulo}>Seguridad y privacidad</Text>
        <View style={styles.botonIcono} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {aviso ? <Text accessibilityRole="alert" style={styles.descripcion}>{aviso}</Text> : null}
          {!desbloqueado ? (
            <View style={styles.tarjeta}>
              <Ionicons name="shield-checkmark-outline" size={40} color={paleta.primaria} />
              <Text style={styles.subtitulo}>Protege tu cuenta</Text>
              <Text style={styles.descripcion}>Confirma tu contraseña actual para administrar la seguridad de tu cuenta.</Text>
              <Text style={styles.label}>Contraseña actual</Text>
              <View style={styles.cajaPassword}>
                <TextInput style={styles.inputPassword} value={password} onChangeText={setPassword} secureTextEntry={!mostrarPasswordActual} placeholder="Escribe tu contraseña" placeholderTextColor={paleta.textoSecundario} />
                <TouchableHaptico onPress={() => setMostrarPasswordActual(mostrar => !mostrar)} accessibilityRole="button" accessibilityLabel={mostrarPasswordActual ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  <Ionicons name={mostrarPasswordActual ? 'eye-off-outline' : 'eye-outline'} size={20} color={paleta.textoSecundario} />
                </TouchableHaptico>
              </View>
              <TouchableHaptico style={styles.botonPrimario} disabled={ocupado} onPress={() => { void autenticar(); }}>
                <Text style={styles.textoPrimario}>{ocupado ? 'Verificando…' : 'Continuar'}</Text>
              </TouchableHaptico>
            </View>
          ) : (
            <>
              <View style={styles.tarjeta}>
                <Text style={styles.subtitulo}>Privacidad de pantalla</Text>
                <Text style={styles.descripcion}>Protege las fichas y notas de pacientes frente a capturas y grabaciones en dispositivos compatibles. Las pantallas de contraseña mantienen su protección.</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={[styles.label, { flex: 1 }]}>Bloquear capturas y grabaciones</Text>
                  <Switch accessibilityLabel="Bloquear capturas y grabaciones" value={proteccionCaptura} disabled={ocupado || Platform.OS === 'web'} onValueChange={activa => { void cambiarProteccion(activa); }} />
                </View>
                {Platform.OS === 'web' ? <Text style={styles.descripcion}>Esta protección está disponible en la app móvil, no en el navegador.</Text> : null}
              </View>
              <View style={styles.tarjeta}>
                <Text style={styles.subtitulo}>Cambiar contraseña</Text>
                <Text style={styles.label}>Nueva contraseña</Text>
                <View style={styles.cajaPassword}>
                  <TextInput style={styles.inputPassword} value={nuevaPassword} onChangeText={setNuevaPassword} secureTextEntry={!mostrarNuevaPassword} placeholder="Nueva contraseña" placeholderTextColor={paleta.textoSecundario} />
                  <TouchableHaptico onPress={() => setMostrarNuevaPassword(mostrar => !mostrar)} accessibilityRole="button" accessibilityLabel={mostrarNuevaPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                    <Ionicons name={mostrarNuevaPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={paleta.textoSecundario} />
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
                <Text style={styles.label}>Confirmar contraseña</Text>
                <View style={styles.cajaPassword}>
                  <TextInput style={styles.inputPassword} value={confirmacion} onChangeText={setConfirmacion} secureTextEntry={!mostrarConfirmacion} placeholder="Repite la nueva contraseña" placeholderTextColor={paleta.textoSecundario} />
                  <TouchableHaptico onPress={() => setMostrarConfirmacion(mostrar => !mostrar)} accessibilityRole="button" accessibilityLabel={mostrarConfirmacion ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}>
                    <Ionicons name={mostrarConfirmacion ? 'eye-off-outline' : 'eye-outline'} size={20} color={paleta.textoSecundario} />
                  </TouchableHaptico>
                </View>
                <TouchableHaptico style={styles.botonPrimario} onPress={() => { void guardarPassword(); }}><Text style={styles.textoPrimario}>Actualizar contraseña</Text></TouchableHaptico>
              </View>

              <View style={styles.tarjeta}>
                <Text style={styles.subtitulo}>Recuperación de contraseña</Text>
                <Text style={styles.descripcion}>La recuperación se realiza con el enlace que Supabase Auth envía al correo de tu cuenta. Si no recuerdas tu contraseña, solicita el enlace desde «¿Olvidaste tu contraseña?» en la pantalla de inicio de sesión.</Text>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: paleta.fondo },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 16 },
  botonIcono: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 18, fontWeight: '700', color: paleta.texto },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 24 },
  tarjeta: { width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: paleta.tarjeta, borderRadius: 20, borderWidth: 1, borderColor: paleta.borde, padding: 18, marginBottom: 16 },
  subtitulo: { fontSize: 17, fontWeight: '700', color: paleta.texto, marginVertical: 8 },
  descripcion: { color: paleta.textoSecundario, lineHeight: 20, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: paleta.textoSecundario, marginBottom: 6, marginTop: 8 },
  cajaPassword: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14 },
  inputPassword: { flex: 1, minHeight: 44, color: paleta.texto },
  listaRequisitos: { marginTop: 8, gap: 4 },
  filaRequisito: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  textoRequisito: { color: paleta.textoSecundario, fontSize: 12 },
  requisitoCumplido: { color: '#15803D', fontWeight: '600' },
  botonPrimario: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.primaria, borderRadius: 14, marginTop: 14 },
  textoPrimario: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
});
