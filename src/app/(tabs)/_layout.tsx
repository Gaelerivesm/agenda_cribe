import React, { useMemo, useState } from 'react';
import { Animated, PanResponder, useWindowDimensions, View, Text } from 'react-native';
import { router, Tabs, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { obtenerPaleta } from '../../theme/tema';
import { reproducirHaptico } from '../../utils/retroalimentacion';
import PantallaInicio from '../../screens/PantallaInicio';
import PantallaCalendario from '../../screens/PantallaCalendario';
import PantallaPacientes from '../../screens/PantallaPacientes';
import PantallaNotificaciones from '../../screens/PantallaNotificaciones';
import PantallaPerfil from '../../screens/PantallaPerfil';

const ICONOS = {
  index: 'home',
  calendario: 'calendar',
  pacientes: 'people',
  notificaciones: 'notifications',
  perfil: 'person',
} as const;

const RUTAS_TABS = ['/(tabs)', '/(tabs)/calendario', '/(tabs)/pacientes', '/(tabs)/notificaciones', '/(tabs)/perfil'] as const;
const NOMBRES_TABS = ['index', 'calendario', 'pacientes', 'notificaciones', 'perfil'] as const;
const TITULOS_TABS = ['Inicio', 'Calendario', 'Pacientes', 'Notificaciones', 'Perfil'] as const;
const COMPONENTES_TABS = [PantallaInicio, PantallaCalendario, PantallaPacientes, PantallaNotificaciones, PantallaPerfil] as const;

/** Resuelve el índice del tab activo a partir de los segmentos de Expo Router. */
function obtenerIndiceTab(segmentos: string[]): number {
  if (segmentos[0] !== '(tabs)') return -1;
  const nombreTab = segmentos[1] || 'index';
  return NOMBRES_TABS.indexOf(nombreTab as (typeof NOMBRES_TABS)[number]);
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { usuarioActual } = useAuth();
  const segmentos = useSegments();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const [desplazamiento] = useState(() => new Animated.Value(0));
  const [desplazamientoPrevia] = useState(() => new Animated.Value(0));
  const [previewTab, setPreviewTab] = useState<number | null>(null);
  const [navegacionPendiente, setNavegacionPendiente] = useState<{ tab: number; direccion: number } | null>(null);
  const { width: anchoPantalla } = useWindowDimensions();
  const indiceActual = obtenerIndiceTab(segmentos);
  const navegacionConfirmada = navegacionPendiente?.tab === indiceActual;

  const responderDeslizamiento = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesto) =>
      indiceActual >= 0 &&
      Math.abs(gesto.dx) > 20 &&
      Math.abs(gesto.dx) > Math.abs(gesto.dy) * 1.5,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, gesto) => {
      const enBorde =
        (indiceActual === 0 && gesto.dx > 0) ||
        (indiceActual === RUTAS_TABS.length - 1 && gesto.dx < 0);
      desplazamiento.setValue(gesto.dx * (enBorde ? 0.15 : 0.45));
      const siguiente = indiceActual + (gesto.dx < 0 ? 1 : -1);
      if (!enBorde && siguiente >= 0 && siguiente < RUTAS_TABS.length) {
        setPreviewTab(siguiente);
        desplazamientoPrevia.setValue(gesto.dx < 0 ? anchoPantalla : -anchoPantalla);
      } else {
        setPreviewTab(null);
      }
    },
    onPanResponderRelease: (_, gesto) => {
      if (indiceActual < 0 || Math.abs(gesto.dx) < 60) {
        setPreviewTab(null);
        Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 4 }).start();
        return;
      }
      const siguiente = indiceActual + (gesto.dx < 0 ? 1 : -1);
      if (siguiente < 0 || siguiente >= RUTAS_TABS.length) {
        setPreviewTab(null);
        Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 4 }).start();
        return;
      }
      const direccion = gesto.dx < 0 ? -1 : 1;
      setPreviewTab(siguiente);
      desplazamientoPrevia.setValue(-direccion * anchoPantalla);
      reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
      Animated.timing(desplazamiento, { toValue: direccion * anchoPantalla, duration: 140, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) {
          setPreviewTab(null);
          setNavegacionPendiente(null);
          return;
        }
        setNavegacionPendiente({ tab: siguiente, direccion });
        router.navigate(RUTAS_TABS[siguiente]);
      });
    },
    onPanResponderTerminate: () => {
      setPreviewTab(null);
      Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true }).start();
    },
  }), [indiceActual, desplazamiento, desplazamientoPrevia, anchoPantalla, usuarioActual?.intensidadHaptica]);

  React.useEffect(() => {
    if (!navegacionPendiente) return;
    const indiceOrigen = navegacionPendiente.tab + navegacionPendiente.direccion;
    if (indiceActual === indiceOrigen) return;
    const navegacionCompletada = indiceActual === navegacionPendiente.tab;
    desplazamiento.setValue(0);
    desplazamientoPrevia.setValue(0);
    const temporizador = setTimeout(() => {
      setPreviewTab(null);
      setNavegacionPendiente(null);
    }, navegacionCompletada ? 180 : 0);
    return () => clearTimeout(temporizador);
  }, [indiceActual, navegacionPendiente, desplazamiento, desplazamientoPrevia]);

  return (
    <View style={{ flex: 1, backgroundColor: paleta.tarjeta, overflow: 'hidden' }} {...responderDeslizamiento.panHandlers}>
      {previewTab !== null ? (() => {
        const PantallaPrevia = COMPONENTES_TABS[previewTab];
        return (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: paleta.tarjeta,
              zIndex: 10,
              elevation: 10,
              transform: [{ translateX: Animated.add(desplazamiento, desplazamientoPrevia) }],
            }}
          >
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 64 + insets.bottom }}>
              <PantallaPrevia />
            </View>
            <View style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 64 + insets.bottom,
              paddingBottom: Math.max(8, insets.bottom),
              paddingTop: 6,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-around',
              backgroundColor: paleta.tarjeta,
              borderTopColor: paleta.borde,
              borderTopWidth: 1,
            }}>
              {NOMBRES_TABS.map((nombre, index) => {
                const icono = ICONOS[nombre];
                const activo = previewTab === index;
                return (
                  <View key={nombre} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                    <Ionicons
                      name={(activo ? icono : `${icono}-outline`) as keyof typeof Ionicons.glyphMap}
                      size={22}
                      color={activo ? paleta.primaria : paleta.esOscuro ? '#71717A' : '#9ca3af'}
                    />
                    <Text style={{ fontSize: 11, fontWeight: '600', color: activo ? paleta.primaria : paleta.esOscuro ? '#71717A' : '#9ca3af' }}>{TITULOS_TABS[index]}</Text>
                  </View>
                );
              })}
            </View>
          </Animated.View>
        );
      })() : null}
      <Animated.View style={{ flex: 1, transform: [{ translateX: navegacionConfirmada ? 0 : desplazamiento }] }}>
      <Tabs
        screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: paleta.primaria,
        tabBarInactiveTintColor: paleta.esOscuro ? '#71717A' : '#9ca3af',
        tabBarStyle: {
          backgroundColor: paleta.tarjeta,
          borderTopColor: paleta.borde,
          borderTopWidth: 1,
          height: 64 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => {
          const icon = ICONOS[route.name as keyof typeof ICONOS] ?? 'ellipse';
          return <Ionicons name={focused ? icon as keyof typeof Ionicons.glyphMap : `${icon}-outline` as keyof typeof Ionicons.glyphMap} size={size} color={String(color)} />;
        },
      })}
      >
        <Tabs.Screen name="index" options={{ title: 'Inicio' }} listeners={{ tabPress: () => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja') }} />
        <Tabs.Screen name="calendario" options={{ title: 'Calendario' }} listeners={{ tabPress: () => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja') }} />
        <Tabs.Screen name="pacientes" options={{ title: 'Pacientes' }} listeners={{ tabPress: () => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja') }} />
        <Tabs.Screen name="notificaciones" options={{ title: 'Notificaciones' }} listeners={{ tabPress: () => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja') }} />
        <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} listeners={{ tabPress: () => reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja') }} />
      </Tabs>
      </Animated.View>
    </View>
  );
}
