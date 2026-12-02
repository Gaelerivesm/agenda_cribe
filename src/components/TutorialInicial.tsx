import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TouchableHaptico from './TouchableHaptico';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useTutorial } from '../context/TutorialContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';

const pasos = [
  { ruta: '/(tabs)', objetivo: 'inicio', titulo: 'Tu día, de un vistazo', texto: 'Aquí ves las citas de hoy y cuál viene después. Vamos a recorrer tu agenda.' },
  { ruta: '/(tabs)', objetivo: 'crear', titulo: 'Empieza con este botón', texto: 'El botón + reúne las acciones de creación. Toca el botón resaltado para abrir sus opciones.', accion: true },
  { ruta: '/(tabs)', objetivo: 'opciones', titulo: 'Paciente o cita', texto: 'La opción de arriba agenda una cita; la de abajo añade un paciente. En una cita eliges paciente, fecha y hora, y puedes añadir notas e importe.' },
  { ruta: '/(tabs)/pacientes', objetivo: 'pacientes', titulo: 'Tus pacientes', texto: 'Busca por nombre y abre una ficha para consultar sus datos, citas y notas. El botón + también está disponible aquí.' },
  { ruta: '/(tabs)/calendario', objetivo: 'calendario', titulo: 'Organiza tu calendario', texto: 'Cambia entre semana, mes y año. Las flechas cambian el periodo. Al seleccionar una cita puedes ver sus notas o editarla.' },
  { ruta: '/(tabs)/notificaciones', objetivo: 'notificaciones', titulo: 'Revisa tus pendientes', texto: 'Aquí aparecen los recordatorios. Usa Confirmar o Cancelar en una cita y revisa la confirmación antes de guardar.' },
  { ruta: '/(tabs)/notificaciones', objetivo: 'pagos', titulo: 'Lleva el control de pagos', texto: 'Sin pagar muestra las citas con importe pendiente. Márcalas como pagadas; en Pagadas puedes devolverlas a no pagadas.' },
  { ruta: '/(tabs)/perfil', objetivo: 'perfil', titulo: 'Tu perfil', texto: 'Aquí puedes cambiar tu foto y tus datos. Más abajo encontrarás el aspecto y la configuración de notificaciones.' },
  { ruta: '/(tabs)/perfil', objetivo: 'privacidad', titulo: 'Privacidad y ayuda', texto: 'Seguridad y privacidad pide tu contraseña antes de mostrar los ajustes. Desde Volver a ver el tutorial puedes repetir este recorrido cuando quieras.' },
] as const;
type Rect = { x: number; y: number; width: number; height: number };
export default function TutorialInicial({ usuarioId }: { usuarioId: string }) {
  const { usuarioActual } = useAuth();
  const { activo, manual, paso, iniciar, cerrar, cambiarPaso, obtener } = useTutorial();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const [rect, setRect] = useState<Rect | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const actual = pasos[paso];
  useEffect(() => {
    let vigente = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (vigente && data.user?.id === usuarioId && data.user.user_metadata.tutorial_pendiente === true) iniciar(false);
    }).catch(errorUsuario => console.warn('No se pudo consultar el tutorial', errorUsuario));
    return () => { vigente = false; cerrar(); };
  }, [usuarioId, iniciar, cerrar]);
  useEffect(() => {
    if (activo) {
      router.navigate(actual.ruta);
      if (actual.objetivo === 'opciones') obtener('crear')?.pulsar?.();
    }
  }, [activo, actual, obtener]);
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    let mostrado = false;
    const medir = () => {
      const objetivo = obtener(actual.objetivo);
      if (!objetivo) { setRect(null); return; }
      if (!mostrado) { objetivo.mostrar?.(); mostrado = true; }
      objetivo.nodo.measureInWindow((x, y, w, h) => {
        if (!vigente) return;
        const nuevo = w > 0 && h > 0 && y >= 0 && y + h <= height ? { x, y, width: w, height: h } : null;
        setRect(previo => JSON.stringify(previo) === JSON.stringify(nuevo) ? previo : nuevo);
      });
    };
    const timer = setInterval(medir, 200);
    return () => { vigente = false; clearInterval(timer); };
  }, [activo, actual, pathname, height, width, obtener]);
  const terminar = async () => {
    if (guardando) return;
    if (manual) { cerrar(); return; }
    setGuardando(true); setError('');
    try {
      const { error: fallo } = await supabase.auth.updateUser({ data: { tutorial_pendiente: false } });
      if (fallo) throw fallo;
      cerrar();
    } catch { setError('No se pudo guardar. Comprueba tu conexión y vuelve a intentarlo.'); }
    finally { setGuardando(false); }
  };
  const siguiente = () => {
    if (guardando) return;
    if ('accion' in actual) obtener(actual.objetivo)?.pulsar?.();
    setRect(null);
    if (paso === pasos.length - 1) void terminar(); else cambiarPaso(paso + 1);
  };
  const hueco = rect ? { x: Math.max(0, rect.x - 5), y: Math.max(insets.top, rect.y - 5), width: Math.min(width - Math.max(0, rect.x - 5), rect.width + 10), height: rect.height + 10 } : null;
  const arriba = hueco && hueco.y > height / 2;
  return <Modal visible={activo} transparent animationType="fade" onRequestClose={() => { void terminar(); }}>
    <View style={StyleSheet.absoluteFill}>
      {hueco ? <>
        <View style={[styles.sombra, { top: 0, left: 0, right: 0, height: hueco.y }]} />
        <View style={[styles.sombra, { top: hueco.y, left: 0, width: hueco.x, height: hueco.height }]} />
        <View style={[styles.sombra, { top: hueco.y, left: hueco.x + hueco.width, right: 0, height: hueco.height }]} />
        <View style={[styles.sombra, { top: hueco.y + hueco.height, left: 0, right: 0, bottom: 0 }]} />
        <Pressable accessibilityRole="button" accessibilityLabel={'accion' in actual ? 'Abrir opciones de creación y continuar' : 'Continuar recorrido'} onPress={siguiente}
          style={{ position: 'absolute', left: hueco.x, top: hueco.y, width: hueco.width, height: hueco.height, borderWidth: 3, borderColor: paleta.primaria, borderRadius: 14 }} />
      </> : <View style={[StyleSheet.absoluteFill, styles.sombra]} />}
      <View style={[styles.tarjeta, { backgroundColor: paleta.tarjeta, width: Math.min(width - 40, 420), maxHeight: Math.max(220, height * 0.46), left: (width - Math.min(width - 40, 420)) / 2, top: arriba ? insets.top + 20 : undefined, bottom: arriba ? undefined : insets.bottom + 84 }]} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <Text style={{ color: paleta.primaria, fontWeight: '700', marginBottom: 8 }}>RECORRIDO · {paso + 1} / {pasos.length}</Text>
          <Text accessibilityRole="header" style={{ color: paleta.texto, fontSize: 21, fontWeight: '700' }}>{actual.titulo}</Text>
          <Text style={{ color: paleta.textoSecundario, fontSize: 15, lineHeight: 22, marginTop: 10 }}>{actual.texto}</Text>
          {error ? <Text accessibilityRole="alert" style={{ color: '#dc2626', marginTop: 8 }}>{error}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            {paso > 0 ? <TouchableHaptico accessibilityRole="button" disabled={guardando} style={styles.boton} onPress={() => { setRect(null); cambiarPaso(paso - 1); }}><Text style={{ color: paleta.texto }}>Atrás</Text></TouchableHaptico> : null}
            <TouchableHaptico accessibilityRole="button" disabled={guardando} style={[styles.boton, { flex: 1, backgroundColor: paleta.primaria }]} onPress={siguiente}>
              {guardando ? <ActivityIndicator color={colorTextoContraste(paleta.primaria)} /> : <Text style={{ color: colorTextoContraste(paleta.primaria), fontWeight: '700' }}>{paso === pasos.length - 1 ? 'Terminar' : 'accion' in actual ? 'Abrir +' : 'Siguiente'}</Text>}
            </TouchableHaptico>
          </View>
          <TouchableHaptico accessibilityRole="button" disabled={guardando} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 6 }} onPress={() => { void terminar(); }}><Text style={{ color: paleta.textoSecundario }}>Saltar tutorial</Text></TouchableHaptico>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  sombra: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.65)' },
  tarjeta: { position: 'absolute', borderRadius: 20, elevation: 12 },
  boton: { minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
});
