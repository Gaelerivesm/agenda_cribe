import TouchableHaptico from './TouchableHaptico';
import { useBloquearSwipe } from '../context/BloqueoSwipeContext';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Modal, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Alert, BackHandler,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Paciente, DatosPaciente } from '../context/PacientesContext';
import { contienePalabraInapropiada, fechaLarga, validarCorreo } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { OPCIONES_PRONOMBRES } from '../utils/catalogos';
import SelectorCalendario from './SelectorCalendario';

interface Props {
  visible: boolean;
  paciente?: Paciente | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosPaciente) => void;
}

interface ContenidoProps {
  paciente?: Paciente | null;
  onCerrar: () => void;
  onGuardar: (datos: DatosPaciente) => void;
  paleta: ReturnType<typeof obtenerPaleta>;
  styles: ReturnType<typeof crearStyles>;
  registrarIntentarCerrar: (fn: () => void) => void;
}

function FormularioContenido({
  paciente,
  onCerrar,
  onGuardar,
  paleta,
  styles,
  registrarIntentarCerrar,
}: ContenidoProps) {
  const [nombre, setNombre] = useState(paciente?.nombre ?? '');
  const [pronombres, setPronombres] = useState(paciente?.pronombres ?? '');
  const [fechaNacimiento, setFechaNacimiento] = useState(paciente?.fechaNacimiento ?? '');
  const [telefono, setTelefono] = useState((paciente?.telefono ?? '').replace(/\D/g, '').slice(0, 10));
  const [correo, setCorreo] = useState(paciente?.correo ?? '');
  const [mostrarSelector, setMostrarSelector] = useState(false);

  const hayCambios = nombre !== (paciente?.nombre ?? '')
    || pronombres !== (paciente?.pronombres ?? '')
    || fechaNacimiento !== (paciente?.fechaNacimiento ?? '')
    || telefono !== (paciente?.telefono ?? '').replace(/\D/g, '').slice(0, 10)
    || correo !== (paciente?.correo ?? '');

  const guardar = useCallback(() => {
    if (!nombre.trim()) {
      Alert.alert('Falta información', 'Escribe el nombre del paciente.');
      return;
    }
    if (contienePalabraInapropiada(nombre)) {
      Alert.alert('Nombre no permitido', 'El nombre del paciente no puede incluir palabras ofensivas.');
      return;
    }
    const telefonoDigitos = telefono.replace(/\D/g, '');
    if (telefono.trim() && !/^\d{10}$/.test(telefonoDigitos)) {
      Alert.alert('Teléfono inválido', 'Ingresa un número de teléfono de 10 dígitos.');
      return;
    }
    if (correo.trim()) {
      const validacionCorreo = validarCorreo(correo);
      if (!validacionCorreo.valido) {
        Alert.alert('Correo inválido', validacionCorreo.error);
        return;
      }
    }
    onGuardar({
      nombre: nombre.trim(),
      pronombres: pronombres.trim(),
      fechaNacimiento,
      telefono: telefonoDigitos,
      correo: correo.trim().toLowerCase(),
    });
  }, [correo, fechaNacimiento, nombre, onGuardar, pronombres, telefono]);

  const intentarCerrar = useCallback(() => {
    if (mostrarSelector) { setMostrarSelector(false); return; }
    if (!hayCambios) {
      onCerrar();
      return;
    }

    Alert.alert(
      'Cambios pendientes',
      '¿Deseas guardar los cambios pendientes antes de salir?',
      [
        {
          text: 'Seguir editando',
          style: 'cancel',
        },
        {
          text: 'No',
          style: 'destructive',
          onPress: onCerrar,
        },
        {
          text: 'Sí',
          onPress: guardar,
        },
      ]
    );
  }, [guardar, hayCambios, onCerrar, mostrarSelector]);

  useEffect(() => {
    registrarIntentarCerrar(intentarCerrar);
  }, [intentarCerrar, registrarIntentarCerrar]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      intentarCerrar();
      return true;
    });
    return () => sub.remove();
  }, [intentarCerrar]);

  return (
    <View style={styles.contenedor}>
      <ScrollView
        contentContainerStyle={styles.scrollContenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
          <View style={styles.header}>
            <Text style={styles.titulo}>{paciente ? 'Editar paciente' : 'Nuevo paciente'}</Text>
            <TouchableHaptico onPress={intentarCerrar} accessibilityLabel="Cerrar ventana">
              <Ionicons name="close" size={24} color={paleta.textoSecundario} />
            </TouchableHaptico>
          </View>
          <Text style={styles.label}>Nombre completo *</Text>
          <TextInput style={styles.input} value={nombre} onChangeText={setNombre} placeholder="Nombre del paciente" placeholderTextColor={paleta.textoSecundario} />

          <Text style={styles.label}>Pronombres (opcional)</Text>
          <View style={styles.filaPronombres}>
            {OPCIONES_PRONOMBRES.map(opcion => {
              const activo = pronombres.trim().toLowerCase() === opcion.valor.toLowerCase();
              return (
                <TouchableHaptico
                  key={opcion.label}
                  style={[styles.botonPronombre, activo && styles.botonPronombreActivo]}
                  onPress={() => setPronombres(activo && opcion.valor !== '' ? '' : opcion.valor)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                >
                  <Text style={[styles.textoPronombre, activo && styles.textoPronombreActivo]}>
                    {opcion.label}
                  </Text>
                </TouchableHaptico>
              );
            })}
          </View>

          <Text style={styles.label}>Fecha de nacimiento</Text>
          <View style={styles.filaFecha}>
            <TouchableHaptico
              style={[styles.input, styles.campoFecha, mostrarSelector && styles.campoActivo]}
              onPress={() => { Keyboard.dismiss(); setMostrarSelector(!mostrarSelector); }}
            >
              <Ionicons name="gift-outline" size={18} color={paleta.primaria} />
              <Text style={fechaNacimiento ? styles.textoFecha : styles.textoPlaceholder}>
                {fechaNacimiento ? fechaLarga(fechaNacimiento) : 'Opcional'}
              </Text>
            </TouchableHaptico>
            {fechaNacimiento ? (
              <TouchableHaptico style={styles.botonLimpiar} onPress={() => setFechaNacimiento('')}>
                <Ionicons name="close-circle" size={18} color={paleta.textoSecundario} />
              </TouchableHaptico>
            ) : null}
          </View>


          <Text style={styles.label}>Teléfono (10 dígitos)</Text>
          <TextInput
            style={styles.input}
            value={telefono}
            onChangeText={valor => setTelefono(valor.replace(/\D/g, '').slice(0, 10))}
            placeholder="1234567890"
            placeholderTextColor={paleta.textoSecundario}
            keyboardType="phone-pad"
            maxLength={10}
          />

          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            value={correo}
            onChangeText={setCorreo}
            placeholder="paciente@gmail.com"
            placeholderTextColor={paleta.textoSecundario}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <TouchableHaptico style={styles.botonGuardar} onPress={guardar}>
            <Text style={styles.textoGuardar}>Guardar paciente</Text>
          </TouchableHaptico>
      </ScrollView>
      {mostrarSelector ? (
        <View style={{ ...StyleSheet.absoluteFill, zIndex: 20, padding: 16, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMostrarSelector(false)} />
          <View style={{ width: '100%', maxWidth: 360, alignSelf: 'center' }}>
          <SelectorCalendario value={fechaNacimiento} onChange={valor => { setFechaNacimiento(valor); setMostrarSelector(false); }} onCancel={() => setMostrarSelector(false)} maximumDate={new Date()} initialDate={new Date(2000, 0, 1)} paleta={paleta} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

export default function FormularioPaciente({ visible, paciente, onCerrar, onGuardar }: Props) {
  useBloquearSwipe(visible);
  const { usuarioActual } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const intentarCerrarRef = useRef<() => void>(onCerrar);

  const manejarPeticionCerrar = () => {
    if (intentarCerrarRef.current) {
      intentarCerrarRef.current();
    } else {
      onCerrar();
    }
  };

  useEffect(() => { intentarCerrarRef.current = onCerrar; }, [onCerrar]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={manejarPeticionCerrar}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={manejarPeticionCerrar} />
        {visible ? (
          <FormularioContenido
            key={paciente?.id ?? 'nuevo'}
            paciente={paciente}
            onCerrar={onCerrar}
            onGuardar={onGuardar}
            paleta={paleta}
            styles={styles}
            registrarIntentarCerrar={fn => {
              intentarCerrarRef.current = fn;
            }}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end' },
  contenedor: { width: '100%', maxHeight: '90%', backgroundColor: paleta.tarjeta, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 20 },
  scrollContenido: { paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  titulo: { fontSize: 20, fontWeight: 'bold', color: paleta.texto },
  label: { fontSize: 13, fontWeight: 'bold', color: paleta.textoSecundario, marginBottom: 6 },
  input: { minHeight: 46, paddingHorizontal: 12, marginBottom: 14, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, color: paleta.texto },
  filaPronombres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  botonPronombre: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: paleta.inputBorde, backgroundColor: paleta.inputFondo },
  botonPronombreActivo: { borderColor: paleta.primaria, backgroundColor: paleta.esOscuro ? paleta.primaria + '30' : paleta.primaria + '18' },
  textoPronombre: { color: paleta.textoSecundario, fontSize: 13, fontWeight: '600' },
  textoPronombreActivo: { color: paleta.primaria, fontWeight: 'bold' },
  filaFecha: { position: 'relative' },
  campoFecha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  campoActivo: { borderColor: paleta.primaria, backgroundColor: paleta.tarjeta },
  textoFecha: { color: paleta.texto, fontSize: 14 },
  textoPlaceholder: { color: paleta.textoSecundario, fontSize: 14 },
  botonLimpiar: { position: 'absolute', right: 12, top: 14 },
  botonGuardar: { alignItems: 'center', backgroundColor: paleta.primaria, padding: 15, borderRadius: 14, marginTop: 8 },
  textoGuardar: { color: colorTextoContraste(paleta.primaria), fontSize: 15, fontWeight: 'bold' },
});

