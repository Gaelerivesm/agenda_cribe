import React, { useContext, useEffect } from 'react';
import { Stack, useSegments } from 'expo-router';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { CitasContext, CitasProvider } from '../context/CitasContext';
import { PacientesContext, PacientesProvider } from '../context/PacientesContext';
import { obtenerPaleta } from '../theme/tema';
import { cancelarNotificacionesAgenda, sincronizarNotificaciones } from '../services/notificaciones';

function Rutas() {
  const { estaAutenticado, cargandoAuth, usuarioActual } = useAuth();
  const citas = useContext(CitasContext);
  const pacientes = useContext(PacientesContext);
  const segmentos = useSegments();
  const tema = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const rutaSensible = segmentos[0] === 'paciente' || segmentos[0] === 'notas';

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
    if (!rutaSensible) return;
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
  }, [rutaSensible]);

  if (cargandoAuth || (estaAutenticado && (citas?.cargando || pacientes?.cargando))) {
    return (
      <View style={[styles.carga, { backgroundColor: tema.fondo }]}>
        <StatusBar style={tema.esOscuro ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={tema.primaria} />
        <Text style={[styles.textoCarga, { color: tema.textoSecundario }]}>Cargando tu agenda...</Text>
      </View>
    );
  }

  return (
    <>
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
    </>
  );
}

const styles = StyleSheet.create({
  carga: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  textoCarga: { marginTop: 14, fontSize: 15 },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PacientesProvider>
          <CitasProvider>
            <Rutas />
          </CitasProvider>
        </PacientesProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
