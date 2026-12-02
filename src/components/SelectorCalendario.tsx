import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TouchableHaptico from './TouchableHaptico';
import RuedaSelector from './RuedaSelector';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
const ALTURA_ITEM = 48;
const ALTURA_RUEDA = ALTURA_ITEM * 3;
const RELLENO_RUEDA = ALTURA_ITEM;
const ANIO_MINIMO = 1900;
const ANIO_MAXIMO = 2100;
const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);
const MESES = Array.from({ length: 12 }, (_, i) => i + 1);
interface FechaPartes { anio: number; mes: number; dia: number; }
type ColumnaFecha = keyof FechaPartes;
interface Props { value: string; onChange: (fecha: string) => void; onCancel?: () => void; paleta: ReturnType<typeof obtenerPaleta>; maximumDate?: Date; initialDate?: Date; }
const crearFechaTexto = (f: FechaPartes) => `${f.anio}-${String(f.mes).padStart(2, '0')}-${String(f.dia).padStart(2, '0')}`;
const partes = (d: Date): FechaPartes => ({ anio: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() });
const diasEnMes = (anio: number, mes: number) => new Date(anio, mes, 0).getDate();
export function limitarFecha(fecha: FechaPartes, maximo?: FechaPartes): FechaPartes {
  const anio = Math.max(ANIO_MINIMO, Math.min(maximo?.anio ?? ANIO_MAXIMO, fecha.anio));
  const mes = Math.max(1, Math.min(12, maximo && anio === maximo.anio ? Math.min(maximo.mes, fecha.mes) : fecha.mes));
  const dia = Math.max(1, Math.min(fecha.dia, diasEnMes(anio, mes), maximo && anio === maximo.anio && mes === maximo.mes ? maximo.dia : 31));
  return { anio, mes, dia };
}
export default function SelectorCalendario({ value, onChange, onCancel, paleta, maximumDate, initialDate }: Props) {
  const maximo = maximumDate ? partes(maximumDate) : undefined;
  const [borrador, setBorrador] = useState(() => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return limitarFecha(m ? { anio: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) } : partes(initialDate ?? new Date()), maximo);
  });
  const seleccion = useRef(borrador);
  const movimientos = useRef(new Set<ColumnaFecha>());
  const [moviendo, setMoviendo] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [fechaManual, setFechaManual] = useState({ dia: String(borrador.dia).padStart(2, '0'), mes: String(borrador.mes).padStart(2, '0'), anio: String(borrador.anio) });
  const [fechaManualInvalida, setFechaManualInvalida] = useState(false);
  const estilos = crearStyles(paleta);
  const [anios] = useState(() => Array.from({ length: (maximo?.anio ?? ANIO_MAXIMO) - ANIO_MINIMO + 1 }, (_, i) => ANIO_MINIMO + i));
  const actualizar = (columna: ColumnaFecha, valor: number) => {
    // Combinar con la selección más reciente, aunque otra rueda termine en el mismo fotograma.
    seleccion.current = { ...seleccion.current, [columna]: valor };
    setBorrador(limitarFecha(seleccion.current, maximo));
  };
  const mover = (columna: ColumnaFecha, activa: boolean) => {
    if (activa) movimientos.current.add(columna); else movimientos.current.delete(columna);
    setMoviendo(movimientos.current.size > 0);
    if (movimientos.current.size === 0) seleccion.current = limitarFecha(seleccion.current, maximo);
  };
  const cambiarManual = (columna: ColumnaFecha, texto: string) => {
    const siguiente = { ...fechaManual, [columna]: texto.replace(/\D/g, '').slice(0, columna === 'anio' ? 4 : 2) };
    setFechaManual(siguiente);
    const candidata = { dia: Number(siguiente.dia), mes: Number(siguiente.mes), anio: Number(siguiente.anio) };
    const valida = siguiente.dia.length > 0 && siguiente.mes.length > 0 && siguiente.anio.length === 4
      && candidata.anio >= ANIO_MINIMO && candidata.anio <= ANIO_MAXIMO && candidata.mes >= 1 && candidata.mes <= 12
      && candidata.dia >= 1 && candidata.dia <= diasEnMes(candidata.anio, candidata.mes)
      && (!maximo || crearFechaTexto(candidata) <= crearFechaTexto(maximo));
    setFechaManualInvalida(!valida);
    if (valida) { seleccion.current = candidata; setBorrador(candidata); }
  };
  return <View style={estilos.contenedor}>
    <View style={estilos.vistaPrevia}>
      <Text style={estilos.textoVistaPrevia}>{String(borrador.dia).padStart(2, '0')} / {String(borrador.mes).padStart(2, '0')} / {borrador.anio}</Text>
      <TouchableHaptico style={estilos.botonModo} disabled={moviendo} accessibilityRole="button" accessibilityLabel={modoManual ? 'Elegir fecha con ruedas' : 'Escribir fecha manualmente'}
        onPress={() => { setModoManual(!modoManual); setFechaManual({ dia: String(borrador.dia).padStart(2, '0'), mes: String(borrador.mes).padStart(2, '0'), anio: String(borrador.anio) }); setFechaManualInvalida(false); }}>
        <Ionicons name={modoManual ? 'calendar-outline' : 'keypad-outline'} size={19} color={paleta.textoSecundario} />
      </TouchableHaptico>
    </View>
    {modoManual ? <View>
      <View style={estilos.entradaManual}>
        {(['dia', 'mes', 'anio'] as ColumnaFecha[]).map(c => <TextInput key={c} style={[estilos.campoManual, c === 'anio' && estilos.campoAnioManual, fechaManualInvalida && estilos.campoManualInvalido]} value={fechaManual[c]} keyboardType="number-pad" maxLength={c === 'anio' ? 4 : 2} accessibilityLabel={c === 'anio' ? 'Año' : c === 'mes' ? 'Mes' : 'Día'} onChangeText={t => cambiarManual(c, t)} />)}
      </View>
      {fechaManualInvalida ? <Text accessibilityRole="alert" style={estilos.errorManual}>Escribe una fecha válida{maximo ? ' que no sea futura' : ''}.</Text> : null}
    </View> : <View style={estilos.ruedas}>
      {(['dia', 'mes', 'anio'] as ColumnaFecha[]).map(c => <View key={c} style={estilos.columna}>
        <Text style={estilos.etiquetaColumna}>{c === 'dia' ? 'Día' : c === 'mes' ? 'Mes' : 'Año'}</Text>
        <RuedaSelector valores={c === 'dia' ? DIAS : c === 'mes' ? MESES : anios} value={borrador[c]} etiqueta={c === 'dia' ? 'Día' : c === 'mes' ? 'Mes' : 'Año'} paleta={paleta} onChange={v => actualizar(c, v)} onInteractionChange={a => mover(c, a)} />
      </View>)}
    </View>}
    <Text style={estilos.etiquetaColumna}>{moviendo ? 'Seleccionando…' : ' '}</Text>
    <View style={estilos.pie}>
      <TouchableHaptico style={estilos.botonCancelar} onPress={onCancel} accessibilityRole="button"><Text style={estilos.textoBotonCancelar}>Cancelar</Text></TouchableHaptico>
      <TouchableHaptico style={[estilos.botonEstablecer, (moviendo || fechaManualInvalida) && estilos.botonEstablecerDeshabilitado]} disabled={moviendo || fechaManualInvalida} accessibilityRole="button"
        onPress={() => onChange(crearFechaTexto(limitarFecha(seleccion.current, maximo)))}><Text style={estilos.textoBotonEstablecer}>Establecer</Text></TouchableHaptico>
    </View>
  </View>;
}
const crearStyles = (paleta: ReturnType<typeof obtenerPaleta>) => StyleSheet.create({
  contenedor: { marginBottom: 14, padding: 12, backgroundColor: paleta.tarjeta, borderRadius: 16, borderWidth: 1, borderColor: paleta.borde },
  vistaPrevia: { height: 42, borderRadius: 10, borderWidth: 1, borderColor: paleta.primaria, backgroundColor: paleta.inputFondo, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, marginBottom: 12 },
  textoVistaPrevia: { color: paleta.texto, fontSize: 14, fontWeight: '500' },
  botonModo: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  ruedas: { flexDirection: 'row', gap: 6 },
  columna: { flex: 1, minWidth: 0 },
  etiquetaColumna: { color: paleta.textoSecundario, fontSize: 12, textAlign: 'center', height: 28, textAlignVertical: 'center' },
  ruedaContenedor: { height: ALTURA_RUEDA, overflow: 'hidden', borderRadius: 12 },
  rueda: { flex: 1 },
  contenidoRueda: { paddingVertical: RELLENO_RUEDA },
  itemRueda: { height: ALTURA_ITEM, alignItems: 'center', justifyContent: 'center' },
  textoRueda: { color: paleta.textoSecundario, fontSize: 16, fontWeight: '400' },
  textoRuedaSeleccionado: { color: paleta.texto, fontSize: 18, fontWeight: '600' },
  entradaManual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: ALTURA_RUEDA },
  campoManual: { width: 62, height: 52, borderRadius: 12, backgroundColor: paleta.inputFondo, borderWidth: 1, borderColor: paleta.inputBorde, color: paleta.texto, fontSize: 20, textAlign: 'center' },
  campoAnioManual: { width: 92 },
  campoManualInvalido: { borderColor: '#dc2626' },
  separadorManual: { color: paleta.textoSecundario, fontSize: 22 },
  errorManual: { color: '#dc2626', fontSize: 12, textAlign: 'center', marginTop: 4 },
  seleccionRueda: { position: 'absolute', top: RELLENO_RUEDA, left: 0, right: 0, height: ALTURA_ITEM, borderRadius: 9, borderTopWidth: 1, borderBottomWidth: 1, borderColor: paleta.inputBorde },
  pie: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: paleta.borde, marginTop: 8, paddingTop: 10 },
  botonCancelar: { minHeight: 40, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.inputFondo },
  textoBotonCancelar: { color: paleta.texto, fontSize: 14, fontWeight: '500' },
  botonEstablecer: { minHeight: 40, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.primaria },
  botonEstablecerDeshabilitado: { opacity: 0.45 },
  textoBotonEstablecer: { color: colorTextoContraste(paleta.primaria), fontSize: 14, fontWeight: '600' },
});
