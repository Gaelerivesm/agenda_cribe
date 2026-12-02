import TouchableHaptico from './TouchableHaptico';
import React, { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';

interface Props {
  visible: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  textoCancelar?: string;
  destructivo?: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

export default function ConfirmarModal({
  visible,
  titulo,
  mensaje,
  textoConfirmar,
  textoCancelar = 'Cancelar',
  destructivo = false,
  onCancelar,
  onConfirmar,
}: Props) {
  const { usuarioActual } = useAuth();
  const paleta = obtenerPaleta(usuarioActual?.paleta, usuarioActual?.modoOscuro);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <View style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancelar} />
        <View style={styles.tarjeta}>
          <View style={styles.iconoContenedor}>
            <Ionicons
              name={destructivo ? 'alert-circle-outline' : 'help-circle-outline'}
              size={30}
              color={destructivo ? '#dc2626' : paleta.primaria}
            />
          </View>
          <Text style={styles.titulo}>{titulo}</Text>
          <Text style={styles.mensaje}>{mensaje}</Text>
          <View style={styles.acciones}>
            <TouchableHaptico style={styles.botonCancelar} onPress={onCancelar} accessibilityRole="button">
              <Text style={styles.textoCancelar}>{textoCancelar}</Text>
            </TouchableHaptico>
            <TouchableHaptico
              style={[styles.botonConfirmar, destructivo && styles.botonDestructivo]}
              onPress={onConfirmar}
              accessibilityRole="button"
            >
              <Text style={[styles.textoConfirmar, destructivo && styles.textoDestructivo]}>
                {textoConfirmar}
              </Text>
            </TouchableHaptico>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  tarjeta: { width: '100%', maxWidth: 380, backgroundColor: paleta.tarjeta, borderRadius: 22, padding: 22, alignItems: 'center', borderWidth: 1, borderColor: paleta.borde, elevation: 8 },
  iconoContenedor: { width: 54, height: 54, borderRadius: 27, backgroundColor: paleta.suave, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  titulo: { fontSize: 18, fontWeight: 'bold', color: paleta.texto, textAlign: 'center' },
  mensaje: { fontSize: 14, color: paleta.textoSecundario, textAlign: 'center', lineHeight: 20, marginTop: 8 },
  acciones: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 },
  botonCancelar: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde },
  textoCancelar: { color: paleta.texto, fontSize: 14, fontWeight: '600' },
  botonConfirmar: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', backgroundColor: paleta.primaria },
  botonDestructivo: { backgroundColor: '#dc2626' },
  textoConfirmar: { color: colorTextoContraste(paleta.primaria), fontSize: 14, fontWeight: '700' },
  textoDestructivo: { color: '#ffffff' },
});
