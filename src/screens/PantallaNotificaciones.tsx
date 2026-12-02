import { TutorialObjetivo } from '../context/TutorialContext';
import TouchableHaptico from '../components/TouchableHaptico';
import React, { useContext, useMemo, useRef, useState } from 'react';
import { Alert, View, Text, StyleSheet, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CitasContext, Cita, formatearFecha } from '../context/CitasContext';
import { PacientesContext, Paciente, diasParaCumple, edadQueCumple } from '../context/PacientesContext';
import { marcaAhora, marcaTiempo, etiquetaRelativa, fechaCorta } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { obtenerEstadoConfirmacion } from '../utils/citas';
import ConfirmarModal from '../components/ConfirmarModal';

type NombreIcono = keyof typeof Ionicons.glyphMap;

interface CumpleProximo {
  paciente: Paciente;
  dias: number;
  edad: number | null;
}

export default function PantallaNotificaciones() {
  const insets = useSafeAreaInsets();
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const pagosY = useRef(0);
  const { usuarioActual } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);

  const citasContext = useContext(CitasContext);
  const pacientesContext = useContext(PacientesContext);
  if (!citasContext || !pacientesContext) throw new Error('Los contextos no están disponibles');
  const { citas, editarCita, actualizarPago } = citasContext;
  const [verPagadas, setVerPagadas] = useState(false);
  const [pagoPendiente, setPagoPendiente] = useState<Cita | null>(null);
  const [guardandoPago, setGuardandoPago] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const cobros = useMemo(() => citas
    .filter(c => (c.importeCentavos ?? 0) > 0 && c.estadoPago === (verPagadas ? 'pagada' : 'pendiente'))
    .sort((a, b) => marcaTiempo(a.fecha, a.hora).localeCompare(marcaTiempo(b.fecha, b.hora))), [citas, verPagadas]);
  const cambiarPago = async () => {
    if (!pagoPendiente || guardandoPago) return;
    setGuardandoPago(true);
    setErrorPago('');
    try {
      await actualizarPago(pagoPendiente.id, pagoPendiente.estadoPago !== 'pagada');
      setPagoPendiente(null);
    } catch (error) {
      setErrorPago(error instanceof Error ? error.message : 'No se pudo guardar el pago. Inténtalo de nuevo.');
      setPagoPendiente(null);
    } finally {
      setGuardandoPago(false);
    }
  };
  const { pacientes } = pacientesContext;
  const [accionCita, setAccionCita] = useState<{
    cita: Cita;
    estado: 'confirmada' | 'cancelada';
  } | null>(null);

  const { citasHoy, porConfirmar, cumpleanos } = useMemo(() => {
    const ahora = marcaAhora();
    const hoyStr = formatearFecha(new Date());
    const futuras = citas
      .filter(c => marcaTiempo(c.fecha, c.hora) >= ahora && obtenerEstadoConfirmacion(c) !== 'cancelada')
      .sort((a, b) => marcaTiempo(a.fecha, a.hora).localeCompare(marcaTiempo(b.fecha, b.hora)));

    const cumples: CumpleProximo[] = pacientes
      .map(p => ({ paciente: p, dias: diasParaCumple(p.fechaNacimiento), edad: edadQueCumple(p.fechaNacimiento) }))
      .filter((c): c is CumpleProximo => c.dias !== null && c.dias <= 30)
      .sort((a, b) => a.dias - b.dias);

    return {
      citasHoy: usuarioActual?.notificarCitasHoy === false ? [] : futuras.filter(c => c.fecha === hoyStr),
      porConfirmar: usuarioActual?.notificarPorConfirmar === false ? [] : futuras.filter(c => obtenerEstadoConfirmacion(c) === 'pendiente' && c.fecha !== hoyStr).slice(0, 10),
      cumpleanos: usuarioActual?.notificarCumpleanos === false ? [] : cumples,
    };
  }, [citas, pacientes, usuarioActual]);

  const abrirCita = (cita: Cita) => {
    router.push({ pathname: '/notas/[citaId]', params: { citaId: cita.id, modo: 'ver' } });
  };

  const abrirPaciente = (id: string) => {
    router.push({ pathname: '/paciente/[pacienteId]', params: { pacienteId: id } });
  };

  const actualizarEstadoCita = async () => {
    if (!accionCita) return;
    const cita = accionCita.cita;
    const { id, ...resto } = cita;
    try {
      await editarCita(id, { ...resto, estadoConfirmacion: accionCita.estado });
      setAccionCita(null);
    } catch (error) {
      Alert.alert('No se actualizó la cita', error instanceof Error ? error.message : 'Comprueba tu conexión e inténtalo de nuevo.');
    }
  };

  const textoCumple = (dias: number) => {
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Mañana';
    return `En ${dias} días`;
  };

  const renderTarjeta = (
    clave: string,
    icono: NombreIcono,
    colorIcono: string,
    colorFondo: string,
    titulo: string,
    detalle: string,
    alPresionar: () => void,
    acciones?: { texto: string; alPresionar: () => void; destructiva?: boolean }[]
  ) => (
    <TouchableHaptico key={clave} style={styles.tarjeta} onPress={alPresionar}>
      <View style={[styles.circuloIcono, { backgroundColor: colorFondo }]}>
        <Ionicons name={icono} size={20} color={colorIcono} />
      </View>
      <View style={styles.infoTarjeta}>
        <Text style={styles.tituloTarjeta}>{titulo}</Text>
        <Text style={styles.detalleTarjeta}>{detalle}</Text>
      </View>
      {acciones ? (
        <View style={styles.accionesTarjeta}>
          {acciones.map(accion => (
            <TouchableHaptico
              key={accion.texto}
              style={[styles.botonAccion, accion.destructiva && styles.botonAccionDestructivo]}
              onPress={accion.alPresionar}
            >
              <Text style={styles.textoAccion}>{accion.texto}</Text>
            </TouchableHaptico>
          ))}
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
      )}
    </TouchableHaptico>
  );

  const hayNotificaciones = usuarioActual?.notificacionesActivas !== false
    && citasHoy.length + porConfirmar.length + cumpleanos.length > 0;

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 10 }]}>
      <View style={styles.encabezado}>
        <TutorialObjetivo id="notificaciones"><Text style={styles.titulo}>Notificaciones</Text></TutorialObjetivo>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {!hayNotificaciones && !citas.some(c => c.estadoPago === 'pendiente') ? (
          <View style={styles.vacioContenedor}>
            <Ionicons name="checkmark-done-circle-outline" size={56} color={paleta.textoSecundario} />
            <Text style={styles.vacioTitulo}>Estás al día</Text>
            <Text style={styles.vacioTexto}>No tienes recordatorios pendientes.</Text>
          </View>
        ) : null}

        {citasHoy.length > 0 ? (
          <View style={styles.seccion}>
            <Text style={styles.tituloSeccion}>Citas de hoy</Text>
            {citasHoy.map(c =>
              renderTarjeta(
                `hoy-${c.id}`,
                'time-outline',
                paleta.primaria,
                paleta.suave,
                `${c.hora} hrs`,
                `${c.paciente} · ${c.tipo}`,
                () => abrirCita(c),
                [
                  ...(obtenerEstadoConfirmacion(c) === 'pendiente'
                    ? [{ texto: 'Confirmar', alPresionar: () => setAccionCita({ cita: c, estado: 'confirmada' }) }]
                    : []),
                  { texto: 'Cancelar', alPresionar: () => setAccionCita({ cita: c, estado: 'cancelada' }), destructiva: true },
                ]
              )
            )}
          </View>
        ) : null}

        {porConfirmar.length > 0 ? (
          <View style={styles.seccion}>
            <Text style={styles.tituloSeccion}>Por confirmar</Text>
            {porConfirmar.map(c =>
              renderTarjeta(
                `conf-${c.id}`,
                'alert-circle-outline',
                paleta.primaria,
                paleta.suave,
                c.paciente,
                `${etiquetaRelativa(c.fecha)}, ${c.hora} · ${c.tipo}`,
                () => abrirCita(c),
                [
                  { texto: 'Confirmar', alPresionar: () => setAccionCita({ cita: c, estado: 'confirmada' }) },
                  { texto: 'Cancelar', alPresionar: () => setAccionCita({ cita: c, estado: 'cancelada' }), destructiva: true },
                ]
              )
            )}
          </View>
        ) : null}

        <View style={styles.seccion} onLayout={e => { pagosY.current = e.nativeEvent.layout.y; }}>
          <TutorialObjetivo id="pagos" mostrar={() => scroll.current?.scrollTo({ y: pagosY.current, animated: false })}>
          <Text style={styles.tituloSeccion}>Pagos de citas</Text>
          <View style={[styles.accionesTarjeta, { marginBottom: 12 }]}>
            {[false, true].map(pagadas => (
              <TouchableHaptico key={String(pagadas)} accessibilityRole="button" accessibilityState={{ selected: verPagadas === pagadas }}
                style={[styles.botonAccion, verPagadas !== pagadas && { backgroundColor: paleta.inputFondo }]}
                onPress={() => setVerPagadas(pagadas)}>
                <Text style={[styles.textoAccion, verPagadas !== pagadas && { color: paleta.texto }]}>{pagadas ? 'Pagadas' : 'Sin pagar'}</Text>
              </TouchableHaptico>
            ))}
          </View>
          </TutorialObjetivo>
          {errorPago ? <Text accessibilityRole="alert" style={{ color: '#dc2626', marginBottom: 12 }}>{errorPago}</Text> : null}
          {cobros.length === 0 ? <Text style={styles.detalleTarjeta}>{verPagadas ? 'No hay citas pagadas.' : 'No hay citas con pagos pendientes.'}</Text> : null}
          {cobros.map(c => renderTarjeta(`pago-${c.id}`, 'wallet-outline', paleta.primaria, paleta.suave,
            c.paciente, `${etiquetaRelativa(c.fecha)}, ${c.hora} · Importe: ${((c.importeCentavos ?? 0) / 100).toFixed(2)}${obtenerEstadoConfirmacion(c) === 'cancelada' ? ' · Cancelada' : ''}`,
            () => abrirCita(c), [{ texto: verPagadas ? 'No pagada' : 'Pagada', alPresionar: () => { setErrorPago(''); setPagoPendiente(c); } }]))}
        </View>

        {cumpleanos.length > 0 ? (
          <View style={styles.seccion}>
            <Text style={styles.tituloSeccion}>Cumpleaños</Text>
            {cumpleanos.map(c =>
              renderTarjeta(
                `cumple-${c.paciente.id}`,
                'gift-outline',
                paleta.primaria,
                paleta.suave,
                c.paciente.nombre,
                `${fechaCorta(c.paciente.fechaNacimiento)} · ${textoCumple(c.dias)}`,
                () => abrirPaciente(c.paciente.id)
              )
            )}
          </View>
        ) : null}
      </ScrollView>
      <ConfirmarModal visible={pagoPendiente !== null}
        titulo={pagoPendiente?.estadoPago === 'pagada' ? '¿Marcar como no pagada?' : '¿Marcar como pagada?'}
        mensaje={pagoPendiente ? `${pagoPendiente.paciente}\n${etiquetaRelativa(pagoPendiente.fecha)}, ${pagoPendiente.hora}\nImporte: ${((pagoPendiente.importeCentavos ?? 0) / 100).toFixed(2)}` : ''}
        textoConfirmar={guardandoPago ? 'Guardando…' : 'Confirmar'}
        onCancelar={() => { if (!guardandoPago) setPagoPendiente(null); }} onConfirmar={() => { void cambiarPago(); }} />
      <Modal
        visible={accionCita !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAccionCita(null)}
      >
        <View style={styles.fondoModal}>
          <View style={styles.dialogoConfirmacion}>
            <View style={styles.iconoConfirmacion}>
              <Ionicons
                name={accionCita?.estado === 'cancelada' ? 'close-circle-outline' : 'checkmark-circle-outline'}
                size={32}
                color={accionCita?.estado === 'cancelada' ? '#dc2626' : paleta.primaria}
              />
            </View>
            <Text style={styles.tituloConfirmacion}>
              {accionCita?.estado === 'cancelada' ? '¿Cancelar esta cita?' : '¿Confirmar esta cita?'}
            </Text>
            <Text style={styles.detalleConfirmacion}>
              {accionCita
                ? `${accionCita.cita.paciente}\n${etiquetaRelativa(accionCita.cita.fecha)}, ${accionCita.cita.hora} · ${accionCita.cita.tipo}`
                : ''}
            </Text>
            <View style={styles.accionesConfirmacion}>
              <TouchableHaptico
                style={styles.botonCancelarConfirmacion}
                onPress={() => setAccionCita(null)}
                accessibilityRole="button"
              >
                <Text style={styles.textoCancelarConfirmacion}>Volver</Text>
              </TouchableHaptico>
              <TouchableHaptico
                style={[
                  styles.botonAceptarConfirmacion,
                  accionCita?.estado === 'cancelada' && styles.botonAceptarDestructivo,
                ]}
                onPress={actualizarEstadoCita}
                accessibilityRole="button"
              >
                <Text style={styles.textoAceptarConfirmacion}>
                  {accionCita?.estado === 'cancelada' ? 'Cancelar cita' : 'Confirmar'}
                </Text>
              </TouchableHaptico>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: paleta.fondo },
  encabezado: { paddingHorizontal: 20, marginBottom: 16 },
  titulo: { fontSize: 26, fontWeight: 'bold', color: paleta.texto },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  seccion: { marginBottom: 22 },
  tituloSeccion: { fontSize: 16, fontWeight: 'bold', color: paleta.texto, marginBottom: 12 },
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: paleta.tarjeta,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: paleta.inputBorde,
    shadowColor: '#000',
    shadowOpacity: 0.02,
    shadowRadius: 5,
    elevation: 1,
  },
  circuloIcono: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: paleta.borde,
  },
  infoTarjeta: { flex: 1 },
  tituloTarjeta: { fontSize: 15, fontWeight: 'bold', color: paleta.texto },
  detalleTarjeta: { fontSize: 13, color: paleta.textoSecundario, marginTop: 2 },
  accionesTarjeta: { flexDirection: 'row', gap: 6 },
  botonAccion: {
    backgroundColor: paleta.primaria,
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 12,
  },
  botonAccionDestructivo: { backgroundColor: '#dc2626' },
  textoAccion: { color: colorTextoContraste(paleta.primaria), fontSize: 12, fontWeight: 'bold' },
  fondoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  dialogoConfirmacion: { width: '100%', maxWidth: 380, backgroundColor: paleta.tarjeta, borderRadius: 22, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: paleta.borde, elevation: 8 },
  iconoConfirmacion: { width: 58, height: 58, borderRadius: 29, backgroundColor: paleta.suave, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  tituloConfirmacion: { fontSize: 19, fontWeight: 'bold', color: paleta.texto, textAlign: 'center' },
  detalleConfirmacion: { fontSize: 14, color: paleta.textoSecundario, textAlign: 'center', lineHeight: 21, marginTop: 8 },
  accionesConfirmacion: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 22 },
  botonCancelarConfirmacion: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde },
  textoCancelarConfirmacion: { color: paleta.texto, fontSize: 14, fontWeight: '600' },
  botonAceptarConfirmacion: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: paleta.primaria },
  botonAceptarDestructivo: { backgroundColor: '#dc2626' },
  textoAceptarConfirmacion: { color: colorTextoContraste(paleta.primaria), fontSize: 14, fontWeight: '700' },
  vacioContenedor: { alignItems: 'center', marginTop: 80 },
  vacioTitulo: { fontSize: 18, fontWeight: 'bold', color: paleta.textoSecundario, marginTop: 12 },
  vacioTexto: { fontSize: 14, color: paleta.textoSecundario, marginTop: 4 },
});
