import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { IntensidadHaptica, reproducirHaptico } from '../utils/retroalimentacion';

interface Props {
  paleta: ReturnType<typeof obtenerPaleta>;
  style?: object;
  onPress: () => void;
  onAgregarCita: () => void;
  onAgregarPaciente: () => void;
  intensidadHaptica?: IntensidadHaptica;
}

export default function BotonAccionesRapidas({ paleta, style, onAgregarCita, onAgregarPaciente, intensidadHaptica = 'baja' }: Props) {
  const [menuVisible, setMenuVisible] = useState(false);
  const styles = useMemo(() => StyleSheet.create({
    fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.28)' },
    opciones: { position: 'absolute', right: 20, bottom: 116, flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
    opcion: { width: 76, alignItems: 'center', gap: 6 },
    circulo: { width: 64, height: 64, borderRadius: 32, backgroundColor: paleta.primaria, justifyContent: 'center', alignItems: 'center', elevation: 5 },
    etiqueta: { color: colorTextoContraste(paleta.primaria), backgroundColor: paleta.primaria, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden', fontSize: 12, fontWeight: '700' },
    cerrar: { position: 'absolute', right: 20, bottom: 34, width: 60, height: 60, borderRadius: 30, backgroundColor: paleta.primaria, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  }), [paleta]);
  const ejecutar = (accion: () => void) => {
    setMenuVisible(false);
    reproducirHaptico(intensidadHaptica);
    accion();
  };

  return <>
    <TouchableOpacity
      style={style}
      onPress={() => { reproducirHaptico(intensidadHaptica); setMenuVisible(true); }}
      accessibilityRole="button"
      accessibilityLabel="Mostrar acciones: agendar cita o añadir paciente"
      accessibilityHint="Abre las opciones de creación"
    >
      <Ionicons name="add" size={32} color={colorTextoContraste(paleta.primaria)} />
    </TouchableOpacity>
    <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
      <View style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuVisible(false)} accessibilityLabel="Cerrar opciones" />
        <View style={styles.opciones}>
          <TouchableOpacity style={styles.opcion} onPress={() => ejecutar(onAgregarPaciente)} accessibilityRole="button" accessibilityLabel="Añadir paciente">
            <View style={styles.circulo}><Ionicons name="person-add" size={26} color={colorTextoContraste(paleta.primaria)} /></View>
            <Text style={styles.etiqueta}>Paciente</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.opcion} onPress={() => ejecutar(onAgregarCita)} accessibilityRole="button" accessibilityLabel="Agendar cita">
            <View style={styles.circulo}><Ionicons name="calendar" size={25} color={colorTextoContraste(paleta.primaria)} /></View>
            <Text style={styles.etiqueta}>Cita</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.cerrar} onPress={() => setMenuVisible(false)} accessibilityRole="button" accessibilityLabel="Cerrar acciones rápidas">
          <Ionicons name="close" size={28} color={colorTextoContraste(paleta.primaria)} />
        </TouchableOpacity>
      </View>
    </Modal>
  </>;
}
