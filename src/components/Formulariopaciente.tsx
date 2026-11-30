import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, Alert, BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Paciente, DatosPaciente } from '../context/PacientesContext';
import { formatearFecha } from '../context/CitasContext';
import { contienePalabraInapropiada, fechaLarga, formatearTelefono10, validarCorreo } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { OPCIONES_PRONOMBRES } from '../utils/catalogos';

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
  const [telefono, setTelefono] = useState(formatearTelefono10(paciente?.telefono ?? ''));
  const [correo, setCorreo] = useState(paciente?.correo ?? '');
  const [mostrarSelector, setMostrarSelector] = useState(false);

  const hayCambios = nombre !== (paciente?.nombre ?? '')
    || pronombres !== (paciente?.pronombres ?? '')
    || fechaNacimiento !== (paciente?.fechaNacimiento ?? '')
    || telefono !== formatearTelefono10(paciente?.telefono ?? '')
    || correo !== (paciente?.correo ?? '');

  const alCambiarFecha = (evento: DateTimePickerEvent, valor?: Date) => {
    if (Platform.OS === 'android') setMostrarSelector(false);
    if (evento.type === 'dismissed' || !valor) return;
    setFechaNacimiento(formatearFecha(valor));
  };

  const parsearFecha = (texto: string): Date => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };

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
  }, [guardar, hayCambios, onCerrar]);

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
    <Pressable style={styles.contenedor} onPress={evento => evento.stopPropagation()}>
      <ScrollView
        contentContainerStyle={styles.scrollContenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
          <View style={styles.header}>
            <Text style={styles.titulo}>{paciente ? 'Editar paciente' : 'Nuevo paciente'}</Text>
            <TouchableOpacity onPress={intentarCerrar} accessibilityLabel="Cerrar ventana">
              <Ionicons name="close" size={24} color={paleta.textoSecundario} />
            </TouchableOpacity>
          </View>
          <Text style={styles.label}>Nombre completo *</Text>
          <TextInput style={styles.input} value={nombre} onChangeText={setNombre} placeholder="Nombre del paciente" placeholderTextColor={paleta.textoSecundario} />

          <Text style={styles.label}>Pronombres (opcional)</Text>
          <View style={styles.filaPronombres}>
            {OPCIONES_PRONOMBRES.map(opcion => {
              const activo = pronombres.trim().toLowerCase() === opcion.valor.toLowerCase();
              return (
                <TouchableOpacity
                  key={opcion.label}
                  style={[styles.botonPronombre, activo && styles.botonPronombreActivo]}
                  onPress={() => setPronombres(activo && opcion.valor !== '' ? '' : opcion.valor)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                >
                  <Text style={[styles.textoPronombre, activo && styles.textoPronombreActivo]}>
                    {opcion.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Fecha de nacimiento</Text>
          <View style={styles.filaFecha}>
            <TouchableOpacity
              style={[styles.input, styles.campoFecha, mostrarSelector && styles.campoActivo]}
              onPress={() => setMostrarSelector(!mostrarSelector)}
            >
              <Ionicons name="gift-outline" size={18} color={paleta.primaria} />
              <Text style={fechaNacimiento ? styles.textoFecha : styles.textoPlaceholder}>
                {fechaNacimiento ? fechaLarga(fechaNacimiento) : 'Opcional'}
              </Text>
            </TouchableOpacity>
            {fechaNacimiento ? (
              <TouchableOpacity style={styles.botonLimpiar} onPress={() => setFechaNacimiento('')}>
                <Ionicons name="close-circle" size={18} color={paleta.textoSecundario} />
              </TouchableOpacity>
            ) : null}
          </View>

          {mostrarSelector ? (
            <View style={styles.pickerContenedor}>
              <DateTimePicker
                value={fechaNacimiento ? parsearFecha(fechaNacimiento) : new Date(2000, 0, 1)}
                mode="date"
                maximumDate={new Date()}
                locale="es-MX"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                accentColor={paleta.primaria}
                themeVariant={paleta.esOscuro ? 'dark' : 'light'}
                textColor={paleta.texto}
                onChange={alCambiarFecha}
              />
              {Platform.OS === 'ios' ? (
                <TouchableOpacity style={styles.botonListo} onPress={() => setMostrarSelector(false)}>
                  <Text style={styles.textoListo}>Listo</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <Text style={styles.label}>Teléfono (10 dígitos)</Text>
          <TextInput
            style={styles.input}
            value={telefono}
            onChangeText={valor => setTelefono(formatearTelefono10(valor))}
            placeholder="614 555 0101"
            placeholderTextColor={paleta.textoSecundario}
            keyboardType="phone-pad"
            maxLength={12}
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

          <TouchableOpacity style={styles.botonGuardar} onPress={guardar}>
            <Text style={styles.textoGuardar}>Guardar paciente</Text>
          </TouchableOpacity>
      </ScrollView>
    </Pressable>
  );
}

export default function FormularioPaciente({ visible, paciente, onCerrar, onGuardar }: Props) {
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
  pickerContenedor: { marginBottom: 14, padding: 10, backgroundColor: paleta.inputFondo, borderRadius: 16 },
  botonListo: { alignItems: 'center', padding: 8 },
  textoListo: { color: paleta.primaria, fontWeight: 'bold' },
  botonGuardar: { alignItems: 'center', backgroundColor: paleta.primaria, padding: 15, borderRadius: 14, marginTop: 8 },
  textoGuardar: { color: colorTextoContraste(paleta.primaria), fontSize: 15, fontWeight: 'bold' },
});

