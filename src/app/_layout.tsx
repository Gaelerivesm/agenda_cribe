import React, { useContext, useEffect, useMemo } from 'react';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, useSegments } from 'expo-router';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import * as ScreenCapture from 'expo-screen-capture';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CitasContext, CitasProvider } from '../context/CitasContext';
import { PacientesContext, PacientesProvider } from '../context/PacientesContext';
import { obtenerPaleta } from '../theme/tema';
import { cancelarNotificacionesAgenda, sincronizarNotificaciones } from '../services/notificaciones';
import TutorialInicial from '../components/TutorialInicial';
import { TutorialProvider } from '../context/TutorialContext';
import { BloqueoSwipeProvider } from '../context/BloqueoSwipeContext';

function Rutas() {
  const { estaAutenticado, cargandoAuth, usuarioActual, proteccionCaptura, errorSesion, reintentarSesion } = useAuth();
  const citas = useContext(CitasContext);
  const pacientes = useContext(PacientesContext);
  const segmentos = useSegments();
  const esquemaSistema = useColorScheme();
  const tema = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro ?? (esquemaSistema === 'dark'));
  const temaNavegacion = useMemo(() => {
    const base = tema.esOscuro ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: tema.fondo, card: tema.tarjeta,
      text: tema.texto, primary: tema.primaria, border: tema.borde } };
  }, [tema.esOscuro, tema.fondo, tema.tarjeta, tema.texto, tema.primaria, tema.borde]);
  const rutaSensible = segmentos[0] === 'paciente' || segmentos[0] === 'notas';
  const errorCarga = errorSesion ?? pacientes?.errorCarga ?? citas?.errorCarga;

  useEffect(() => {
    if (!cargandoAuth && !estaAutenticado && !errorSesion && segmentos[0] && segmentos[0] !== 'login') {
      router.replace('/login');
    }
  }, [cargandoAuth, estaAutenticado, errorSesion, segmentos]);

  useEffect(() => {
    // El fondo de la ventana sigue vigente durante el desmontaje de una pantalla.
    void SystemUI.setBackgroundColorAsync(tema.fondo).catch(error => {
      console.warn('No se pudo actualizar el fondo de la ventana', error);
    });
  }, [tema.fondo]);

  useEffect(() => {
    if (cargandoAuth) return;
    if (!usuarioActual) {
      void cancelarNotificacionesAgenda();
      return;
    }
    if (citas?.cargando || pacientes?.cargando || !citas || !pacientes) return;
    const sincronizar = () => {
      void sincronizarNotificaciones(citas.citas, pacientes.pacientes, {
        activas: usuarioActual.notificacionesActivas,
        citasHoy: usuarioActual.notificarCitasHoy,
        porConfirmar: usuarioActual.notificarPorConfirmar,
        cumpleanos: usuarioActual.notificarCumpleanos,
      })
        .then(resultado => { if (resultado.omitidas > 0) console.warn(`No se programaron ${resultado.omitidas} recordatorios por el límite del sistema.`); })
        .catch(error => console.error('No se pudieron sincronizar los recordatorios', error));
    };
    sincronizar();
    const suscripcion = AppState.addEventListener('change', estado => { if (estado === 'active') sincronizar(); });
    return () => suscripcion.remove();
  }, [cargandoAuth, usuarioActual, citas, pacientes]);

  useEffect(() => {
    if (!rutaSensible || !proteccionCaptura || Platform.OS === 'web') return;
    let activo = true;
    const proteger = async () => {
      try {
        await ScreenCapture.preventScreenCaptureAsync('datos-paciente');
        if (Platform.OS === 'ios') await ScreenCapture.enableAppSwitcherProtectionAsync(0.85);
        if (!activo) {
          await ScreenCapture.allowScreenCaptureAsync('datos-paciente');
          if (Platform.OS === 'ios') await ScreenCapture.disableAppSwitcherProtectionAsync();
        }
      } catch (error) {
        console.warn('No se pudo activar la protección de datos en pantalla', error);
      }
    };
    void proteger();
    return () => {
      activo = false;
      void ScreenCapture.allowScreenCaptureAsync('datos-paciente');
      if (Platform.OS === 'ios') void ScreenCapture.disableAppSwitcherProtectionAsync();
    };
  }, [rutaSensible, proteccionCaptura]);

  const mostrandoCarga = cargandoAuth || (estaAutenticado && (citas?.cargando || pacientes?.cargando));
  const mostrandoError = Boolean(errorSesion) || (estaAutenticado && Boolean(errorCarga));

  return (
    <ThemeProvider value={temaNavegacion}>
    <View style={[styles.raiz, { backgroundColor: tema.fondo }]}>
      <StatusBar style={tema.esOscuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tema.fondo, width: '100%', maxWidth: 960, alignSelf: 'center' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="paciente/[pacienteId]" options={{ presentation: 'card' }} />
        <Stack.Screen name="notas/[citaId]" options={{ presentation: 'card' }} />
        <Stack.Screen
          name="seguridad"
          options={{
            presentation: 'card',
            animation: 'none',
            contentStyle: { backgroundColor: tema.fondo },
          }}
        />
        <Stack.Screen
          name="configuracion-notificaciones"
          options={{
            presentation: 'card',
            animation: 'none',
            contentStyle: { backgroundColor: tema.fondo },
          }}
        />
      </Stack>
      {usuarioActual && !mostrandoCarga && !mostrandoError && segmentos[0] === '(tabs)' ? (
        <TutorialInicial key={usuarioActual.id} usuarioId={usuarioActual.id} />
      ) : null}
      {mostrandoCarga ? (
        <View style={[styles.capaEstado, { backgroundColor: tema.fondo }]}>
          <ActivityIndicator size="large" color={tema.primaria} />
          <Text style={[styles.textoCarga, { color: tema.textoSecundario }]}>Cargando tu agenda...</Text>
        </View>
      ) : mostrandoError ? (
        <View style={[styles.capaEstado, { backgroundColor: tema.fondo, paddingHorizontal: 28 }]}>
          <Text style={[styles.textoCarga, { color: tema.texto, textAlign: 'center', fontWeight: '700' }]}>No se pudo sincronizar tu agenda</Text>
          <Text style={[styles.textoCarga, { color: tema.textoSecundario, textAlign: 'center' }]}>{errorCarga}</Text>
          <TouchableOpacity
            style={[styles.botonReintentar, { backgroundColor: tema.primaria }]}
            onPress={() => {
              if (errorSesion) {
                void reintentarSesion();
                return;
              }
              void Promise.all([pacientes?.recargar(), citas?.recargar()]).catch(error => {
                console.error('Falló el reintento de sincronización', error);
              });
            }}
          >
            <Text style={styles.textoBoton}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  capaEstado: { ...StyleSheet.absoluteFill, zIndex: 50, justifyContent: 'center', alignItems: 'center' },
  textoCarga: { marginTop: 14, fontSize: 15 },
  botonReintentar: { marginTop: 20, minHeight: 46, paddingHorizontal: 24, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  textoBoton: { color: '#ffffff', fontWeight: '700' },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BloqueoSwipeProvider>
        <TutorialProvider>
        <PacientesProvider>
          <CitasProvider>
            <Rutas />
          </CitasProvider>
        </PacientesProvider>
        </TutorialProvider>
        </BloqueoSwipeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
