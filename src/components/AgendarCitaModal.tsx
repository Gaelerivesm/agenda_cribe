import TouchableHaptico from './TouchableHaptico';
import { useBloquearSwipe } from '../context/BloqueoSwipeContext';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Cita, CitasContext, DatosCita, formatearFecha } from '../context/CitasContext';
import { PacientesContext, DatosPaciente, Paciente } from '../context/PacientesContext';
import FormularioPaciente from './Formulariopaciente';
import ConfirmarModal from './ConfirmarModal';
import SelectorHora from './SelectorHora';
import SelectorCalendario from './SelectorCalendario';
import { fechaLarga, normalizarNombre } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { reproducirHaptico } from '../utils/retroalimentacion';
import { etiquetaEstadoConfirmacion, EstadoConfirmacionCita, opcionesEstadoConfirmacionCita, obtenerEstadoConfirmacion } from '../utils/citas';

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
  const { usuarioActual } = useAuth();
  if (!citasContext || !pacientesContext) throw new Error('Los contextos no están disponibles');
  const { citas, agregarCita, editarCita, eliminarCita } = citasContext;
  const { pacientes, agregarPaciente } = pacientesContext;

  const [fecha, setFecha] = useState(cita?.fecha ?? fechaInicial);
  const [hora, setHora] = useState(cita?.hora ?? '');
  const [horaValida, setHoraValida] = useState(true);
  const [paciente, setPaciente] = useState(cita?.paciente ?? pacienteInicial ?? '');
  const [pacienteId, setPacienteId] = useState(cita?.pacienteId ?? '');
  const [tipo, setTipo] = useState(cita?.tipo ?? '');
  const [importe, setImporte] = useState(cita?.importeCentavos ? (cita.importeCentavos / 100).toFixed(2) : '');
  const [errorImporte, setErrorImporte] = useState('');
  const [notas, setNotas] = useState(cita?.notas ?? '');
  const [estadoConfirmacion, setEstadoConfirmacion] = useState<EstadoConfirmacionCita>(
    cita ? obtenerEstadoConfirmacion(cita) : 'pendiente'
  );
  const [selectorFechaHora, setSelectorFechaHora] = useState<'fecha' | 'hora' | null>(null);
  const [horaEnMovimiento, setHoraEnMovimiento] = useState(false);
  const [listaPacientesVisible, setListaPacientesVisible] = useState(false);
  const [busquedaActiva, setBusquedaActiva] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [nuevoPacienteVisible, setNuevoPacienteVisible] = useState(false);
  const [confirmarEliminarVisible, setConfirmarEliminarVisible] = useState(false);
  const inputBusqueda = useRef<React.ElementRef<typeof TextInput>>(null);

  const pacientesFiltrados = useMemo(() => {
    const termino = normalizarNombre(busqueda);
    return pacientes
      .filter(p => !busquedaActiva || normalizarNombre(p.nombre).includes(termino))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [pacientes, busqueda, busquedaActiva]);

  const guardar = useCallback(async () => {
    const textoImporte = importe.trim().replace(',', '.');
    const importeCentavos = textoImporte ? Math.round(Number(textoImporte) * 100) : null;
    if (textoImporte && (!/^\d+(\.\d{1,2})?$/.test(textoImporte) || !Number.isSafeInteger(importeCentavos) || importeCentavos! <= 0)) {
      setErrorImporte('Escribe un importe mayor que cero con hasta dos decimales.');
      return;
    }
    setErrorImporte('');
    if (!paciente.trim()) {
      Alert.alert('Falta información', 'Selecciona o añade un paciente.');
      return;
    }
    if (!parsearFecha(fecha)) {
      Alert.alert('Falta información', 'Selecciona una fecha válida para la cita.');
      return;
    }
    if (!hora || !horaValida) {
      Alert.alert('Hora inválida', 'Selecciona o escribe una hora válida.');
      return;
    }
    const datos: DatosCita = {
      paciente: paciente.trim(), pacienteId: pacienteId || undefined, pacienteRevisar: false, fecha, hora,
      tipo: tipo.trim() || 'Terapia individual',
      notas: notas.trim(), estadoConfirmacion,
      importeCentavos,
    };
    const nuevoInicio = parsearFecha(fecha)!;
    const [horasNueva, minutosNueva] = hora.split(':').map(Number);
    nuevoInicio.setHours(horasNueva, minutosNueva, 0, 0);
    const conflictos = citas.filter(otra => {
      if (otra.id === cita?.id || otra.fecha !== fecha || obtenerEstadoConfirmacion(otra) === 'cancelada') return false;
      const inicio = parsearFecha(otra.fecha);
      if (!inicio) return false;
      const [h, m] = otra.hora.split(':').map(Number);
      inicio.setHours(h, m, 0, 0);
      return nuevoInicio.getTime() < inicio.getTime() + 60 * 60_000
        && inicio.getTime() < nuevoInicio.getTime() + 60 * 60_000;
    });
    const confirmarGuardado = async () => {
      try {
        let datosFinales = datos;
        if (!cita && !datos.pacienteId) {
          const coincidencias = pacientes.filter(p => normalizarNombre(p.nombre) === normalizarNombre(datos.paciente));
          if (coincidencias.length === 1) {
            datosFinales = { ...datos, pacienteId: coincidencias[0].id };
          } else if (coincidencias.length === 0) {
            const nuevoPacienteId = await agregarPaciente({ nombre: datos.paciente, pronombres: '', fechaNacimiento: '', telefono: '', correo: '' });
            datosFinales = { ...datos, pacienteId: nuevoPacienteId };
          } else {
            datosFinales = { ...datos, pacienteRevisar: true };
          }
        }
        if (cita) {
          await editarCita(cita.id, datosFinales);
        } else {
          await agregarCita(datosFinales);
        }
        onGuardarCita?.(fecha);
        onCerrar();
      } catch (error) {
        Alert.alert('No se guardó la cita', error instanceof Error ? error.message : 'Comprueba tu conexión e inténtalo de nuevo.');
      }
    };
    if (conflictos.length > 0) {
      Alert.alert('Horario ocupado', `Esta hora coincide con ${conflictos.map(item => `${item.paciente} (${item.hora})`).join(', ')}.`, [
        { text: 'Revisar horario', style: 'cancel' },
        { text: 'Guardar de todos modos', onPress: () => { void confirmarGuardado(); } },
      ]);
      return;
    }
    void confirmarGuardado();
  }, [agregarCita, agregarPaciente, cita, citas, editarCita, estadoConfirmacion, fecha, hora, horaValida, importe, notas, onCerrar, onGuardarCita, paciente, pacienteId, pacientes, tipo]);

  const hayCambios = fecha !== (cita?.fecha ?? fechaInicial)
    || importe !== (cita?.importeCentavos ? (cita.importeCentavos / 100).toFixed(2) : '')
    || hora !== (cita?.hora ?? '')
    || paciente !== (cita?.paciente ?? pacienteInicial ?? '')
    || pacienteId !== (cita?.pacienteId ?? '')
    || tipo !== (cita?.tipo ?? '')
    || notas !== (cita?.notas ?? '')
    || estadoConfirmacion !== (cita ? obtenerEstadoConfirmacion(cita) : 'pendiente');
  const intentarSalir = useCallback(() => {
    if (selectorFechaHora) { setSelectorFechaHora(null); return; }
    if (!hayCambios) { onCerrar(); return; }
    Alert.alert('¿Guardar cambios?', 'Tienes cambios sin guardar en la cita.', [
      { text: 'Seguir editando', style: 'cancel' },
      { text: 'No', style: 'destructive', onPress: onCerrar },
      { text: 'Sí', onPress: guardar },
    ]);
  }, [guardar, hayCambios, onCerrar, selectorFechaHora]);
  useEffect(() => registrarCierre(intentarSalir), [intentarSalir, registrarCierre]);

  const eliminar = () => {
    if (!cita) return;
    setConfirmarEliminarVisible(true);
  };

  const ejecutarEliminar = () => {
    if (!cita) return;
    setConfirmarEliminarVisible(false);
    void eliminarCita(cita.id).then(onCerrar).catch(error => Alert.alert('No se pudo eliminar', error instanceof Error ? error.message : 'Inténtalo de nuevo.'));
  };

  const guardarPaciente = async (datos: DatosPaciente) => {
    try {
    const id = await agregarPaciente(datos);
    setPaciente(datos.nombre);
    setPacienteId(id);
    setBusqueda(datos.nombre);
    setListaPacientesVisible(false);
    setBusquedaActiva(false);
    setNuevoPacienteVisible(false);
    } catch (error) {
    Alert.alert('No se guardó el paciente', error instanceof Error ? error.message : 'Inténtalo de nuevo.');
    }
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
      <View style={styles.contenedor}>
        <ScrollView
          contentContainerStyle={styles.scrollContenido}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
            <View style={styles.header}>
              <Text style={styles.titulo}>{cita ? 'Editar cita' : 'Nueva cita'}</Text>
              <TouchableHaptico style={styles.botonCerrar} onPress={intentarSalir} accessibilityRole="button" accessibilityLabel="Cerrar formulario y revisar cambios">
                <Ionicons name="close" size={24} color={paleta.textoSecundario} />
              </TouchableHaptico>
            </View>

            <View style={styles.filaCampos}>
              <View style={styles.mitad}>
                <Text style={styles.label}>Fecha *</Text>
                <TouchableHaptico style={styles.selector} onPress={() => { Keyboard.dismiss(); setSelectorFechaHora(selectorFechaHora === 'fecha' ? null : 'fecha'); }}>
                  <Ionicons name="calendar-outline" size={18} color={paleta.primaria} />
                  <Text style={styles.valorSelector}>{fechaLarga(fecha)}</Text>
                </TouchableHaptico>
              </View>
              <View style={styles.mitad}>
                <Text style={styles.label}>Hora *</Text>
                <TouchableHaptico style={[styles.selector, !horaValida && styles.selectorInvalido]} onPress={() => { Keyboard.dismiss(); setSelectorFechaHora(selectorFechaHora === 'hora' ? null : 'hora'); }}>
                  <Ionicons name="time-outline" size={18} color={paleta.primaria} />
                  <Text style={[styles.valorSelector, !hora && styles.placeholder, !horaValida && styles.errorHora]}>{horaValida ? hora || 'Seleccionar' : 'Hora no válida'}</Text>
                </TouchableHaptico>
              </View>
            </View>
            {!horaValida ? <Text style={styles.errorHora}>Escribe una hora y minutos válidos.</Text> : null}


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
                <TouchableHaptico style={styles.accionSelectorPaciente} onPress={abrirSelectorPaciente}>
                  <Text style={paciente ? styles.valorSelector : styles.placeholder}>{paciente || 'Buscar o seleccionar paciente'}</Text>
                  <Ionicons name={listaPacientesVisible ? 'chevron-up' : 'chevron-down'} size={18} color={paleta.textoSecundario} />
                </TouchableHaptico>
              )}
            </View>

            {listaPacientesVisible ? (
              <View style={styles.listaPacientes}>
                <TouchableHaptico style={styles.botonAgregarPaciente} onPress={() => setNuevoPacienteVisible(true)}>
                  <Ionicons name="person-add-outline" size={17} color={paleta.primaria} />
                  <Text style={styles.textoAgregarPaciente}>Añadir paciente</Text>
                </TouchableHaptico>
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" keyboardDismissMode="none" style={styles.scrollPacientes}>
                  {pacientesFiltrados.map((item: Paciente) => (
                    <TouchableHaptico key={item.id} style={styles.filaPaciente} onPress={() => {
                      setPaciente(item.nombre);
                      setPacienteId(item.id);
                      setListaPacientesVisible(false);
                      setBusquedaActiva(false);
                      setBusqueda('');
                    }}>
                      <Text style={styles.nombrePaciente}>{item.nombre}</Text>
                      {item.nombre === paciente ? <Ionicons name="checkmark" size={18} color={paleta.primaria} /> : null}
                    </TouchableHaptico>
                  ))}
                  {pacientesFiltrados.length === 0 ? <Text style={styles.sinPacientes}>No hay pacientes que coincidan.</Text> : null}
                </ScrollView>
              </View>
            ) : null}

            <Text style={styles.label}>Tipo de cita</Text>
            <TextInput style={styles.input} value={tipo} onChangeText={setTipo} placeholder="Terapia individual" placeholderTextColor={paleta.textoSecundario} />

            <Text style={styles.label}>Importe de la cita (opcional)</Text>
            <TextInput
              style={styles.input} value={importe} onChangeText={setImporte}
              keyboardType="decimal-pad" placeholder="Sin cobro" accessibilityLabel="Importe de la cita"
              placeholderTextColor={paleta.textoSecundario}
            />
            <Text style={[styles.label, { fontWeight: 'normal' }]}>Al asignar o cambiar el importe, el pago queda pendiente. Déjalo vacío para una cita sin cobro.</Text>
            {errorImporte ? <Text accessibilityRole="alert" style={{ color: '#dc2626', marginBottom: 10 }}>{errorImporte}</Text> : null}
            <Text style={styles.label}>Notas de la sesión</Text>
            <TextInput style={[styles.input, styles.inputArea]} value={notas} onChangeText={setNotas} placeholder="Motivo de consulta, observaciones..." placeholderTextColor={paleta.textoSecundario} multiline />

            <Text style={styles.labelEstado}>Estado de la cita</Text>
            <View style={styles.opcionesEstado}>
              {opcionesEstadoConfirmacionCita.map(opcion => (
                <TouchableHaptico
                  key={opcion.valor}
                  style={[styles.opcionEstado, estadoConfirmacion === opcion.valor && styles.opcionEstadoActiva]}
                  onPress={() => {
                    reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
                    setEstadoConfirmacion(opcion.valor);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: estadoConfirmacion === opcion.valor }}
                  accessibilityLabel={etiquetaEstadoConfirmacion(opcion.valor)}
                >
                  <Text style={[styles.textoOpcionEstado, estadoConfirmacion === opcion.valor && styles.textoOpcionEstadoActivo]}>
                    {etiquetaEstadoConfirmacion(opcion.valor)}
                  </Text>
                </TouchableHaptico>
              ))}
            </View>

            <TouchableHaptico style={styles.botonGuardar} onPress={guardar}>
              <Text style={styles.textoGuardar}>{cita ? 'Guardar cambios' : 'Guardar cita'}</Text>
            </TouchableHaptico>
            {cita ? <TouchableHaptico style={styles.botonEliminar} onPress={eliminar}><Text style={styles.textoEliminar}>Eliminar cita</Text></TouchableHaptico> : null}
        </ScrollView>
        {selectorFechaHora === 'fecha' ? (
          <View style={styles.selectorHoraOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectorFechaHora(null)} />
            <View style={styles.selectorHoraTarjeta}>
              <Text style={styles.mesTitulo}>Selecciona una fecha</Text>
              <SelectorCalendario value={fecha} onChange={valor => { setFecha(valor); setSelectorFechaHora(null); }} onCancel={() => setSelectorFechaHora(null)} paleta={paleta} />
            </View>
          </View>
        ) : null}
        {selectorFechaHora === 'hora' ? (
          <View style={styles.selectorHoraOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectorFechaHora(null)} />
            <View style={styles.selectorHoraTarjeta}>
              <Text style={styles.mesTitulo}>Selecciona una hora</Text>
              <SelectorHora value={hora} onChange={setHora} onValidityChange={setHoraValida} onInteractionChange={setHoraEnMovimiento} paleta={paleta} />
              <TouchableHaptico accessibilityRole="button" style={[styles.botonListo, (!horaValida || horaEnMovimiento) && { opacity: 0.45 }]} disabled={!horaValida || horaEnMovimiento} onPress={() => setSelectorFechaHora(null)}>
                <Text style={styles.textoPrimario}>Listo</Text>
              </TouchableHaptico>
            </View>
          </View>
        ) : null}
      </View>
      <FormularioPaciente
        visible={nuevoPacienteVisible}
        onCerrar={() => setNuevoPacienteVisible(false)}
        onGuardar={guardarPaciente}
      />
      <ConfirmarModal
        visible={confirmarEliminarVisible}
        titulo="Eliminar cita"
        mensaje={cita ? `¿Eliminar la cita de ${cita.paciente}?` : ''}
        textoConfirmar="Eliminar"
        destructivo
        onCancelar={() => setConfirmarEliminarVisible(false)}
        onConfirmar={ejecutarEliminar}
      />
    </>
  );
}

