import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TouchableHaptico from './TouchableHaptico';
import RuedaSelector from './RuedaSelector';
import { colorTextoContraste, Tema } from '../theme/tema';
const ALTURA_ITEM = 48;
const ALTURA_RUEDA = ALTURA_ITEM * 3;
const RELLENO_RUEDA = ALTURA_ITEM;
const HORAS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const HORAS_24 = Array.from({ length: 24 }, (_, i) => i);
const MINUTOS = Array.from({ length: 60 }, (_, i) => i);
type Meridiano = 'AM' | 'PM';
interface Props { value: string; onChange: (hora: string) => void; onValidityChange: (valida: boolean) => void; onInteractionChange?: (activa: boolean) => void; paleta: Tema; }
export default function SelectorHora({ value, onChange, onValidityChange, onInteractionChange, paleta }: Props) {
  const [inicial] = useState(() => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
    const ahora = new Date();
    return { hora: match ? Number(match[1]) : ahora.getHours(), minuto: match ? Number(match[2]) : ahora.getMinutes() };
  });
  const seleccion = useRef(inicial);
  useEffect(() => {
    if (!value) onChange(`${String(inicial.hora).padStart(2, '0')}:${String(inicial.minuto).padStart(2, '0')}`);
  }, [value, inicial, onChange]);
  const [actual, setActual] = useState(inicial);
  const [formato24, setFormato24] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [horaManual, setHoraManual] = useState(String(inicial.hora % 12 || 12).padStart(2, '0'));
  const [minutoManual, setMinutoManual] = useState(String(inicial.minuto).padStart(2, '0'));
  const [manualInvalido, setManualInvalido] = useState(false);
  const movimientos = useRef(new Set<string>());
  const [moviendo, setMoviendo] = useState(false);
  const styles = crearStyles(paleta);
  const hora = formato24 ? actual.hora : actual.hora % 12 || 12;
  const meridiano: Meridiano = actual.hora < 12 ? 'AM' : 'PM';
  const emitir = (siguiente: typeof inicial) => {
    seleccion.current = siguiente;
    setActual(siguiente);
    setHoraManual(String(formato24 ? siguiente.hora : siguiente.hora % 12 || 12).padStart(2, '0'));
    setMinutoManual(String(siguiente.minuto).padStart(2, '0'));
    setManualInvalido(false);
    onChange(`${String(siguiente.hora).padStart(2, '0')}:${String(siguiente.minuto).padStart(2, '0')}`);
    onValidityChange(true);
  };
  const mover = (columna: string, activa: boolean) => {
    if (activa) movimientos.current.add(columna); else movimientos.current.delete(columna);
    setMoviendo(movimientos.current.size > 0);
    onInteractionChange?.(movimientos.current.size > 0);
  };
  const cambiarManual = (texto: string, columna: 'hora' | 'minuto') => {
    const digitos = texto.replace(/\D/g, '').slice(0, 2);
    const h = columna === 'hora' ? digitos : horaManual;
    const m = columna === 'minuto' ? digitos : minutoManual;
    if (columna === 'hora') setHoraManual(digitos); else setMinutoManual(digitos);
    const valida = h.length > 0 && m.length > 0 && Number(h) >= (formato24 ? 0 : 1) && Number(h) <= (formato24 ? 23 : 12) && Number(m) <= 59;
    setManualInvalido(!valida); onValidityChange(valida);
    if (valida) {
      const hora24 = formato24 ? Number(h) : Number(h) % 12 + (seleccion.current.hora >= 12 ? 12 : 0);
      seleccion.current = { hora: hora24, minuto: Number(m) }; setActual(seleccion.current);
      onChange(`${String(hora24).padStart(2, '0')}:${m.padStart(2, '0')}`);
    }
  };
  const cambiarMeridiano = (opcion: Meridiano) => {
    const ultimo = seleccion.current;
    emitir({ ...ultimo, hora: ultimo.hora % 12 + (opcion === 'PM' ? 12 : 0) });
  };
  return <View style={styles.contenedor}>
    <View style={styles.ruedas}>
      {modoManual ? <View style={styles.entradaManual}>
        <TextInput style={[styles.campoManual, manualInvalido && styles.campoManualInvalido]} value={horaManual} onChangeText={t => cambiarManual(t, 'hora')} keyboardType="number-pad" maxLength={2} accessibilityLabel="Hora" />
        <Text style={styles.separador}>:</Text>
        <TextInput style={[styles.campoManual, manualInvalido && styles.campoManualInvalido]} value={minutoManual} onChangeText={t => cambiarManual(t, 'minuto')} keyboardType="number-pad" maxLength={2} accessibilityLabel="Minutos" />
      </View> : <>
        <View style={{ width: 76 }}><RuedaSelector key={String(formato24)} valores={formato24 ? HORAS_24 : HORAS_12} value={hora} etiqueta="Seleccionar hora" paleta={paleta}
          onInteractionChange={a => mover('hora', a)} onChange={h => emitir({ ...seleccion.current, hora: formato24 ? h : h % 12 + (seleccion.current.hora >= 12 ? 12 : 0) })} /></View>
        <Text style={styles.separador}>:</Text>
        <View style={{ width: 76 }}><RuedaSelector valores={MINUTOS} value={actual.minuto} etiqueta="Seleccionar minuto" paleta={paleta}
          onInteractionChange={a => mover('minuto', a)} onChange={m => emitir({ ...seleccion.current, minuto: m })} /></View>
      </>}
      <View style={styles.controles}>
        {!formato24 ? <>
          <TouchableHaptico disabled={moviendo} style={[styles.botonMeridiano, meridiano === 'AM' && styles.botonMeridianoActivo]} accessibilityRole="button" accessibilityState={{ selected: meridiano === 'AM' }} onPress={() => cambiarMeridiano('AM')}>
            <Text style={[styles.textoMeridiano, meridiano === 'AM' && styles.textoMeridianoActivo]}>AM</Text>
          </TouchableHaptico>
          <TouchableHaptico disabled={moviendo} style={[styles.botonMeridiano, meridiano === 'PM' && styles.botonMeridianoActivo]} accessibilityRole="button" accessibilityState={{ selected: meridiano === 'PM' }} onPress={() => cambiarMeridiano('PM')}>
            <Text style={[styles.textoMeridiano, meridiano === 'PM' && styles.textoMeridianoActivo]}>PM</Text>
          </TouchableHaptico>
        </> : null}
        <TouchableHaptico style={styles.botonTeclado} disabled={moviendo} accessibilityRole="button" accessibilityLabel={modoManual ? 'Elegir hora con rueda' : 'Escribir la hora'}
          onPress={() => { setModoManual(!modoManual); setHoraManual(String(hora).padStart(2, '0')); setMinutoManual(String(actual.minuto).padStart(2, '0')); setManualInvalido(false); onValidityChange(true); }}>
          <Ionicons name={modoManual ? 'time-outline' : 'keypad-outline'} size={21} color={paleta.textoSecundario} />
        </TouchableHaptico>
      </View>
    </View>
    <View style={styles.formato}><Text style={styles.textoFormato}>12 h</Text><Switch value={formato24} disabled={moviendo} accessibilityLabel="Formato de hora de 12 o 24 horas"
      onValueChange={f => { setFormato24(f); setHoraManual(String(f ? actual.hora : actual.hora % 12 || 12).padStart(2, '0')); setManualInvalido(false); onValidityChange(true); }} /><Text style={styles.textoFormato}>24 h</Text></View>
    <Text style={{ color: paleta.textoSecundario }}>{String(actual.hora).padStart(2, '0')}:{String(actual.minuto).padStart(2, '0')}{moviendo ? ' · Seleccionando…' : ''}</Text>
  </View>;
}
const crearStyles = (paleta: Tema) => StyleSheet.create({
  contenedor: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 16,
    backgroundColor: paleta.esOscuro ? paleta.inputFondo : '#F0EBF2',
  },
  ruedas: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  controles: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  ruedaContenedor: { width: 76, height: ALTURA_RUEDA, overflow: 'hidden', borderRadius: 12, backgroundColor: paleta.tarjeta },
  rueda: { flex: 1 },
  contenidoRueda: { paddingVertical: RELLENO_RUEDA },
  itemRueda: { height: ALTURA_ITEM, alignItems: 'center', justifyContent: 'center' },
  textoRueda: { color: paleta.textoSecundario, fontSize: 24, fontWeight: '400' },
  textoRuedaSeleccionado: { color: paleta.texto, fontSize: 30, fontWeight: '500' },
  seleccionRueda: { position: 'absolute', top: RELLENO_RUEDA, left: 0, right: 0, height: ALTURA_ITEM, borderTopWidth: 1, borderBottomWidth: 1, borderColor: paleta.inputBorde },
  separador: { color: paleta.texto, fontSize: 30, fontWeight: '500', marginHorizontal: 1 },
  formato: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  textoFormato: { color: paleta.textoSecundario, fontSize: 13, fontWeight: '600' },
  textoFormatoActivo: { color: paleta.primaria, fontWeight: '700' },
  botonMeridiano: { width: 48, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta },
  botonMeridianoActivo: { backgroundColor: paleta.primaria },
  textoMeridiano: { color: paleta.textoSecundario, fontSize: 13, fontWeight: '600' },
  textoMeridianoActivo: { color: colorTextoContraste(paleta.primaria) },
  botonTeclado: { width: 48, height: 34, alignItems: 'center', justifyContent: 'center' },
  entradaManual: { height: ALTURA_RUEDA, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  campoManual: { width: 76, height: ALTURA_ITEM, borderRadius: 12, backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.inputBorde, color: paleta.texto, fontSize: 28, textAlign: 'center' },
  campoManualInvalido: { borderColor: '#dc2626' },
});
