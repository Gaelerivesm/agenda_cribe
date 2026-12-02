import TouchableHaptico from '../components/TouchableHaptico';
import React, { useContext, useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { CitasContext } from '../context/CitasContext';
import { PacientesContext } from '../context/PacientesContext';
import { obtenerPaleta } from '../theme/tema';
import { solicitarPermisoNotificaciones, sincronizarNotificaciones } from '../services/notificaciones';
import { reproducirHaptico } from '../utils/retroalimentacion';

export default function PantallaConfiguracionNotificaciones() {
  const { usuarioActual } = useAuth();
  if (!usuarioActual) return null;
  return <ConfiguracionNotificaciones key={usuarioActual.id} />;
}

function ConfiguracionNotificaciones() {
  const insets = useSafeAreaInsets();
  const { usuarioActual, actualizarPreferenciasNotificaciones } = useAuth();
  const citas = useContext(CitasContext);
  const pacientes = useContext(PacientesContext);
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const [activas, setActivas] = useState(usuarioActual?.notificacionesActivas ?? true);
  const [citasHoy, setCitasHoy] = useState(usuarioActual?.notificarCitasHoy ?? true);
  const [porConfirmar, setPorConfirmar] = useState(usuarioActual?.notificarPorConfirmar ?? true);
  const [cumpleanos, setCumpleanos] = useState(usuarioActual?.notificarCumpleanos ?? true);
  const [aviso, setAviso] = useState('');

  const guardar = async () => {
    setAviso('');
    if (activas && Platform.OS !== 'web') {
      const permitido = await solicitarPermisoNotificaciones();
      if (!permitido) {
        setAviso('Activa las notificaciones en los ajustes del teléfono para guardar estas preferencias.');
        Alert.alert('Permiso necesario', 'Activa las notificaciones en los ajustes del teléfono.');
        return;
      }
    }
    const guardado = await actualizarPreferenciasNotificaciones({ activas, citasHoy, porConfirmar, cumpleanos });
    if (!guardado) {
      setAviso('No se pudieron guardar las preferencias.');
      Alert.alert('No se guardó', 'No se pudieron guardar las preferencias.');
      return;
    }
    if (citas && pacientes) {
      await sincronizarNotificaciones(citas.citas, pacientes.pacientes, {
        activas, citasHoy, porConfirmar, cumpleanos,
      });
    }
    setAviso(Platform.OS === 'web' && activas ? 'Preferencias guardadas. Los avisos del sistema están disponibles en la app móvil.' : 'Preferencias guardadas.');
    Alert.alert('Preferencias guardadas', activas ? 'Las notificaciones se actualizaron.' : 'Las notificaciones quedaron desactivadas.');
  };

  const opcion = (icono: React.ComponentProps<typeof Ionicons>['name'], titulo: string, descripcion: string, valor: boolean, cambiar: (valor: boolean) => void) => (
    <View style={styles.opcion}>
      <Ionicons name={icono} size={21} color={paleta.primaria} />
      <View style={styles.infoOpcion}>
        <Text style={styles.tituloOpcion}>{titulo}</Text>
        <Text style={styles.descripcionOpcion}>{descripcion}</Text>
      </View>
      <Switch value={valor} onValueChange={nuevoValor => { reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja'); cambiar(nuevoValor); }} trackColor={{ false: paleta.inputBorde, true: paleta.primaria }} thumbColor="#ffffff" />
    </View>
  );

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 10 }]}>
      <View style={styles.encabezado}>
        <TouchableHaptico style={styles.botonIcono} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/perfil')}><Ionicons name="chevron-back" size={24} color={paleta.texto} /></TouchableHaptico>
        <Text style={styles.titulo}>Notificaciones</Text>
        <View style={styles.botonIcono} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {aviso ? <Text accessibilityRole="alert" style={{ color: paleta.texto, marginBottom: 12 }}>{aviso}</Text> : null}
        <View style={styles.tarjeta}>
          {opcion('notifications-outline', 'Activar notificaciones', 'Permite recordatorios dentro de la aplicación y del sistema', activas, setActivas)}
          {opcion('time-outline', 'Citas de hoy', 'Recordatorios para las citas programadas hoy', citasHoy, setCitasHoy)}
          {opcion('alert-circle-outline', 'Citas por confirmar', 'Avisos para citas que aún no están confirmadas', porConfirmar, setPorConfirmar)}
          {opcion('gift-outline', 'Cumpleaños', 'Recordatorio de cumpleaños de pacientes', cumpleanos, setCumpleanos)}
        </View>
        <TouchableHaptico style={[styles.botonGuardar, !activas && styles.botonGuardadoDesactivado]} onPress={() => { void guardar(); }}>
          <Text style={styles.textoGuardar}>Guardar preferencias</Text>
        </TouchableHaptico>
      </ScrollView>
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: paleta.fondo },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 16 },
  botonIcono: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 18, fontWeight: '700', color: paleta.texto },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  tarjeta: { backgroundColor: paleta.tarjeta, borderRadius: 20, borderWidth: 1, borderColor: paleta.borde, paddingHorizontal: 16 },
  opcion: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: paleta.inputBorde },
  infoOpcion: { flex: 1 },
  tituloOpcion: { color: paleta.texto, fontSize: 14, fontWeight: '700' },
  descripcionOpcion: { color: paleta.textoSecundario, fontSize: 12, marginTop: 3 },
  botonGuardar: { height: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.primaria, borderRadius: 16, marginTop: 20 },
  botonGuardadoDesactivado: { opacity: 0.75 },
  textoGuardar: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
});
