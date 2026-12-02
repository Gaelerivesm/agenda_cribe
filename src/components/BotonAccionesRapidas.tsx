import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { TutorialObjetivo } from '../context/TutorialContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { IntensidadHaptica, reproducirHaptico } from '../utils/retroalimentacion';

interface Props {
  paleta: ReturnType<typeof obtenerPaleta>;
  style?: object;
  onPress: () => void;
  onAgregarCita: () => void;
  onAgregarPaciente: () => void;
  intensidadHaptica?: IntensidadHaptica;
  tutorial?: boolean;
}

export default function BotonAccionesRapidas({ paleta, style, onAgregarCita, onAgregarPaciente, intensidadHaptica = 'baja', tutorial = false }: Props) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [progresoPaciente] = useState(() => new Animated.Value(0));
  const [progresoCita] = useState(() => new Animated.Value(0));
  const styles = useMemo(() => StyleSheet.create({
    opciones: { position: 'absolute', right: 20, bottom: 100, flexDirection: 'column', alignItems: 'center', gap: 8 },
    opcion: { width: 64, alignItems: 'center' },
    circulo: { width: 64, height: 64, borderRadius: 32, backgroundColor: paleta.primaria, justifyContent: 'center', alignItems: 'center', elevation: 5 },
  }), [paleta]);

  useFocusEffect(useCallback(() => () => {
    setMenuVisible(false);
    progresoPaciente.stopAnimation();
    progresoCita.stopAnimation();
    progresoPaciente.setValue(0);
    progresoCita.setValue(0);
  }, [progresoCita, progresoPaciente]));

  useEffect(() => {
    if (!menuVisible) {
      progresoPaciente.stopAnimation();
      progresoCita.stopAnimation();
      progresoPaciente.setValue(0);
      progresoCita.setValue(0);
      return;
    }
    Animated.stagger(45, [
      Animated.spring(progresoPaciente, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 7 }),
      Animated.spring(progresoCita, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 7 }),
    ]).start();
  }, [menuVisible, progresoCita, progresoPaciente]);

  const ejecutar = (accion: () => void) => {
    setMenuVisible(false);
    reproducirHaptico(intensidadHaptica);
    accion();
  };

  return <>
    {menuVisible ? (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuVisible(false)} accessibilityLabel="Cerrar opciones" />
        <TutorialObjetivo id={tutorial ? 'opciones' : 'opciones-secundarias'} style={styles.opciones}>
          <Animated.View
            style={{
              opacity: progresoCita,
              transform: [
                { translateY: progresoCita.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) },
                { scale: progresoCita.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) },
              ],
            }}
          >
            <TouchableOpacity style={styles.opcion} onPress={() => ejecutar(onAgregarCita)} accessibilityRole="button" accessibilityLabel="Agendar cita">
              <View style={styles.circulo}><Ionicons name="calendar" size={25} color={colorTextoContraste(paleta.primaria)} /></View>
            </TouchableOpacity>
          </Animated.View>
          <Animated.View
            style={{
              opacity: progresoPaciente,
              transform: [
                { translateX: progresoPaciente.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) },
                { translateY: progresoPaciente.interpolate({ inputRange: [0, 1], outputRange: [44, 0] }) },
                { scale: progresoPaciente.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) },
              ],
            }}
          >
            <TouchableOpacity style={styles.opcion} onPress={() => ejecutar(onAgregarPaciente)} accessibilityRole="button" accessibilityLabel="Añadir paciente">
              <View style={styles.circulo}><Ionicons name="person-add" size={26} color={colorTextoContraste(paleta.primaria)} /></View>
            </TouchableOpacity>
          </Animated.View>
        </TutorialObjetivo>
      </View>
    ) : null}
    <TutorialObjetivo id={tutorial ? 'crear' : 'crear-secundario'} style={style} pulsar={() => setMenuVisible(true)}>
    <TouchableOpacity
      style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
      onPress={() => { reproducirHaptico(intensidadHaptica); setMenuVisible(visible => !visible); }}
      accessibilityRole="button"
      accessibilityLabel={menuVisible ? 'Cerrar acciones rápidas' : 'Mostrar acciones: agendar cita o añadir paciente'}
      accessibilityHint={menuVisible ? 'Cierra las opciones de creación' : 'Abre las opciones de creación'}
    >
      <Ionicons name={menuVisible ? 'close' : 'add'} size={32} color={colorTextoContraste(paleta.primaria)} />
    </TouchableOpacity>
    </TutorialObjetivo>
  </>;
}
