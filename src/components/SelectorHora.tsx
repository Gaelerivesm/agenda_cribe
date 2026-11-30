import TouchableHaptico from './TouchableHaptico';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colorTextoContraste, Tema } from '../theme/tema';
import { useAuth } from '../context/AuthContext';
import { reproducirHaptico } from '../utils/retroalimentacion';

const ALTURA_ITEM = 48;
const ALTURA_RUEDA = ALTURA_ITEM * 3;
const RELLENO_RUEDA = (ALTURA_RUEDA - ALTURA_ITEM) / 2;
const HORAS_12 = Array.from({ length: 12 }, (_, indice) => indice + 1);
const HORAS_24 = Array.from({ length: 24 }, (_, indice) => indice);
const MINUTOS = Array.from({ length: 60 }, (_, indice) => indice);

type Meridiano = 'AM' | 'PM';

interface Props {
  value: string;
  onChange: (hora: string) => void;
  onValidityChange: (valida: boolean) => void;
  paleta: Tema;
}

function leerHora(value: string) {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!coincidencia) return null;
  const hora24 = Number(coincidencia[1]);
  return {
    hora: hora24,
    minuto: Number(coincidencia[2]),
  };
}

export default function SelectorHora({ value, onChange, onValidityChange, paleta }: Props) {
  const { usuarioActual } = useAuth();
  const horaScroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const minutoScroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [horaInicial] = useState(() => new Date());
  const horaExterna = leerHora(value);
  const [formato24, setFormato24] = useState(false);
  const hora24Actual = horaExterna?.hora ?? horaInicial.getHours();
  const hora = formato24 ? hora24Actual : hora24Actual % 12 || 12;
  const minuto = horaExterna?.minuto ?? horaInicial.getMinutes();
  const meridiano: Meridiano = hora24Actual < 12 ? 'AM' : 'PM';
  const indiceHoraActual = formato24 ? hora : hora - 1;
  const ultimoIndiceProcesado = useRef({ hora: indiceHoraActual, minuto });
  const ultimoIndiceHaptico = useRef({ hora: indiceHoraActual, minuto });
  const ruedaActiva = useRef({ hora: false, minuto: false });
  const temporizadorFinRueda = useRef<{ hora?: ReturnType<typeof setTimeout>; minuto?: ReturnType<typeof setTimeout> }>({});
  const [modoManual, setModoManual] = useState(false);
  const [horaManual, setHoraManual] = useState(String(hora).padStart(2, '0'));
  const [minutoManual, setMinutoManual] = useState(String(minuto).padStart(2, '0'));
  const [manualInvalido, setManualInvalido] = useState(false);
  const styles = useMemo(() => crearStyles(paleta), [paleta]);

  const cancelarFinRueda = (tipo: 'hora' | 'minuto') => {
    const temporizador = temporizadorFinRueda.current[tipo];
    if (temporizador) clearTimeout(temporizador);
    delete temporizadorFinRueda.current[tipo];
  };

  const iniciarRueda = (tipo: 'hora' | 'minuto') => {
    cancelarFinRueda(tipo);
    ruedaActiva.current[tipo] = true;
  };

  const finalizarRueda = (tipo: 'hora' | 'minuto') => {
    cancelarFinRueda(tipo);
    ruedaActiva.current[tipo] = false;
  };

  const programarFinRueda = (tipo: 'hora' | 'minuto', demora: number) => {
    cancelarFinRueda(tipo);
    temporizadorFinRueda.current[tipo] = setTimeout(() => finalizarRueda(tipo), demora);
  };

  useEffect(() => {
    if (!ruedaActiva.current.hora) {
      ultimoIndiceProcesado.current.hora = indiceHoraActual;
      ultimoIndiceHaptico.current.hora = indiceHoraActual;
      horaScroll.current?.scrollTo({ y: indiceHoraActual * ALTURA_ITEM, animated: false });
    }
    if (!ruedaActiva.current.minuto) {
      ultimoIndiceProcesado.current.minuto = minuto;
      ultimoIndiceHaptico.current.minuto = minuto;
      minutoScroll.current?.scrollTo({ y: minuto * ALTURA_ITEM, animated: false });
    }
  }, [hora, minuto, formato24, indiceHoraActual]);

  useEffect(() => () => {
    const temporizadores = temporizadorFinRueda.current;
    if (temporizadores.hora) clearTimeout(temporizadores.hora);
    if (temporizadores.minuto) clearTimeout(temporizadores.minuto);
  }, []);

  const emitirHora = (nuevaHora: number, nuevoMinuto: number, nuevoMeridiano: Meridiano) => {
    const hora24 = formato24 ? nuevaHora : (nuevaHora % 12) + (nuevoMeridiano === 'PM' ? 12 : 0);
    onChange(`${String(hora24).padStart(2, '0')}:${String(nuevoMinuto).padStart(2, '0')}`);
  };

  const aplicarIndice = (tipo: 'hora' | 'minuto', indice: number) => {
    if (ultimoIndiceProcesado.current[tipo] === indice) return;
    ultimoIndiceProcesado.current[tipo] = indice;
    if (ultimoIndiceHaptico.current[tipo] !== indice) {
      reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
      ultimoIndiceHaptico.current[tipo] = indice;
    }
    const nuevaHora = tipo === 'hora' ? indice + (formato24 ? 0 : 1) : hora;
    const nuevoMinuto = tipo === 'minuto' ? indice : minuto;
    setHoraManual(String(nuevaHora).padStart(2, '0'));
    setMinutoManual(String(nuevoMinuto).padStart(2, '0'));
    setManualInvalido(false);
    onValidityChange(true);
    emitirHora(nuevaHora, nuevoMinuto, meridiano);
  };

  const actualizarRueda = (tipo: 'hora' | 'minuto', evento: NativeSyntheticEvent<NativeScrollEvent>) => {
    const indice = Math.max(0, Math.min(tipo === 'hora' ? (formato24 ? 23 : 11) : 59, Math.round(evento.nativeEvent.contentOffset.y / ALTURA_ITEM)));
    aplicarIndice(tipo, indice);
  };

  const seleccionarIndice = (tipo: 'hora' | 'minuto', indice: number) => {
    if (ultimoIndiceProcesado.current[tipo] === indice) return;
    iniciarRueda(tipo);
    const scroll = tipo === 'hora' ? horaScroll : minutoScroll;
    scroll.current?.scrollTo({ y: indice * ALTURA_ITEM, animated: true });
    aplicarIndice(tipo, indice);
    programarFinRueda(tipo, 500);
  };

  const actualizarManual = (nuevoValor: string, tipo: 'hora' | 'minuto') => {
    const digitos = nuevoValor.replace(/\D/g, '').slice(0, 2);
    const nuevaHoraManual = tipo === 'hora' ? digitos : horaManual;
    const nuevoMinutoManual = tipo === 'minuto' ? digitos : minutoManual;
    if (tipo === 'hora') setHoraManual(digitos);
    else setMinutoManual(digitos);

    const horaNumerica = Number(nuevaHoraManual);
    const minutoNumerico = Number(nuevoMinutoManual);
    const valido = nuevaHoraManual.length > 0 && nuevoMinutoManual.length > 0
      && horaNumerica >= (formato24 ? 0 : 1) && horaNumerica <= (formato24 ? 23 : 12)
      && minutoNumerico >= 0 && minutoNumerico <= 59;
    setManualInvalido(!valido && (nuevaHoraManual.length > 0 || nuevoMinutoManual.length > 0));
    onValidityChange(valido);
    if (valido) emitirHora(horaNumerica, minutoNumerico, meridiano);
  };

  const cambiarMeridiano = (nuevoMeridiano: Meridiano) => {
    emitirHora(hora, minuto, nuevoMeridiano);
  };

  const cambiarFormato = (nuevoFormato24: boolean) => {
    setFormato24(nuevoFormato24);
    const horaVisible = nuevoFormato24 ? hora24Actual : hora24Actual % 12 || 12;
    setHoraManual(String(horaVisible).padStart(2, '0'));
    setMinutoManual(String(minuto).padStart(2, '0'));
    setManualInvalido(false);
    onValidityChange(true);
  };

  const alternarModo = () => {
    if (modoManual) {
      setHoraManual(String(hora).padStart(2, '0'));
      setMinutoManual(String(minuto).padStart(2, '0'));
    }
    setModoManual(actual => !actual);
    setManualInvalido(false);
    onValidityChange(true);
  };

  const renderRueda = (tipo: 'hora' | 'minuto', valores: number[], seleccionado: number) => (
    <View style={styles.ruedaContenedor}>
      <ScrollView
        ref={tipo === 'hora' ? horaScroll : minutoScroll}
        style={styles.rueda}
        contentContainerStyle={styles.contenidoRueda}
        scrollEnabled
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        bounces={false}
        snapToInterval={ALTURA_ITEM}
        snapToAlignment="start"
        decelerationRate="fast"
        onScrollBeginDrag={() => iniciarRueda(tipo)}
        onMomentumScrollBegin={() => iniciarRueda(tipo)}
        onScrollEndDrag={evento => {
          actualizarRueda(tipo, evento);
          programarFinRueda(tipo, 250);
        }}
        onMomentumScrollEnd={evento => {
          actualizarRueda(tipo, evento);
          finalizarRueda(tipo);
        }}
      >
        {valores.map(opcion => {
          const indice = tipo === 'hora' ? opcion - (formato24 ? 0 : 1) : opcion;
          const esSeleccionado = opcion === seleccionado;
          return (
            <TouchableHaptico
              key={opcion}
              style={styles.itemRueda}
              onPress={() => seleccionarIndice(tipo, indice)}
              disabled={esSeleccionado}
              activeOpacity={1}
              intensidadHaptica="desactivada"
              accessibilityRole="button"
              accessibilityLabel={`Seleccionar ${tipo} ${String(opcion).padStart(2, '0')}`}
              accessibilityState={{ selected: esSeleccionado }}
            >
              <Text style={[styles.textoRueda, esSeleccionado && styles.textoRuedaSeleccionado]}>
                {String(opcion).padStart(2, '0')}
              </Text>
            </TouchableHaptico>
          );
        })}
      </ScrollView>
      <View pointerEvents="none" style={styles.seleccionRueda} />
    </View>
  );

  return (
    <View style={styles.contenedor}>
      <View style={styles.ruedas}>
        {modoManual ? (
          <View style={styles.entradaManual}>
            <TextInput
              style={[styles.campoManual, manualInvalido && styles.campoManualInvalido]}
              value={horaManual}
              onChangeText={texto => actualizarManual(texto, 'hora')}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel={formato24 ? 'Hora, entre 0 y 23' : 'Hora, entre 1 y 12'}
            />
            <Text style={styles.separador}>:</Text>
            <TextInput
              style={[styles.campoManual, manualInvalido && styles.campoManualInvalido]}
              value={minutoManual}
              onChangeText={texto => actualizarManual(texto, 'minuto')}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel="Minutos, entre 00 y 59"
            />
          </View>
        ) : (
          <>
            {renderRueda('hora', formato24 ? HORAS_24 : HORAS_12, hora)}
            <Text style={styles.separador}>:</Text>
            {renderRueda('minuto', MINUTOS, minuto)}
          </>
        )}

        <View style={styles.controles}>
          {!formato24 ? (['AM', 'PM'] as Meridiano[]).map(opcion => (
            <TouchableHaptico
              key={opcion}
              style={[styles.botonMeridiano, meridiano === opcion && styles.botonMeridianoActivo]}
              onPress={() => cambiarMeridiano(opcion)}
              accessibilityRole="button"
              accessibilityState={{ selected: meridiano === opcion }}
            >
              <Text style={[styles.textoMeridiano, meridiano === opcion && styles.textoMeridianoActivo]}>{opcion}</Text>
            </TouchableHaptico>
          )) : null}
          <TouchableHaptico
            style={styles.botonTeclado}
            onPress={alternarModo}
            accessibilityRole="button"
            accessibilityLabel={modoManual ? 'Elegir hora con rueda' : 'Escribir la hora'}
          >
            <Ionicons name={modoManual ? 'time-outline' : 'keypad-outline'} size={21} color={paleta.textoSecundario} />
          </TouchableHaptico>
        </View>
      </View>

      <View style={styles.formato}>
        <Text style={[styles.textoFormato, !formato24 && styles.textoFormatoActivo]}>12 h</Text>
        <Switch
          value={formato24}
          onValueChange={valor => { reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja'); cambiarFormato(valor); }}
          trackColor={{ false: paleta.inputBorde, true: paleta.primaria }}
          thumbColor={paleta.tarjeta}
          accessibilityLabel="Formato de hora de 12 o 24 horas"
        />
        <Text style={[styles.textoFormato, formato24 && styles.textoFormatoActivo]}>24 h</Text>
      </View>
    </View>
  );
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
