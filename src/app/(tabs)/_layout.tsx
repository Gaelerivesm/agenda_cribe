import React, { useMemo, useState } from 'react';
import { Animated, PanResponder, useWindowDimensions, View, Text } from 'react-native';
import { router, Tabs, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { obtenerPaleta } from '../../theme/tema';
import { reproducirHaptico } from '../../utils/retroalimentacion';

const ICONOS = {
  index: 'home',
  calendario: 'calendar',
  pacientes: 'people',
  notificaciones: 'notifications',
  perfil: 'person',
} as const;

const RUTAS_TABS = ['/(tabs)', '/(tabs)/calendario', '/(tabs)/pacientes', '/(tabs)/notificaciones', '/(tabs)/perfil'] as const;
const NOMBRES_TABS = ['index', 'calendario', 'pacientes', 'notificaciones', 'perfil'] as const;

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
  const [previewTab, setPreviewTab] = useState<number | null>(null);
  const { width: anchoPantalla } = useWindowDimensions();
  const indiceActual = obtenerIndiceTab(segmentos);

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
    },
    onPanResponderRelease: (_, gesto) => {
      if (indiceActual < 0 || Math.abs(gesto.dx) < 60) {
        Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 4 }).start();
        return;
      }
      const siguiente = indiceActual + (gesto.dx < 0 ? 1 : -1);
      if (siguiente < 0 || siguiente >= RUTAS_TABS.length) {
        Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 4 }).start();
        return;
      }
      const direccion = gesto.dx < 0 ? -1 : 1;
      setPreviewTab(siguiente);
      reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
      Animated.timing(desplazamiento, { toValue: direccion * anchoPantalla, duration: 140, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) { setPreviewTab(null); return; }
        router.navigate(RUTAS_TABS[siguiente]);
        setPreviewTab(null);
        desplazamiento.setValue(-direccion * anchoPantalla);
        requestAnimationFrame(() =>
          Animated.timing(desplazamiento, { toValue: 0, duration: 180, useNativeDriver: true }).start()
        );
      });
    },
    onPanResponderTerminate: () => {
      Animated.spring(desplazamiento, { toValue: 0, useNativeDriver: true }).start();
    },
  }), [indiceActual, desplazamiento, anchoPantalla, usuarioActual?.intensidadHaptica]);
  return (
    <View style={{ flex: 1, backgroundColor: paleta.tarjeta }} {...responderDeslizamiento.panHandlers}>
      {previewTab !== null ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: previewTab < indiceActual ? 0 : undefined, right: previewTab > indiceActual ? 0 : undefined, width: Math.min(190, anchoPantalla * 0.48), alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta, padding: 18 }}>
          <Ionicons name={(ICONOS[NOMBRES_TABS[previewTab]] ?? 'ellipse') as keyof typeof Ionicons.glyphMap} size={34} color={paleta.primaria} />
          <View style={{ height: 10 }} />
          <Text style={{ color: paleta.texto, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Vista previa</Text>
          <Text style={{ color: paleta.textoSecundario, fontSize: 13, marginTop: 4 }}>{NOMBRES_TABS[previewTab] === 'index' ? 'Inicio' : NOMBRES_TABS[previewTab][0].toUpperCase() + NOMBRES_TABS[previewTab].slice(1)}</Text>
        </View>
      ) : null}
      <Animated.View style={{ flex: 1, transform: [{ translateX: desplazamiento }] }}>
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
