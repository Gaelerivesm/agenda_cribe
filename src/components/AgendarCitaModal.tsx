import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Cita, CitasContext, formatearFecha } from '../context/CitasContext';
import { PacientesContext, DatosPaciente, Paciente } from '../context/PacientesContext';
import FormularioPaciente from './Formulariopaciente';
import { fechaLarga, normalizarNombre } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';

interface Props {
  visible: boolean;
  fechaInicial: string;
  pacienteInicial?: string;
  cita?: Cita | null;
  onCerrar: () => void;
  onGuardarCita?: (fecha: string) => void;
}

interface ContenidoProps {
  fechaInicial: string;
  pacienteInicial?: string;
  cita?: Cita | null;
  onCerrar: () => void;
  onGuardarCita?: (fecha: string) => void;
  paleta: ReturnType<typeof obtenerPaleta>;
  styles: ReturnType<typeof crearStyles>;
  registrarCierre: (callback: () => void) => void;
}

const parsearFecha = (valor: string) => {
  const resultado = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!resultado) return null;
  const fecha = new Date(Number(resultado[1]), Number(resultado[2]) - 1, Number(resultado[3]));
  return formatearFecha(fecha) === valor ? fecha : null;
};

function AgendarCitaContenido({
  fechaInicial,
  pacienteInicial,
  cita,
  onCerrar,
  onGuardarCita,
  paleta,
  styles,
  registrarCierre,
}: ContenidoProps) {
  const citasContext = useContext(CitasContext);
  const pacientesContext = useContext(PacientesContext);
  if (!citasContext || !pacientesContext) throw new Error('Los contextos no están disponibles');
  const { citas, agregarCita, editarCita, eliminarCita } = citasContext;
  const { pacientes, agregarPaciente } = pacientesContext;

  const [fecha, setFecha] = useState(cita?.fecha ?? fechaInicial);
  const [hora, setHora] = useState(cita?.hora ?? '');
  const [paciente, setPaciente] = useState(cita?.paciente ?? pacienteInicial ?? '');
  const [pacienteId, setPacienteId] = useState(cita?.pacienteId ?? '');
  const [tipo, setTipo] = useState(cita?.tipo ?? '');
  const [notas, setNotas] = useState(cita?.notas ?? '');
  const [confirmada, setConfirmada] = useState(cita?.confirmada ?? false);
  const [selectorFechaHora, setSelectorFechaHora] = useState<'fecha' | 'hora' | null>(null);
  const [mesCalendario, setMesCalendario] = useState(() => parsearFecha(cita?.fecha ?? fechaInicial) ?? new Date());
  const [listaPacientesVisible, setListaPacientesVisible] = useState(false);
  const [busquedaActiva, setBusquedaActiva] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [nuevoPacienteVisible, setNuevoPacienteVisible] = useState(false);
  const inputBusqueda = useRef<React.ElementRef<typeof TextInput>>(null);

  const pacientesFiltrados = useMemo(() => {
    const termino = normalizarNombre(busqueda);
    return pacientes
      .filter(p => !p.archivado)
      .filter(p => !busquedaActiva || normalizarNombre(p.nombre).includes(termino))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [pacientes, busqueda, busquedaActiva]);

  const cambiarMes = (delta: number) => setMesCalendario(mes => new Date(mes.getFullYear(), mes.getMonth() + delta, 1));
  const desplazamientoInicioMes = new Date(mesCalendario.getFullYear(), mesCalendario.getMonth(), 1).getDay();
  const totalDiasMes = new Date(mesCalendario.getFullYear(), mesCalendario.getMonth() + 1, 0).getDate();
  const celdasCalendario: (number | null)[] = [
    ...Array.from({ length: desplazamientoInicioMes }, () => null),
    ...Array.from({ length: totalDiasMes }, (_, index) => index + 1),
  ];
  while (celdasCalendario.length % 7 !== 0) celdasCalendario.push(null);
  const horasDisponibles = Array.from({ length: 96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`);

  const guardar = useCallback(() => {
    if (!paciente.trim()) {
      Alert.alert('Falta información', 'Selecciona o añade un paciente.');
      return;
    }
    if (!parsearFecha(fecha)) {
      Alert.alert('Falta información', 'Selecciona una fecha válida para la cita.');
      return;
    }
    if (!hora) {
      Alert.alert('Falta información', 'Selecciona la hora de la cita.');
      return;
    }
    const datos = {
      paciente: paciente.trim(), pacienteId: pacienteId || undefined, pacienteRevisar: false, fecha, hora,
      tipo: tipo.trim() || 'Terapia individual',
      notas: notas.trim(), confirmada,
    };
    const nuevoInicio = parsearFecha(fecha)!;
    const [horasNueva, minutosNueva] = hora.split(':').map(Number);
    nuevoInicio.setHours(horasNueva, minutosNueva, 0, 0);
    const conflictos = citas.filter(otra => {
      if (otra.id === cita?.id || otra.fecha !== fecha) return false;
      const inicio = parsearFecha(otra.fecha);
      if (!inicio) return false;
      const [h, m] = otra.hora.split(':').map(Number);
      inicio.setHours(h, m, 0, 0);
      return nuevoInicio.getTime() < inicio.getTime() + 60 * 60_000
        && inicio.getTime() < nuevoInicio.getTime() + 60 * 60_000;
    });
    const confirmarGuardado = () => {
      if (cita) {
        editarCita(cita.id, datos);
      } else {
        agregarCita(datos);
        if (!pacientes.some(p => normalizarNombre(p.nombre) === normalizarNombre(datos.paciente))) {
          agregarPaciente({ nombre: datos.paciente, pronombres: '', fechaNacimiento: '', telefono: '', correo: '' });
        }
      }
      onGuardarCita?.(fecha);
      onCerrar();
    };
    if (conflictos.length > 0) {
      Alert.alert('Horario ocupado', `Esta hora coincide con ${conflictos.map(item => `${item.paciente} (${item.hora})`).join(', ')}.`, [
        { text: 'Revisar horario', style: 'cancel' },
        { text: 'Guardar de todos modos', onPress: confirmarGuardado },
      ]);
      return;
    }
    confirmarGuardado();
  }, [agregarCita, agregarPaciente, cita, citas, confirmada, editarCita, fecha, hora, notas, onCerrar, onGuardarCita, paciente, pacienteId, pacientes, tipo]);

  const hayCambios = fecha !== (cita?.fecha ?? fechaInicial)
    || hora !== (cita?.hora ?? '')
    || paciente !== (cita?.paciente ?? pacienteInicial ?? '')
    || pacienteId !== (cita?.pacienteId ?? '')
    || tipo !== (cita?.tipo ?? '')
    || notas !== (cita?.notas ?? '')
    || confirmada !== (cita?.confirmada ?? false);
  const intentarSalir = useCallback(() => {
    if (!hayCambios) { onCerrar(); return; }
    Alert.alert('¿Guardar cambios?', 'Tienes cambios sin guardar en la cita.', [
      { text: 'Seguir editando', style: 'cancel' },
      { text: 'No', style: 'destructive', onPress: onCerrar },
      { text: 'Sí', onPress: guardar },
    ]);
  }, [guardar, hayCambios, onCerrar]);
  useEffect(() => registrarCierre(intentarSalir), [intentarSalir, registrarCierre]);

  const eliminar = () => {
    if (!cita) return;
    Alert.alert('Eliminar cita', `¿Eliminar la cita de ${cita.paciente}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { eliminarCita(cita.id); onCerrar(); } },
    ]);
  };

  const guardarPaciente = (datos: DatosPaciente) => {
      const id = agregarPaciente(datos);
    setPaciente(datos.nombre);
      setPacienteId(id);
    setBusqueda(datos.nombre);
    setListaPacientesVisible(false);
    setBusquedaActiva(false);
    setNuevoPacienteVisible(false);
  };

  const abrirSelectorPaciente = () => {
    if (!listaPacientesVisible) {
      setListaPacientesVisible(true);
      setBusquedaActiva(false);
      setBusqueda('');
      return;
    }
    if (!busquedaActiva) {
      setBusquedaActiva(true);
      setTimeout(() => inputBusqueda.current?.focus(), 0);
      return;
    }
    inputBusqueda.current?.focus();
  };

  return (
    <>
      <Pressable style={styles.contenedor} onPress={evento => evento.stopPropagation()}>
        <ScrollView
          style={styles.scrollVista}
          contentContainerStyle={styles.scrollContenido}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
            <View style={styles.header}>
              <Text style={styles.titulo}>{cita ? 'Editar cita' : 'Nueva cita'}</Text>
              <TouchableOpacity style={styles.botonCerrar} onPress={intentarSalir} accessibilityRole="button" accessibilityLabel="Cerrar formulario y revisar cambios">
                <Ionicons name="close" size={24} color={paleta.textoSecundario} />
              </TouchableOpacity>
            </View>

            <View style={styles.filaCampos}>
              <View style={styles.mitad}>
                <Text style={styles.label}>Fecha *</Text>
                <TouchableOpacity style={styles.selector} onPress={() => setSelectorFechaHora(selectorFechaHora === 'fecha' ? null : 'fecha')}>
                  <Ionicons name="calendar-outline" size={18} color={paleta.primaria} />
                  <Text style={styles.valorSelector}>{fechaLarga(fecha)}</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.mitad}>
                <Text style={styles.label}>Hora *</Text>
                <TouchableOpacity style={styles.selector} onPress={() => setSelectorFechaHora(selectorFechaHora === 'hora' ? null : 'hora')}>
                  <Ionicons name="time-outline" size={18} color={paleta.primaria} />
                  <Text style={[styles.valorSelector, !hora && styles.placeholder]}>{hora || 'Seleccionar'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {selectorFechaHora === 'fecha' ? (
              <View style={styles.picker}>
                <View style={styles.calendarioHeader}>
                  <TouchableOpacity style={styles.calendarioFlecha} onPress={() => cambiarMes(-1)} accessibilityRole="button" accessibilityLabel="Mes anterior"><Ionicons name="chevron-back" size={20} color={paleta.primaria} /></TouchableOpacity>
                  <Text style={styles.mesTitulo}>{mesCalendario.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</Text>
                  <TouchableOpacity style={styles.calendarioFlecha} onPress={() => cambiarMes(1)} accessibilityRole="button" accessibilityLabel="Mes siguiente"><Ionicons name="chevron-forward" size={20} color={paleta.primaria} /></TouchableOpacity>
                </View>
                <View style={styles.calendarioFila}>{['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((dia, index) => <Text key={index} style={styles.calendarioDiaSemana}>{dia}</Text>)}</View>
                {Array.from({ length: celdasCalendario.length / 7 }, (_, fila) => (
                  <View key={fila} style={styles.calendarioFila}>
                    {celdasCalendario.slice(fila * 7, fila * 7 + 7).map((dia, index) => {
                      const fechaCelda = dia === null ? '' : formatearFecha(new Date(mesCalendario.getFullYear(), mesCalendario.getMonth(), dia));
                      const activo = fechaCelda === fecha;
                      return dia === null
                        ? <View key={index} style={styles.calendarioCelda} />
                        : <TouchableOpacity key={index} style={[styles.calendarioCelda, styles.calendarioBoton, activo && styles.calendarioSeleccionado]} onPress={() => { setFecha(fechaCelda); setSelectorFechaHora(null); }} accessibilityRole="button" accessibilityLabel={fechaLarga(fechaCelda)} accessibilityState={{ selected: activo }}><Text style={[styles.calendarioNumero, activo && styles.calendarioNumeroSeleccionado]}>{dia}</Text></TouchableOpacity>;
                    })}
                  </View>
                ))}
              </View>
            ) : selectorFechaHora === 'hora' ? (
              <View style={styles.picker}>
                <Text style={styles.mesTitulo}>Selecciona una hora</Text>
                <ScrollView style={styles.horasScroll} nestedScrollEnabled>
                  <View style={styles.horasGrid}>{horasDisponibles.map(opcion => <TouchableOpacity key={opcion} style={[styles.horaOpcion, hora === opcion && styles.calendarioSeleccionado]} onPress={() => { setHora(opcion); setSelectorFechaHora(null); }} accessibilityRole="button" accessibilityState={{ selected: hora === opcion }}><Text style={[styles.horaTexto, hora === opcion && styles.calendarioNumeroSeleccionado]}>{opcion}</Text></TouchableOpacity>)}</View>
                </ScrollView>
              </View>
            ) : null}

            <Text style={styles.label}>Paciente *</Text>
            {cita?.pacienteRevisar ? <Text style={styles.avisoPaciente}>Esta cita coincide con pacientes de nombre repetido. Selecciona la ficha correcta para vincularla.</Text> : null}
            <View style={styles.selectorPaciente}>
              <Ionicons name="search-outline" size={18} color={paleta.textoSecundario} />
              {busquedaActiva ? (
                <TextInput
                  ref={inputBusqueda}
                  style={styles.inputBusqueda}
                  placeholder="Escribe para buscar"
                  placeholderTextColor={paleta.textoSecundario}
                  value={busqueda}
                  onChangeText={setBusqueda}
                  autoCapitalize="words"
                />
              ) : (
                <TouchableOpacity style={styles.accionSelectorPaciente} onPress={abrirSelectorPaciente}>
                  <Text style={paciente ? styles.valorSelector : styles.placeholder}>{paciente || 'Buscar o seleccionar paciente'}</Text>
                  <Ionicons name={listaPacientesVisible ? 'chevron-up' : 'chevron-down'} size={18} color={paleta.textoSecundario} />
                </TouchableOpacity>
              )}
            </View>

            {listaPacientesVisible ? (
              <View style={styles.listaPacientes}>
                <TouchableOpacity style={styles.botonAgregarPaciente} onPress={() => setNuevoPacienteVisible(true)}>
                  <Ionicons name="person-add-outline" size={17} color={paleta.primaria} />
                  <Text style={styles.textoAgregarPaciente}>Añadir paciente</Text>
                </TouchableOpacity>
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.scrollPacientes}>
                  {pacientesFiltrados.map((item: Paciente) => (
                    <TouchableOpacity key={item.id} style={styles.filaPaciente} onPress={() => {
                      setPaciente(item.nombre);
                      setPacienteId(item.id);
                      setListaPacientesVisible(false);
                      setBusquedaActiva(false);
                      setBusqueda('');
                    }}>
                      <Text style={styles.nombrePaciente}>{item.nombre}</Text>
                      {item.nombre === paciente ? <Ionicons name="checkmark" size={18} color={paleta.primaria} /> : null}
                    </TouchableOpacity>
                  ))}
                  {pacientesFiltrados.length === 0 ? <Text style={styles.sinPacientes}>No hay pacientes que coincidan.</Text> : null}
                </ScrollView>
              </View>
            ) : null}

            <Text style={styles.label}>Tipo de cita</Text>
            <TextInput style={styles.input} value={tipo} onChangeText={setTipo} placeholder="Terapia individual" placeholderTextColor={paleta.textoSecundario} />

            <Text style={styles.label}>Notas de la sesión</Text>
            <TextInput style={[styles.input, styles.inputArea]} value={notas} onChangeText={setNotas} placeholder="Motivo de consulta, observaciones..." placeholderTextColor={paleta.textoSecundario} multiline />

            <View style={styles.filaSwitch}>
              <Text style={styles.labelSwitch}>¿Cita confirmada?</Text>
              <Switch value={confirmada} onValueChange={setConfirmada} trackColor={{ true: paleta.primaria, false: paleta.inputBorde }} />
            </View>

            <TouchableOpacity style={styles.botonGuardar} onPress={guardar}>
              <Text style={styles.textoGuardar}>{cita ? 'Guardar cambios' : 'Guardar cita'}</Text>
            </TouchableOpacity>
            {cita ? <TouchableOpacity style={styles.botonEliminar} onPress={eliminar}><Text style={styles.textoEliminar}>Eliminar cita</Text></TouchableOpacity> : null}
        </ScrollView>
      </Pressable>
      <FormularioPaciente
        visible={nuevoPacienteVisible}
        onCerrar={() => setNuevoPacienteVisible(false)}
        onGuardar={guardarPaciente}
      />
    </>
  );
}

export default function AgendarCitaModal({ visible, fechaInicial, pacienteInicial, cita, onCerrar, onGuardarCita }: Props) {
  const { usuarioActual } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const cierreRef = useRef(onCerrar);
  useEffect(() => { cierreRef.current = onCerrar; }, [onCerrar]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={() => cierreRef.current()}>
      <KeyboardAvoidingView style={styles.fondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => cierreRef.current()} />
        {visible ? (
          <AgendarCitaContenido
            key={`${cita?.id ?? 'nueva'}-${fechaInicial}-${pacienteInicial ?? ''}`}
            fechaInicial={fechaInicial}
            pacienteInicial={pacienteInicial}
            cita={cita}
            onCerrar={onCerrar}
            onGuardarCita={onGuardarCita}
            paleta={paleta}
            styles={styles}
            registrarCierre={callback => { cierreRef.current = callback; }}
          />
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end' },
  contenedor: { width: '100%', maxHeight: '92%', height: '88%', backgroundColor: paleta.tarjeta, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 20 },
  scrollVista: { flex: 1 },
  scrollContenido: { flexGrow: 1, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  botonCerrar: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 20, fontWeight: 'bold', color: paleta.texto },
  filaCampos: { flexDirection: 'row', gap: 12 },
  mitad: { flex: 1 },
  label: { fontSize: 13, fontWeight: 'bold', color: paleta.textoSecundario, marginBottom: 6 },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 12, marginBottom: 14, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14 },
  valorSelector: { flex: 1, fontSize: 14, color: paleta.texto },
  placeholder: { flex: 1, fontSize: 14, color: paleta.textoSecundario },
  picker: { marginBottom: 14, padding: 10, backgroundColor: paleta.inputFondo, borderRadius: 16 },
  calendarioHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  calendarioFlecha: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta },
  mesTitulo: { color: paleta.texto, fontWeight: '700', fontSize: 15, textTransform: 'capitalize', textAlign: 'center', marginVertical: 8 },
  calendarioFila: { flexDirection: 'row', justifyContent: 'space-around' },
  calendarioDiaSemana: { width: '14.28%', textAlign: 'center', color: paleta.textoSecundario, fontSize: 12, fontWeight: '700', paddingVertical: 7 },
  calendarioCelda: { width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center' },
  calendarioBoton: { borderRadius: 21 },
  calendarioSeleccionado: { backgroundColor: paleta.primaria },
  calendarioNumero: { color: paleta.texto, fontSize: 14 },
  calendarioNumeroSeleccionado: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
  horasScroll: { maxHeight: 205 },
  horasGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  horaOpcion: { width: '23%', minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: paleta.tarjeta },
  horaTexto: { color: paleta.texto, fontSize: 13, fontWeight: '600' },
  botonListo: { alignItems: 'center', padding: 8 },
  textoPrimario: { color: paleta.primaria, fontWeight: 'bold' },
  selectorPaciente: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, marginBottom: 8, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14 },
  avisoPaciente: { color: paleta.textoSecundario, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  accionSelectorPaciente: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 10 },
  inputBusqueda: { flex: 1, paddingVertical: 10, color: paleta.texto },
  listaPacientes: { borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, marginBottom: 14, overflow: 'hidden' },
  botonAgregarPaciente: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderBottomWidth: 1, borderBottomColor: paleta.inputBorde },
  textoAgregarPaciente: { color: paleta.primaria, fontWeight: '700', fontSize: 13 },
  scrollPacientes: { maxHeight: 180 },
  filaPaciente: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: paleta.inputBorde },
  nombrePaciente: { color: paleta.texto, fontSize: 14 },
  sinPacientes: { padding: 14, color: paleta.textoSecundario, fontSize: 13 },
  input: { minHeight: 46, paddingHorizontal: 12, marginBottom: 14, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14, color: paleta.texto },
  inputArea: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
  filaSwitch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  labelSwitch: { fontSize: 14, fontWeight: 'bold', color: paleta.textoSecundario },
  botonGuardar: { alignItems: 'center', backgroundColor: paleta.primaria, padding: 15, borderRadius: 14, marginTop: 12 },
  textoGuardar: { color: colorTextoContraste(paleta.primaria), fontSize: 15, fontWeight: 'bold' },
  botonEliminar: { alignItems: 'center', padding: 14, marginTop: 8 },
  textoEliminar: { color: '#dc2626', fontWeight: '700' },
});
