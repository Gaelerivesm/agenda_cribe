import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatearFecha } from '../context/CitasContext';
import { fechaLarga } from '../utils/utilidades';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import TouchableHaptico from './TouchableHaptico';

interface Props {
  value: string;
  onChange: (fecha: string) => void;
  paleta: ReturnType<typeof obtenerPaleta>;
  maximumDate?: Date;
  initialDate?: Date;
}

const parsearFecha = (valor: string) => {
  const resultado = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!resultado) return null;
  const fecha = new Date(Number(resultado[1]), Number(resultado[2]) - 1, Number(resultado[3]));
  return formatearFecha(fecha) === valor ? fecha : null;
};

export default function SelectorCalendario({ value, onChange, paleta, maximumDate, initialDate }: Props) {
  const styles = useMemo(() => crearStyles(paleta), [paleta]);
  const fechaSeleccionada = parsearFecha(value);
  const [mes, setMes] = useState(() => fechaSeleccionada ?? initialDate ?? new Date());

  const diasAntes = new Date(mes.getFullYear(), mes.getMonth(), 1).getDay();
  const diasEnMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas: (number | null)[] = [
    ...Array.from({ length: diasAntes }, () => null),
    ...Array.from({ length: diasEnMes }, (_, index) => index + 1),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);

  return (
    <View style={styles.contenedor}>
      <View style={styles.encabezado}>
        <TouchableHaptico style={styles.flecha} onPress={() => setMes(actual => new Date(actual.getFullYear(), actual.getMonth() - 1, 1))} accessibilityRole="button" accessibilityLabel="Mes anterior">
          <Ionicons name="chevron-back" size={20} color={paleta.primaria} />
        </TouchableHaptico>
        <Text style={styles.mes}>{mes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</Text>
        <TouchableHaptico style={styles.flecha} onPress={() => setMes(actual => new Date(actual.getFullYear(), actual.getMonth() + 1, 1))} accessibilityRole="button" accessibilityLabel="Mes siguiente">
          <Ionicons name="chevron-forward" size={20} color={paleta.primaria} />
        </TouchableHaptico>
      </View>
      <View style={styles.fila}>{['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((dia, index) => <Text key={index} style={styles.diaSemana}>{dia}</Text>)}</View>
      {Array.from({ length: celdas.length / 7 }, (_, fila) => (
        <View key={fila} style={styles.fila}>
          {celdas.slice(fila * 7, fila * 7 + 7).map((dia, index) => {
            if (dia === null) return <View key={index} style={styles.celda} />;
            const fecha = formatearFecha(new Date(mes.getFullYear(), mes.getMonth(), dia));
            const seleccionado = fecha === value;
            const deshabilitado = Boolean(maximumDate && parsearFecha(fecha)!.getTime() > new Date(maximumDate.getFullYear(), maximumDate.getMonth(), maximumDate.getDate()).getTime());
            return (
              <TouchableHaptico
                key={index}
                style={[styles.celda, styles.botonDia, seleccionado && styles.seleccionado, deshabilitado && styles.deshabilitado]}
                onPress={() => { if (!deshabilitado) onChange(fecha); }}
                disabled={deshabilitado}
                accessibilityRole="button"
                accessibilityLabel={fechaLarga(fecha)}
                accessibilityState={{ selected: seleccionado, disabled: deshabilitado }}
              >
                <Text style={[styles.numero, seleccionado && styles.numeroSeleccionado, deshabilitado && styles.numeroDeshabilitado]}>{dia}</Text>
              </TouchableHaptico>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { marginBottom: 14, padding: 10, backgroundColor: paleta.inputFondo, borderRadius: 16 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  flecha: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta },
  mes: { color: paleta.texto, fontWeight: '700', fontSize: 15, textTransform: 'capitalize', textAlign: 'center', marginVertical: 8 },
  fila: { flexDirection: 'row', justifyContent: 'space-around' },
  diaSemana: { width: '14.28%', textAlign: 'center', color: paleta.textoSecundario, fontSize: 12, fontWeight: '700', paddingVertical: 7 },
  celda: { width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center' },
  botonDia: { borderRadius: 21 },
  seleccionado: { backgroundColor: paleta.primaria },
  deshabilitado: { opacity: 0.35 },
  numero: { color: paleta.texto, fontSize: 14 },
  numeroSeleccionado: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
  numeroDeshabilitado: { color: paleta.textoSecundario },
});
