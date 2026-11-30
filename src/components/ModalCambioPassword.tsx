import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ScreenCapture from 'expo-screen-capture';
import { useAuth, validarPassword } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';

interface Props { visible: boolean; onCerrar: () => void }

export default function ModalCambioPassword({ visible, onCerrar }: Props) {
  const { cambiarPassword, usuarioActual, verificarPasswordActual, actualizarPreguntaSeguridad } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [preguntaSeguridadVisible, setPreguntaSeguridadVisible] = useState(false);
  const [preguntaSeguridad, setPreguntaSeguridad] = useState('');
  const [respuestaSeguridad, setRespuestaSeguridad] = useState('');

  useEffect(() => {
    if (!visible) return;
    void ScreenCapture.preventScreenCaptureAsync('cambio-password');
    if (Platform.OS === 'ios') void ScreenCapture.enableAppSwitcherProtectionAsync(0.8);
    return () => {
      void ScreenCapture.allowScreenCaptureAsync('cambio-password');
      if (Platform.OS === 'ios') void ScreenCapture.disableAppSwitcherProtectionAsync();
    };
  }, [visible]);

  const cerrar = () => {
    setActual(''); setNueva(''); setConfirmacion(''); setPreguntaSeguridadVisible(false); setPreguntaSeguridad(''); setRespuestaSeguridad(''); onCerrar();
  };

  const verPregunta = async () => {
    if (!await verificarPasswordActual(actual)) { Alert.alert('Contraseña incorrecta', 'Escribe tu contraseña actual para consultar la pregunta de seguridad.'); return; }
    setPreguntaSeguridad(usuarioActual?.preguntaSeguridad ?? '');
    setPreguntaSeguridadVisible(true);
  };

  const guardarPregunta = async () => {
    const resultado = await actualizarPreguntaSeguridad(actual, preguntaSeguridad, respuestaSeguridad);
    if (!resultado.exito) { Alert.alert('No se guardó', resultado.error ?? 'Revisa los datos e inténtalo de nuevo.'); return; }
    setRespuestaSeguridad('');
    Alert.alert('Pregunta actualizada', 'La pregunta y la respuesta de seguridad quedaron guardadas.');
  };

  const guardar = async () => {
    if (!validarPassword(nueva)) {
      Alert.alert('Contraseña débil', 'Usa al menos 8 caracteres, un número, una mayúscula y un símbolo.');
      return;
    }
    if (nueva !== confirmacion) {
      Alert.alert('No coincide', 'La nueva contraseña y su confirmación deben ser iguales.');
      return;
    }
    const resultado = await cambiarPassword(actual, nueva);
    if (!resultado.exito) {
      Alert.alert('No se pudo cambiar', resultado.error ?? 'Verifica los datos e inténtalo de nuevo.');
      return;
    }
    cerrar();
    Alert.alert('Contraseña actualizada', 'Tu contraseña se cambió correctamente.');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} />
        <Pressable style={styles.tarjeta} onPress={evento => evento.stopPropagation()}>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
              <View style={styles.header}>
                <Text style={styles.titulo}>Cambiar contraseña</Text>
                <TouchableOpacity onPress={cerrar} accessibilityLabel="Cerrar ventana"><Ionicons name="close" size={22} color={paleta.textoSecundario} /></TouchableOpacity>
              </View>
              <Text style={styles.label}>Contraseña actual</Text>
              <TextInput style={styles.input} value={actual} onChangeText={setActual} secureTextEntry placeholder="Escribe tu contraseña actual" placeholderTextColor={paleta.textoSecundario} />
              <Text style={styles.label}>Nueva contraseña</Text>
              <TextInput style={styles.input} value={nueva} onChangeText={setNueva} secureTextEntry placeholder="Nueva contraseña" placeholderTextColor={paleta.textoSecundario} />
              <Text style={styles.requisito}>Mínimo 8 caracteres, un número, una mayúscula y un símbolo.</Text>
              <Text style={styles.label}>Confirmar nueva contraseña</Text>
              <TextInput style={styles.input} value={confirmacion} onChangeText={setConfirmacion} secureTextEntry placeholder="Repite la nueva contraseña" placeholderTextColor={paleta.textoSecundario} />
              <TouchableOpacity style={styles.boton} onPress={guardar}><Text style={styles.textoBoton}>Actualizar contraseña</Text></TouchableOpacity>
              <View style={styles.separadorSeguridad} />
              <Text style={styles.subtituloSeguridad}>Pregunta de seguridad</Text>
              <Text style={styles.requisito}>Necesitas confirmar tu contraseña actual para verla o cambiarla.</Text>
              {!preguntaSeguridadVisible ? (
                <TouchableOpacity style={styles.botonSecundario} onPress={() => { void verPregunta(); }}><Text style={styles.textoBotonSecundario}>Ver o editar pregunta</Text></TouchableOpacity>
              ) : (
                <>
                  <Text style={styles.label}>Pregunta</Text>
                  <TextInput style={styles.input} value={preguntaSeguridad} onChangeText={setPreguntaSeguridad} placeholder="Escribe una pregunta personal" placeholderTextColor={paleta.textoSecundario} maxLength={100} />
                  <Text style={styles.label}>Nueva respuesta</Text>
                  <TextInput style={styles.input} value={respuestaSeguridad} onChangeText={setRespuestaSeguridad} placeholder="Escribe una respuesta fácil de recordar" placeholderTextColor={paleta.textoSecundario} autoCapitalize="none" maxLength={80} />
                  <TouchableOpacity style={styles.boton} onPress={() => { void guardarPregunta(); }}><Text style={styles.textoBoton}>Guardar pregunta</Text></TouchableOpacity>
                </>
              )}
          </ScrollView>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', padding: 22 },
  tarjeta: { maxHeight: '90%', backgroundColor: paleta.tarjeta, borderRadius: 24, padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  titulo: { color: paleta.texto, fontSize: 18, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: paleta.textoSecundario, marginBottom: 6 },
  input: { minHeight: 46, paddingHorizontal: 12, marginBottom: 10, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, color: paleta.texto },
  requisito: { fontSize: 12, color: paleta.textoSecundario, marginBottom: 10 },
  boton: { alignItems: 'center', backgroundColor: paleta.primaria, padding: 14, borderRadius: 14, marginTop: 10 },
  textoBoton: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
  separadorSeguridad: { height: 1, backgroundColor: paleta.inputBorde, marginTop: 20, marginBottom: 14 },
  subtituloSeguridad: { color: paleta.texto, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  botonSecundario: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, marginTop: 10 },
  textoBotonSecundario: { color: paleta.primaria, fontWeight: '700' },
});
