import TouchableHaptico from '../components/TouchableHaptico';
import React, { useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Alert, Modal, TextInput, ScrollView, Pressable, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { iniciales, formatearTelefono10, validarCorreo } from '../utils/utilidades';
import ModalPaletas from '../components/ModalPaletas';
import ConfirmarModal from '../components/ConfirmarModal';
import { TutorialObjetivo, useTutorial } from '../context/TutorialContext';
import { colorTextoContraste, obtenerPaleta, Apariencia } from '../theme/tema';
import SelectorEspecialidad from '../components/SelectorEspecialidad';
import { router } from 'expo-router';

interface PantallaPerfilProps {
  onCerrarSesion?: () => void;
}

export default function PantallaPerfil({ onCerrarSesion }: PantallaPerfilProps) {
  const insets = useSafeAreaInsets();
  const { usuarioActual, cerrarSesion, actualizarPerfil, actualizarApariencia, actualizarFotoPerfil, actualizarIntensidadHaptica } = useAuth();

  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const { iniciar } = useTutorial();
  const scroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const privacidadY = useRef(0);
  const [modalPaletasVisible, setModalPaletasVisible] = useState(false);
  const [modalFotoVisible, setModalFotoVisible] = useState(false);
  const [confirmacion, setConfirmacion] = useState<'cerrarSesion' | 'quitarFoto' | null>(null);
  const [aspectoExpandido, setAspectoExpandido] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState(usuarioActual?.nombre || '');
  const [nuevaEspecialidad, setNuevaEspecialidad] = useState(usuarioActual?.especialidad || '');
  const [nuevoCorreo, setNuevoCorreo] = useState(usuarioActual?.correo || '');
  const [nuevoTelefono, setNuevoTelefono] = useState((usuarioActual?.telefono || '').replace(/\D/g, '').slice(0, 10));

  const manejarCierreSesion = () => {
    setConfirmacion('cerrarSesion');
  };

  const ejecutarCierreSesion = () => {
    setConfirmacion(null);
    if (onCerrarSesion) {
      onCerrarSesion();
    } else {
      void cerrarSesion().then(() => router.replace('/login')).catch(error => {
        Alert.alert('No se pudo cerrar sesión', error instanceof Error ? error.message : 'Comprueba tu conexión e inténtalo de nuevo.');
      });
    }
  };

  const guardarCambios = () => {
    if (!nuevoNombre.trim()) {
      Alert.alert('Nombre vacío', 'Por favor ingresa un nombre válido.');
      return;
    }
    const validacionCorreo = validarCorreo(nuevoCorreo);
    if (!validacionCorreo.valido) {
      Alert.alert('Correo inválido', validacionCorreo.error);
      return;
    }
    const telefono = nuevoTelefono.replace(/\D/g, '');
    if (!/^\d{10}$/.test(telefono)) {
      Alert.alert('Teléfono inválido', 'Ingresa un teléfono de 10 dígitos.');
      return;
    }
    void actualizarPerfil(nuevoNombre, nuevaEspecialidad, nuevoCorreo, telefono).then(guardado => {
      if (!guardado) { Alert.alert('No se guardó', 'No se pudieron guardar los cambios. Inténtalo de nuevo.'); return; }
      setModalEditarVisible(false);
      const cambioCorreo = nuevoCorreo.trim().toLocaleLowerCase('es') !== usuarioActual?.correo.toLocaleLowerCase();
      Alert.alert('Éxito', cambioCorreo
        ? 'Información actualizada. Si cambiaste el correo, confirma el enlace enviado a la nueva dirección.'
        : 'Información de perfil actualizada correctamente.');
    });
  };

  const guardarFotoSeleccionada = async (seleccion: ImagePicker.ImagePickerResult) => {
    if (seleccion.canceled || !seleccion.assets[0]) return;
    const asset = seleccion.assets[0];
    const guardado = await actualizarFotoPerfil({
      uri: asset.uri,
      base64: asset.base64,
      mimeType: asset.mimeType,
    });
    Alert.alert(guardado ? 'Foto actualizada' : 'No se guardó', guardado ? 'La foto de perfil se guardó en tu cuenta.' : 'No se pudo guardar la foto en Supabase. Inténtalo de nuevo.');
  };

  const seleccionarFotoGaleria = async () => {
    setModalFotoVisible(false);
    try {
      const seleccion = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.75, base64: true });
      await guardarFotoSeleccionada(seleccion);
    } catch {
      Alert.alert('No se pudo abrir la galería', 'Inténtalo de nuevo.');
    }
  };

  const tomarFoto = async () => {
    setModalFotoVisible(false);
    try {
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      if (!permiso.granted) { Alert.alert('Permiso necesario', 'Permite el acceso a la cámara para tomar una foto de perfil.'); return; }
      const seleccion = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.75, base64: true });
      await guardarFotoSeleccionada(seleccion);
    } catch {
      Alert.alert('No se pudo abrir la cámara', 'Inténtalo de nuevo.');
    }
  };

  const quitarFoto = () => {
    setModalFotoVisible(false);
    setConfirmacion('quitarFoto');
  };

  const ejecutarQuitarFoto = () => {
    setConfirmacion(null);
    void actualizarFotoPerfil(null).then(guardado => {
      if (!guardado) Alert.alert('No se guardó', 'No se pudo quitar la foto. Inténtalo de nuevo.');
    });
  };

  const cambiarApariencia = async (valor: Apariencia) => {
    if (!await actualizarApariencia(valor)) Alert.alert('No se guardó', 'No se pudo guardar el aspecto seleccionado.');
  };

  const inicialesDoc = usuarioActual?.nombre ? iniciales(usuarioActual.nombre) : 'DR';
  const apariencia = usuarioActual?.apariencia ?? 'sistema';
  const esOscuro = usuarioActual?.modoOscuro === true;
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);

  return (
    <View style={[styles.contenedor, { paddingTop: insets.top + 10 }]}>
      <Text style={styles.titulo}>Mi Perfil</Text>

      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Tarjeta de perfil con avatar grande */}
        <TutorialObjetivo id="perfil" mostrar={() => scroll.current?.scrollTo({ y: 0, animated: false })}><View style={styles.tarjetaPerfil}>
          <TouchableHaptico onPress={() => setModalFotoVisible(true)} accessibilityRole="button" accessibilityLabel="Cambiar foto de perfil" style={[styles.avatarGrande, { backgroundColor: paleta.suave, borderColor: paleta.borde }]}>
            {usuarioActual?.fotoPerfil ? <Image source={{ uri: usuarioActual.fotoPerfil }} style={styles.fotoPerfil} /> : <Text style={[styles.textoAvatarGrande, { color: paleta.primaria }]}>{inicialesDoc}</Text>}
            <View style={styles.badgeCambiarFoto}><Ionicons name="camera" size={13} color={colorTextoContraste(paleta.primaria)} /></View>
          </TouchableHaptico>
          <Text style={styles.nombreDoctor}>{usuarioActual?.nombre || 'Profesional de la salud'}</Text>
          <Text style={styles.especialidadDoctor}>{usuarioActual?.especialidad || 'Especialidad no registrada'}</Text>
          {usuarioActual?.correo ? <Text style={styles.correoDoctor}>{usuarioActual.correo}</Text> : null}
          {usuarioActual?.telefono ? <Text style={styles.correoDoctor}>{formatearTelefono10(usuarioActual.telefono)}</Text> : null}
        </View>

        </TutorialObjetivo>
        {/* Selector de aspecto */}
        <View style={styles.seccionAspecto}>
          <TouchableHaptico style={styles.botonAspectoSeccion} onPress={() => setAspectoExpandido(expandido => !expandido)} accessibilityRole="button" accessibilityState={{ expanded: aspectoExpandido }}>
            <View style={styles.filaAspectoSeccion}>
              <Ionicons name="color-palette-outline" size={20} color={paleta.primaria} />
              <View style={styles.infoAspectoSeccion}>
                <Text style={styles.textoAspectoSeccion}>Aspecto</Text>
                <Text style={styles.descripcionAspectoSeccion}>Tema y color de la interfaz</Text>
              </View>
            </View>
            <Ionicons name={aspectoExpandido ? 'chevron-up' : 'chevron-down'} size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>
          {aspectoExpandido ? (
          <View style={styles.tarjetaAspecto}>
            <View style={styles.filaAspecto}>
              <View style={styles.infoAspecto}>
              <Ionicons name={apariencia === 'sistema' ? 'phone-portrait-outline' : apariencia === 'beige' ? 'contrast-outline' : esOscuro ? 'moon-outline' : 'sunny-outline'} size={21} color={paleta.primaria} />
                <View style={styles.textosAspecto}>
                  <Text style={styles.nombreModo}>{apariencia === 'sistema' ? 'Apariencia del sistema' : apariencia === 'beige' ? 'Tema beige' : esOscuro ? 'Tema oscuro' : 'Tema claro'}</Text>
                  <Text style={styles.descripcionModo}>Se adapta al teléfono o elige un tema fijo</Text>
                </View>
              </View>
            </View>
            <View style={styles.opcionesApariencia}>
              {([
                ['sistema', 'Sistema'], ['claro', 'Blanco'], ['oscuro', 'Negro'], ['beige', 'Beige'],
              ] as [Apariencia, string][]).map(([valor, etiqueta]) => (
                <TouchableHaptico key={valor} style={[styles.botonApariencia, apariencia === valor && styles.aparienciaActiva]} onPress={() => { void cambiarApariencia(valor); }}>
                  <Text style={[styles.textoApariencia, apariencia === valor && styles.textoAparienciaActiva]}>{etiqueta}</Text>
                </TouchableHaptico>
              ))}
            </View>
            <TouchableHaptico style={styles.botonColorAspecto} onPress={() => setModalPaletasVisible(true)} accessibilityRole="button">
              <Ionicons name="color-palette-outline" size={18} color={paleta.primaria} />
              <Text style={styles.textoColorAspecto}>Color de interfaz</Text>
              <Ionicons name="chevron-forward" size={17} color={paleta.textoSecundario} />
            </TouchableHaptico>
          </View>
          ) : null}
        </View>

        {/* Menú de opciones */}
        <TutorialObjetivo id="menu-perfil" onLayout={e => { privacidadY.current = e.nativeEvent.layout.y; }}><View style={styles.menuOpciones}>
          <TouchableHaptico
            style={styles.opcionItem}
            onPress={() => {
              setNuevoNombre(usuarioActual?.nombre || '');
              setNuevaEspecialidad(usuarioActual?.especialidad || '');
              setNuevoCorreo(usuarioActual?.correo || '');
              setNuevoTelefono((usuarioActual?.telefono || '').replace(/\D/g, '').slice(0, 10));
              setModalEditarVisible(true);
            }}
          >
            <View style={styles.filaOpcion}>
              <Ionicons name="person-outline" size={20} color={paleta.textoSecundario} style={styles.iconoOpcion} />
              <Text style={styles.textoOpcion}>Editar información personal</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>

          <TouchableHaptico
            style={styles.opcionItem}
            onPress={() => router.push('/configuracion-notificaciones')}
          >
            <View style={styles.filaOpcion}>
              <Ionicons name="notifications-outline" size={20} color={paleta.textoSecundario} style={styles.iconoOpcion} />
              <Text style={styles.textoOpcion}>Configuración de notificaciones</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>

          <TouchableHaptico
            style={styles.opcionItem}
            onPress={() => router.push('/seguridad')}
          >
            <View style={styles.filaOpcion}>
              <Ionicons name="lock-closed-outline" size={20} color={paleta.textoSecundario} style={styles.iconoOpcion} />
              <TutorialObjetivo id="privacidad" mostrar={() => scroll.current?.scrollTo({ y: privacidadY.current, animated: false })}><Text style={styles.textoOpcion}>Seguridad y privacidad</Text></TutorialObjetivo>
            </View>
            <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>

          <TouchableHaptico style={styles.opcionItem} onPress={() => iniciar()} accessibilityRole="button">
            <View style={styles.filaOpcion}>
              <Ionicons name="school-outline" size={20} color={paleta.textoSecundario} style={styles.iconoOpcion} />
              <Text style={styles.textoOpcion}>Volver a ver el tutorial</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>

          <TouchableHaptico
            style={[styles.opcionItem, styles.opcionItemUltima]}
            onPress={() =>
              Alert.alert('Ayuda y soporte', 'Agenda Cribe v1.0.0 · Diseñada para profesionales de la salud.')
            }
          >
            <View style={styles.filaOpcion}>
              <Ionicons name="help-circle-outline" size={20} color={paleta.textoSecundario} style={styles.iconoOpcion} />
              <Text style={styles.textoOpcion}>Ayuda y soporte</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={paleta.textoSecundario} />
          </TouchableHaptico>
        </View>

        </TutorialObjetivo>
        <View style={styles.seccionHaptica}>
          <Text style={styles.etiquetaSeccion}>RETROALIMENTACIÓN HÁPTICA</Text>
          <View style={styles.tarjetaHaptica}>
            <View style={styles.encabezadoHaptica}>
              <Ionicons name="phone-portrait-outline" size={20} color={paleta.primaria} />
              <View style={styles.infoHaptica}>
                <Text style={styles.textoOpcion}>Intensidad de vibración</Text>
                <Text style={styles.descripcionHaptica}>El teléfono vibra al seleccionar cada nivel.</Text>
              </View>
            </View>
            <View style={styles.opcionesHapticas}>
              {([['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['desactivada', 'No']] as const).map(([valor, etiqueta]) => (
                <TouchableHaptico
                  key={valor}
                  style={[styles.botonHaptico, (usuarioActual?.intensidadHaptica ?? 'baja') === valor && styles.botonHapticoActivo]}
                  intensidadHaptica={valor}
                  onPress={() => {
                    void actualizarIntensidadHaptica(valor).then(ok => {
                      if (!ok) Alert.alert('No se guardó', 'No se pudo guardar la intensidad háptica.');
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: (usuarioActual?.intensidadHaptica ?? 'baja') === valor }}
                >
                  <Text style={[styles.textoHaptico, (usuarioActual?.intensidadHaptica ?? 'baja') === valor && styles.textoHapticoActivo]}>{etiqueta}</Text>
                </TouchableHaptico>
              ))}
            </View>
          </View>
        </View>

        {/* Botón de Cerrar Sesión */}
        <TouchableHaptico style={styles.botonCerrarSesion} onPress={manejarCierreSesion}>
          <Ionicons name="log-out-outline" size={20} color={paleta.primaria} style={styles.iconoLogout} />
          <Text style={styles.textoCerrarSesion}>Cerrar sesión</Text>
        </TouchableHaptico>
      </ScrollView>

      <Modal visible={modalFotoVisible} transparent animationType="fade" onRequestClose={() => setModalFotoVisible(false)}>
        <View style={styles.modalFondo}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalFotoVisible(false)} />
          <View style={styles.modalFotoTarjeta}>
            <Text style={styles.modalTitulo}>Foto de perfil</Text>
            <Text style={styles.modalSubtitulo}>Elige una imagen y ajusta el recorte cuadrado.</Text>
            <TouchableHaptico style={styles.opcionFoto} onPress={() => { void seleccionarFotoGaleria(); }} accessibilityRole="button">
              <Ionicons name="images-outline" size={20} color={paleta.primaria} />
              <Text style={styles.textoOpcionFoto}>Elegir de galería o cambiar recorte</Text>
            </TouchableHaptico>
            <TouchableHaptico style={styles.opcionFoto} onPress={() => { void tomarFoto(); }} accessibilityRole="button">
              <Ionicons name="camera-outline" size={20} color={paleta.primaria} />
              <Text style={styles.textoOpcionFoto}>Tomar foto</Text>
            </TouchableHaptico>
            {usuarioActual?.fotoPerfil ? (
              <TouchableHaptico style={styles.opcionFoto} onPress={quitarFoto} accessibilityRole="button">
                <Ionicons name="trash-outline" size={20} color="#dc2626" />
                <Text style={styles.textoQuitarFoto}>Quitar foto</Text>
              </TouchableHaptico>
            ) : null}
            <TouchableHaptico style={styles.botonCerrarFoto} onPress={() => setModalFotoVisible(false)}>
              <Text style={styles.textoModalCancelar}>Cancelar</Text>
            </TouchableHaptico>
          </View>
        </View>
      </Modal>

      {/* Modal para editar información personal */}
      <Modal visible={modalEditarVisible} transparent animationType="fade" onRequestClose={() => setModalEditarVisible(false)}>
        <KeyboardAvoidingView style={styles.modalFondo} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalEditarVisible(false)} />
          <Pressable style={styles.modalTarjeta} onPress={evento => evento.stopPropagation()}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
                <View style={styles.modalEncabezado}>
                  <Text style={styles.modalTitulo}>Editar información</Text>
                  <TouchableHaptico onPress={() => setModalEditarVisible(false)} accessibilityLabel="Cerrar ventana">
                    <Ionicons name="close" size={22} color={paleta.textoSecundario} />
                  </TouchableHaptico>
                </View>
                <Text style={styles.modalSubtitulo}>Actualiza tus datos profesionales:</Text>

                <Text style={styles.labelModal}>Nombre completo *:</Text>
                <TextInput
                  style={styles.inputModal}
                  value={nuevoNombre}
                  onChangeText={setNuevoNombre}
                  placeholder="Ej. Dr. Alejandro Ruiz"
                  placeholderTextColor={paleta.textoSecundario}
                />

                <Text style={styles.labelModal}>Especialidad:</Text>
                <SelectorEspecialidad value={nuevaEspecialidad} onChange={setNuevaEspecialidad} paleta={paleta} />

                <Text style={styles.labelModal}>Correo electrónico:</Text>
                <TextInput
                  style={styles.inputModal}
                  value={nuevoCorreo}
                  onChangeText={setNuevoCorreo}
                  placeholder="correo@ejemplo.com"
                  placeholderTextColor={paleta.textoSecundario}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.labelModal}>Teléfono:</Text>
                <TextInput
                  style={styles.inputModal}
                  value={nuevoTelefono}
                  onChangeText={valor => setNuevoTelefono(valor.replace(/\D/g, '').slice(0, 10))}
                  placeholder="1234567890"
                  placeholderTextColor={paleta.textoSecundario}
                  keyboardType="phone-pad"
                  maxLength={10}
                />

                <View style={styles.filaModalBotones}>
                  <TouchableHaptico
                    style={styles.botonModalCancelar}
                    onPress={() => setModalEditarVisible(false)}
                  >
                    <Text style={styles.textoModalCancelar}>Cancelar</Text>
                  </TouchableHaptico>
                  <TouchableHaptico style={styles.botonModalGuardar} onPress={guardarCambios}>
                    <Text style={styles.textoModalGuardar}>Guardar</Text>
                  </TouchableHaptico>
                </View>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
      <ModalPaletas visible={modalPaletasVisible} onCerrar={() => setModalPaletasVisible(false)} />
      <ConfirmarModal
        visible={confirmacion !== null}
        titulo={confirmacion === 'quitarFoto' ? 'Quitar foto de perfil' : 'Cerrar sesión'}
        mensaje={confirmacion === 'quitarFoto'
          ? 'Se quitará la foto de tu cuenta y se mostrarán tus iniciales.'
          : '¿Estás seguro de que deseas cerrar sesión?'}
        textoConfirmar={confirmacion === 'quitarFoto' ? 'Quitar foto' : 'Cerrar sesión'}
        destructivo
        onCancelar={() => setConfirmacion(null)}
        onConfirmar={confirmacion === 'quitarFoto' ? ejecutarQuitarFoto : ejecutarCierreSesion}
      />
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: paleta.fondo, paddingHorizontal: 20 },
  titulo: { fontSize: 24, fontWeight: 'bold', color: paleta.texto, textAlign: 'center', marginBottom: 20 },
  scroll: { paddingBottom: 40 },
  tarjetaPerfil: {
    backgroundColor: paleta.tarjeta,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: paleta.borde,
    shadowColor: '#000',
    shadowOpacity: paleta.esOscuro ? 0.25 : 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  avatarGrande: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: paleta.suave,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: paleta.borde,
  },
  textoAvatarGrande: {
    fontSize: 28,
    fontWeight: 'bold',
    color: paleta.primaria,
  },
  fotoPerfil: { width: 80, height: 80, borderRadius: 40 },
  badgeCambiarFoto: { position: 'absolute', right: -2, bottom: 0, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.primaria, borderWidth: 2, borderColor: paleta.tarjeta },
  nombreDoctor: { fontSize: 20, fontWeight: 'bold', color: paleta.texto },
  especialidadDoctor: { fontSize: 13, color: paleta.textoSecundario, marginTop: 4 },
  correoDoctor: { fontSize: 12, color: paleta.textoSecundario, marginTop: 2 },

  seccionAspecto: {
    marginBottom: 20,
  },
  etiquetaSeccion: {
    fontSize: 12,
    fontWeight: '700',
    color: paleta.textoSecundario,
    marginBottom: 8,
    paddingHorizontal: 4,
    letterSpacing: 0.8,
  },
  botonAspectoSeccion: { minHeight: 66, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde, borderRadius: 18, marginBottom: 8 },
  filaAspectoSeccion: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoAspectoSeccion: { gap: 2 },
  textoAspectoSeccion: { color: paleta.texto, fontSize: 15, fontWeight: '700' },
  descripcionAspectoSeccion: { color: paleta.textoSecundario, fontSize: 12 },
  tarjetaAspecto: {
    backgroundColor: paleta.tarjeta,
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: paleta.borde,
    shadowColor: '#000',
    shadowOpacity: paleta.esOscuro ? 0.2 : 0.02,
    shadowRadius: 5,
    elevation: 1,
  },
  filaAspecto: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  opcionesApariencia: { flexDirection: 'row', gap: 6, marginTop: 16 },
  botonApariencia: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde },
  aparienciaActiva: { backgroundColor: paleta.primaria, borderColor: paleta.primaria },
  textoApariencia: { color: paleta.textoSecundario, fontSize: 11, fontWeight: '600' },
  textoAparienciaActiva: { color: colorTextoContraste(paleta.primaria) },
  botonColorAspecto: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: paleta.inputBorde, marginTop: 16, paddingTop: 10 },
  textoColorAspecto: { flex: 1, color: paleta.texto, fontSize: 14, fontWeight: '600' },
  infoAspecto: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  textosAspecto: { flex: 1 },
  nombreModo: { fontSize: 14, fontWeight: '700', color: paleta.texto },
  descripcionModo: { fontSize: 12, color: paleta.textoSecundario, marginTop: 3 },

  menuOpciones: {
    backgroundColor: paleta.tarjeta,
    borderRadius: 20,
    paddingHorizontal: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: paleta.borde,
    shadowColor: '#000',
    shadowOpacity: paleta.esOscuro ? 0.2 : 0.02,
    shadowRadius: 5,
    elevation: 1,
  },
  opcionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: paleta.borde,
  },
  opcionItemUltima: {
    borderBottomWidth: 0,
  },
  filaOpcion: { flexDirection: 'row', alignItems: 'center' },
  iconoOpcion: { marginRight: 14 },
  textoOpcion: { fontSize: 14, color: paleta.texto, fontWeight: '500' },
  seccionHaptica: { marginBottom: 20 },
  tarjetaHaptica: { backgroundColor: paleta.tarjeta, borderRadius: 18, borderWidth: 1, borderColor: paleta.borde, padding: 16 },
  encabezadoHaptica: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoHaptica: { flex: 1 },
  descripcionHaptica: { color: paleta.textoSecundario, fontSize: 12, marginTop: 3 },
  opcionesHapticas: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  botonHaptico: { alignItems: 'center', justifyContent: 'center', minWidth: 48, paddingHorizontal: 8, paddingVertical: 7, borderRadius: 9, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde },
  botonHapticoActivo: { backgroundColor: paleta.primaria, borderColor: paleta.primaria },
  textoHaptico: { color: paleta.textoSecundario, fontSize: 11, fontWeight: '600' },
  textoHapticoActivo: { color: colorTextoContraste(paleta.primaria) },

  botonCerrarSesion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: paleta.suave,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: paleta.borde,
  },
  iconoLogout: {
    marginRight: 8,
  },
  textoCerrarSesion: {
    color: paleta.primaria,
    fontWeight: 'bold',
    fontSize: 15,
  },

  modalFondo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalTarjeta: {
    backgroundColor: paleta.tarjeta,
    borderRadius: 20,
    padding: 22,
    width: '100%',
    maxWidth: 340,
    maxHeight: '90%',
    borderWidth: 1,
    borderColor: paleta.borde,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  modalFotoTarjeta: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: paleta.tarjeta,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: paleta.borde,
  },
  opcionFoto: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, borderRadius: 12 },
  textoOpcionFoto: { color: paleta.texto, fontSize: 15, fontWeight: '600' },
  textoQuitarFoto: { color: '#dc2626', fontSize: 15, fontWeight: '600' },
  botonCerrarFoto: { alignSelf: 'flex-end', paddingVertical: 10, paddingHorizontal: 14, marginTop: 6 },
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: paleta.texto,
    marginBottom: 4,
  },
  modalEncabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalSubtitulo: {
    fontSize: 13,
    color: paleta.textoSecundario,
    marginBottom: 14,
  },
  labelModal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: paleta.texto,
    marginBottom: 4,
  },
  inputModal: {
    backgroundColor: paleta.inputFondo,
    borderWidth: 1,
    borderColor: paleta.inputBorde,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: paleta.texto,
    fontSize: 14,
    marginBottom: 14,
  },
  filaModalBotones: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  botonModalCancelar: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  textoModalCancelar: {
    color: paleta.textoSecundario,
    fontWeight: '600',
  },
  botonModalGuardar: {
    backgroundColor: paleta.primaria,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  textoModalGuardar: {
    color: colorTextoContraste(paleta.primaria),
    fontWeight: 'bold',
  },
});
