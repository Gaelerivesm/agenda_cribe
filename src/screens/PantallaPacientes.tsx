import React, { useContext, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CitasContext, Cita, formatearFecha } from '../context/CitasContext';
import { PacientesContext, Paciente } from '../context/PacientesContext';
import FormularioPaciente from '../components/Formulariopaciente';
import AgendarCitaModal from '../components/AgendarCitaModal';
import BotonAccionesRapidas from '../components/BotonAccionesRapidas';
import { normalizarNombre, iniciales, marcaAhora, marcaTiempo, etiquetaRelativa } from '../utils/utilidades';
import { useAuth } from '../context/AuthContext';
import { obtenerPaleta } from '../theme/tema';

export default function PantallaPacientes() {
  const insets = useSafeAreaInsets();
  const { usuarioActual } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);

  const citasContext = useContext(CitasContext);
  const pacientesContext = useContext(PacientesContext);
  if (!citasContext || !pacientesContext) throw new Error('Los contextos no están disponibles');
  const { citas } = citasContext;
  const { pacientes, agregarPaciente } = pacientesContext;

  const [busqueda, setBusqueda] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [modalCitaVisible, setModalCitaVisible] = useState(false);
  const [mostrarArchivados, setMostrarArchivados] = useState(false);

  const proximaCitaPorPaciente = useMemo(() => {
    const ahora = marcaAhora();
    const mapa: Record<string, Cita> = {};
    citas
      .filter(c => marcaTiempo(c.fecha, c.hora) >= ahora)
      .sort((a, b) => marcaTiempo(a.fecha, a.hora).localeCompare(marcaTiempo(b.fecha, b.hora)))
      .forEach(c => {
        const clave = c.pacienteId ?? normalizarNombre(c.paciente);
        if (!mapa[clave]) mapa[clave] = c;
      });
    return mapa;
  }, [citas]);

  const lista = useMemo(() => {
    const termino = normalizarNombre(busqueda);
    return pacientes
      .filter(p => Boolean(p.archivado) === mostrarArchivados)
      .filter(p => normalizarNombre(p.nombre).includes(termino))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [pacientes, busqueda, mostrarArchivados]);

  const renderPaciente = ({ item }: { item: Paciente }) => {
    const proxima = proximaCitaPorPaciente[item.id] ?? proximaCitaPorPaciente[normalizarNombre(item.nombre)];
    return (
      <TouchableOpacity
        style={styles.tarjeta}
        onPress={() => router.push({ pathname: '/paciente/[pacienteId]', params: { pacienteId: item.id } })}
      >
        <View style={styles.avatar}>
          <Text style={styles.textoAvatar}>{iniciales(item.nombre)}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.nombre}>{item.nombre}</Text>
          <Text style={proxima ? styles.proxima : styles.sinProxima}>
            {proxima ? `Próxima: ${etiquetaRelativa(proxima.fecha)} ${proxima.hora}` : 'Sin citas próximas'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={paleta.textoSecundario} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 10 }]}>
      <View style={styles.encabezado}>
        <Text style={styles.titulo}>Pacientes</Text>
        <Text style={styles.contador}>{busqueda.trim() ? `${lista.length} resultados` : `${pacientes.filter(p => Boolean(p.archivado) === mostrarArchivados).length} ${mostrarArchivados ? 'archivados' : 'en total'}`}</Text>
      </View>

      <View style={styles.filtroArchivados}>
        <TouchableOpacity style={[styles.botonFiltro, !mostrarArchivados && styles.botonFiltroActivo]} onPress={() => setMostrarArchivados(false)} accessibilityRole="button" accessibilityState={{ selected: !mostrarArchivados }}>
          <Text style={[styles.textoFiltro, !mostrarArchivados && styles.textoFiltroActivo]}>Activos</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.botonFiltro, mostrarArchivados && styles.botonFiltroActivo]} onPress={() => setMostrarArchivados(true)} accessibilityRole="button" accessibilityState={{ selected: mostrarArchivados }}>
          <Text style={[styles.textoFiltro, mostrarArchivados && styles.textoFiltroActivo]}>Archivados</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={styles.areaLista} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.buscador}>
          <Ionicons name="search" size={18} color={paleta.textoSecundario} />
          <TextInput
            style={styles.inputBusqueda}
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar paciente"
            placeholderTextColor={paleta.textoSecundario}
            autoCorrect={false}
          />
          {busqueda.length > 0 ? (
            <TouchableOpacity onPress={() => setBusqueda('')}>
              <Ionicons name="close-circle" size={18} color={paleta.textoSecundario} />
            </TouchableOpacity>
          ) : null}
        </View>

        <FlatList
          data={lista}
          keyExtractor={item => item.id}
          renderItem={renderPaciente}
          contentContainerStyle={styles.lista}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.vacio}>
              {busqueda.length > 0 ? 'No se encontraron pacientes.' : mostrarArchivados ? 'No hay pacientes archivados.' : 'Aún no tienes pacientes registrados.'}
            </Text>
          }
        />
      </KeyboardAvoidingView>

      <BotonAccionesRapidas paleta={paleta} intensidadHaptica={usuarioActual?.intensidadHaptica ?? 'baja'} style={styles.botonFlotante} onPress={() => setModalVisible(true)} onAgregarCita={() => setModalCitaVisible(true)} onAgregarPaciente={() => setModalVisible(true)} />

      <FormularioPaciente
        visible={modalVisible}
        onCerrar={() => setModalVisible(false)}
        onGuardar={datos => {
          agregarPaciente(datos);
          setModalVisible(false);
        }}
      />
      <AgendarCitaModal visible={modalCitaVisible} fechaInicial={formatearFecha(new Date())} onCerrar={() => setModalCitaVisible(false)} />
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: paleta.fondo },
  areaLista: { flex: 1 },
  encabezado: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  titulo: { fontSize: 26, fontWeight: 'bold', color: paleta.texto },
  contador: { fontSize: 13, color: paleta.textoSecundario, fontWeight: '500' },
  filtroArchivados: { flexDirection: 'row', backgroundColor: paleta.inputFondo, borderRadius: 14, padding: 3, marginHorizontal: 20, marginBottom: 12 },
  botonFiltro: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 42, borderRadius: 11 },
  botonFiltroActivo: { backgroundColor: paleta.tarjeta, elevation: 2 },
  textoFiltro: { color: paleta.textoSecundario, fontSize: 13, fontWeight: '600' },
  textoFiltroActivo: { color: paleta.primaria, fontWeight: '700' },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: paleta.tarjeta,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: paleta.inputBorde,
    height: 48,
  },
  inputBusqueda: { flex: 1, fontSize: 14, color: paleta.texto },
  lista: { paddingHorizontal: 20, paddingBottom: 110 },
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
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: paleta.suave,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: paleta.borde,
  },
  textoAvatar: { fontSize: 15, fontWeight: 'bold', color: paleta.primaria },
  info: { flex: 1 },
  nombre: { fontSize: 16, fontWeight: 'bold', color: paleta.texto },
  proxima: { fontSize: 13, color: paleta.primaria, marginTop: 2, fontWeight: '500' },
  sinProxima: { fontSize: 13, color: paleta.textoSecundario, marginTop: 2 },
  vacio: { textAlign: 'center', color: paleta.textoSecundario, marginTop: 40, fontSize: 14 },
  botonFlotante: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    backgroundColor: paleta.primaria,
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: paleta.primaria,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
