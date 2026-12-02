import React, { ComponentProps, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, GestureResponderEvent, PanResponder, PanResponderGestureState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useSegments } from 'expo-router';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { obtenerPaleta } from '../../theme/tema';
import { reproducirHaptico } from '../../utils/retroalimentacion';
import { useBloqueoSwipe } from '../../context/BloqueoSwipeContext';

const PESTANAS = [
  { nombre: 'index', ruta: '/(tabs)', titulo: 'Inicio', icono: 'home' },
  { nombre: 'calendario', ruta: '/(tabs)/calendario', titulo: 'Calendario', icono: 'calendar' },
  { nombre: 'pacientes', ruta: '/(tabs)/pacientes', titulo: 'Pacientes', icono: 'people' },
  { nombre: 'notificaciones', ruta: '/(tabs)/notificaciones', titulo: 'Notificaciones', icono: 'notifications' },
  { nombre: 'perfil', ruta: '/(tabs)/perfil', titulo: 'Perfil', icono: 'person' },
] as const;
type Fase = 'reposo' | 'arrastre' | 'ajuste';
type RenderPagina = NonNullable<ComponentProps<typeof TabSlot>['renderFn']>;

/** Las vistas vecinas son las mismas escenas del navegador, no copias de las pantallas. */
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { bloqueado, estaBloqueado } = useBloqueoSwipe();
  const { usuarioActual } = useAuth();
  const segmentos: string[] = useSegments();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const { width } = useWindowDimensions();
  const [ancho, setAncho] = useState(Math.min(width, 960));
  const indiceEnRuta = segmentos[0] === '(tabs)'
    ? PESTANAS.findIndex(tab => tab.nombre === (segmentos[1] || 'index')) : -1;
  const [indice, setIndice] = useState(Math.max(0, indiceEnRuta));
  // Seguridad y ajustes cubren las pestañas: conservar la escena seleccionada debajo.
  if (indiceEnRuta >= 0 && indiceEnRuta !== indice) setIndice(indiceEnRuta);
  const [posicion] = useState(() => new Animated.Value(-indice * ancho));
  const fase = useRef<Fase>('reposo');
  const origen = useRef(indice);
  const generacion = useRef(0);
  const animacion = useRef<Animated.CompositeAnimation | null>(null);
  const entrega = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cambios por botones, tutorial, enlaces o rotación cancelan cualquier transición anterior.
  useLayoutEffect(() => {
    generacion.current += 1;
    if (entrega.current) clearTimeout(entrega.current);
    animacion.current?.stop();
    posicion.setValue(-indice * ancho);
    origen.current = indice;
    fase.current = 'reposo';
  }, [indice, ancho, posicion, bloqueado]);

  useEffect(() => () => {
    generacion.current += 1;
    if (entrega.current) clearTimeout(entrega.current);
    animacion.current?.stop();
  }, []);

  useEffect(() => {
    // El SDK mantiene rutas no visitadas como placeholders hasta precargarlas.
    if (indice > 0) router.prefetch(PESTANAS[indice - 1].ruta);
    if (indice < PESTANAS.length - 1) router.prefetch(PESTANAS[indice + 1].ruta);
  }, [indice]);

  const volverAlOrigen = useCallback(() => {
    const token = ++generacion.current;
    fase.current = 'ajuste';
    animacion.current = Animated.spring(posicion, {
      toValue: -origen.current * ancho,
      stiffness: 260, damping: 30, mass: 1, useNativeDriver: true,
      overshootClamping: true,
    });
    animacion.current.start(() => {
      if (generacion.current === token) fase.current = 'reposo';
    });
  }, [ancho, posicion]);

  const reclamarGesto = useCallback((_: GestureResponderEvent, movimiento: PanResponderGestureState) => !estaBloqueado() && fase.current === 'reposo'
      && movimiento.numberActiveTouches === 1
      && Math.abs(movimiento.dx) > 12
      && Math.abs(movimiento.dx) > Math.abs(movimiento.dy) * 1.4, [estaBloqueado]);
  const comenzarGesto = useCallback(() => {
      if (estaBloqueado()) return;
      generacion.current += 1;
      animacion.current?.stop();
      origen.current = indice;
      fase.current = 'arrastre';
    }, [indice, estaBloqueado]);
  const moverGesto = useCallback((_: GestureResponderEvent, movimiento: PanResponderGestureState) => {
      if (estaBloqueado() || fase.current !== 'arrastre') return;
      const borde = (origen.current === 0 && movimiento.dx > 0)
        || (origen.current === PESTANAS.length - 1 && movimiento.dx < 0);
      const distancia = Math.max(-ancho, Math.min(ancho, movimiento.dx));
      posicion.setValue(-origen.current * ancho + distancia * (borde ? 0.18 : 1));
    }, [ancho, posicion, estaBloqueado]);
  const soltarGesto = useCallback((_: GestureResponderEvent, movimiento: PanResponderGestureState) => {
      if (estaBloqueado() || fase.current !== 'arrastre') return;
      const proyectado = movimiento.dx + Math.max(-2, Math.min(2, movimiento.vx)) * 140;
      const direccion = proyectado < 0 ? 1 : -1;
      const destino = origen.current + direccion;
      const suficiente = Math.abs(movimiento.dx) > Math.min(100, ancho * 0.24)
        || (Math.abs(movimiento.dx) > 20 && Math.abs(movimiento.vx) > 0.5);
      if (!suficiente || destino < 0 || destino >= PESTANAS.length
        || Math.sign(proyectado) !== Math.sign(movimiento.dx)) {
        volverAlOrigen();
        return;
      }
      fase.current = 'ajuste';
      const token = ++generacion.current;
      const restante = Math.max(0, ancho - Math.min(ancho, Math.abs(movimiento.dx)));
      animacion.current = Animated.timing(posicion, {
        toValue: -destino * ancho,
        duration: Math.max(130, Math.min(270, restante / Math.max(1.4, Math.abs(movimiento.vx)))),
        easing: Easing.out(Easing.cubic), useNativeDriver: true,
      });
      animacion.current.start(({ finished }) => {
        if (!finished || token !== generacion.current || estaBloqueado()) return;
        reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
        // La escena de destino ya está visible; cambiar la ruta no sustituye su contenido.
        try {
          router.navigate(PESTANAS[destino].ruta);
          // Si la ruta no se confirma, liberar el gesto y recuperar la pantalla de origen.
          entrega.current = setTimeout(() => {
            if (token === generacion.current) volverAlOrigen();
          }, 1000);
        } catch {
          volverAlOrigen();
        }
      });
    }, [ancho, posicion, volverAlOrigen, usuarioActual?.intensidadHaptica, estaBloqueado]);
  const permitirInterrupcion = useCallback(() => fase.current !== 'ajuste', []);
  // PanResponder.create registra callbacks; no los ejecuta durante el render.
  // eslint-disable-next-line react-hooks/refs -- Las refs se leen únicamente dentro de eventos del gesto.
  const gesto = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: reclamarGesto,
    onPanResponderGrant: comenzarGesto,
    onPanResponderMove: moverGesto,
    onPanResponderRelease: soltarGesto,
    onPanResponderTerminate: volverAlOrigen,
    onPanResponderTerminationRequest: permitirInterrupcion,
  }), [reclamarGesto, comenzarGesto, moverGesto, soltarGesto, volverAlOrigen, permitirInterrupcion]);

  const renderPagina = useCallback<RenderPagina>((descriptor, { index: indiceInterno, loaded }) => {
    const nombre = descriptor.route.name.split('/').pop();
    const encontrado = PESTANAS.findIndex(tab => tab.nombre === nombre);
    const index = encontrado >= 0 ? encontrado : indiceInterno;
    const isFocused = index === indice;
    const cercana = Math.abs(index - indice) <= 1;
    // Conservar las escenas visitadas y preparar las vecinas antes del arrastre.
    if (!loaded && !cercana && !isFocused) return null;
    return <Animated.View key={descriptor.route.key}
      pointerEvents={isFocused ? 'auto' : 'none'} accessibilityElementsHidden={!isFocused} aria-hidden={!isFocused}
      importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'}
      style={[styles.pagina, { width: ancho, left: index * ancho, backgroundColor: paleta.fondo, transform: [{ translateX: posicion }] }]}>
      {descriptor.render()}
    </Animated.View>;
  }, [ancho, indice, paleta.fondo, posicion]);

  return <Tabs style={[styles.raiz, { backgroundColor: paleta.fondo }]} options={{ backBehavior: 'history' }}>
    <View style={styles.contenido} onLayout={e => {
      const siguiente = e.nativeEvent.layout.width;
      if (siguiente > 0 && Math.abs(siguiente - ancho) > 1) setAncho(siguiente);
    }} {...gesto.panHandlers}>
      <TabSlot detachInactiveScreens={false} renderFn={renderPagina} style={styles.contenido} />
    </View>
    <TabList style={[styles.barra, { height: 64 + insets.bottom, paddingBottom: Math.max(8, insets.bottom), backgroundColor: paleta.tarjeta, borderTopColor: paleta.borde }]}>
      {PESTANAS.map((tab, index) => {
        const activa = indice === index;
        const color = activa ? paleta.primaria : paleta.esOscuro ? '#a1a1aa' : '#6b7280';
        return <TabTrigger key={tab.nombre} name={tab.nombre} href={tab.ruta}
          accessibilityRole="tab" accessibilityLabel={tab.titulo} accessibilityState={{ selected: activa }} aria-selected={activa}
          style={styles.pestana} onPress={() => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja')}>
          <Ionicons name={(activa ? tab.icono : `${tab.icono}-outline`) as keyof typeof Ionicons.glyphMap} size={24} color={color} />
          <Text style={[styles.etiqueta, { color }]}>{tab.titulo}</Text>
        </TabTrigger>;
      })}
    </TabList>
  </Tabs>;
}
const styles = StyleSheet.create({
  raiz: { flex: 1, overflow: 'hidden' },
  contenido: { flex: 1, overflow: 'hidden' },
  pagina: { position: 'absolute', top: 0, bottom: 0 },
  barra: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 6 },
  pestana: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  etiqueta: { fontSize: 11, fontWeight: '600' },
});