export default function AgendarCitaModal({ visible, fechaInicial, pacienteInicial, cita, onCerrar, onGuardarCita }: Props) {
  useBloquearSwipe(visible);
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
  contenedor: { position: 'relative', width: '100%', maxHeight: '90%', backgroundColor: paleta.tarjeta, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 20 },
  selectorHoraOverlay: { ...StyleSheet.absoluteFill, zIndex: 10, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: 'rgba(0,0,0,0.38)' },
  selectorHoraTarjeta: { width: '100%', maxWidth: 360, padding: 18, borderRadius: 20, backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde, elevation: 8 },
  scrollContenido: { flexGrow: 1, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  botonCerrar: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 20, fontWeight: 'bold', color: paleta.texto },
  filaCampos: { flexDirection: 'row', gap: 12 },
  mitad: { flex: 1 },
  label: { fontSize: 13, fontWeight: 'bold', color: paleta.textoSecundario, marginBottom: 6 },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 12, marginBottom: 14, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, borderRadius: 14 },
  selectorInvalido: { borderColor: '#dc2626' },
  errorHora: { color: '#dc2626', fontSize: 12, marginTop: -8, marginBottom: 10 },
  valorSelector: { flex: 1, fontSize: 14, color: paleta.texto },
  placeholder: { flex: 1, fontSize: 14, color: paleta.textoSecundario },
  mesTitulo: { color: paleta.texto, fontWeight: '700', fontSize: 15, textTransform: 'capitalize', textAlign: 'center', marginVertical: 8 },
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
  labelEstado: { fontSize: 13, fontWeight: 'bold', color: paleta.textoSecundario, marginTop: 4, marginBottom: 8 },
  opcionesEstado: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  opcionEstado: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: paleta.inputBorde, backgroundColor: paleta.inputFondo },
  opcionEstadoActiva: { backgroundColor: paleta.primaria, borderColor: paleta.primaria },
  textoOpcionEstado: { color: paleta.textoSecundario, fontSize: 11, textAlign: 'center', fontWeight: '600' },
  textoOpcionEstadoActivo: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
  botonGuardar: { alignItems: 'center', backgroundColor: paleta.primaria, padding: 15, borderRadius: 14, marginTop: 12 },
  textoGuardar: { color: colorTextoContraste(paleta.primaria), fontSize: 15, fontWeight: 'bold' },
  botonEliminar: { alignItems: 'center', padding: 14, marginTop: 8 },
  textoEliminar: { color: '#dc2626', fontWeight: '700' },
});
