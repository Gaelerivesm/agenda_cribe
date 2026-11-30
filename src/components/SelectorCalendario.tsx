import TouchableHaptico from './TouchableHaptico';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colorTextoContraste, obtenerPaleta } from '../theme/tema';
import { useAuth } from '../context/AuthContext';
import { reproducirHaptico } from '../utils/retroalimentacion';

const ALTURA_ITEM = 48;
const ALTURA_RUEDA = ALTURA_ITEM * 3;
const RELLENO_RUEDA = (ALTURA_RUEDA - ALTURA_ITEM) / 2;
const ANIO_MINIMO = 1900;
const ANIO_MAXIMO = 2100;
const ANIOS = Array.from({ length: ANIO_MAXIMO - ANIO_MINIMO + 1 }, (_, indice) => ANIO_MINIMO + indice);
const DIAS = Array.from({ length: 31 }, (_, indice) => indice + 1);

interface Props {
  value: string;
  onChange: (fecha: string) => void;
  onCancel?: () => void;
  paleta: ReturnType<typeof obtenerPaleta>;
  maximumDate?: Date;
  initialDate?: Date;
}

interface FechaPartes {
  anio: number;
  mes: number;
  dia: number;
}

type ColumnaFecha = keyof FechaPartes;

const crearFechaTexto = ({ anio, mes, dia }: FechaPartes) =>
  `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

const leerFecha = (valor: string): FechaPartes | null => {
  const resultado = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!resultado) return null;
  const partes = { anio: Number(resultado[1]), mes: Number(resultado[2]), dia: Number(resultado[3]) };
  const diasMes = new Date(partes.anio, partes.mes, 0).getDate();
  return partes.mes >= 1 && partes.mes <= 12 && partes.dia >= 1 && partes.dia <= diasMes ? partes : null;
};

const diasEnMes = (anio: number, mes: number) => new Date(anio, mes, 0).getDate();
const baseColumna = (columna: ColumnaFecha) => columna === 'anio' ? ANIO_MINIMO : 1;

export default function SelectorCalendario({ value, onChange, onCancel, paleta, maximumDate, initialDate }: Props) {
  const { usuarioActual } = useAuth();
  const estilos = useMemo(() => crearStyles(paleta), [paleta]);
  const anioScroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const mesScroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const diaScroll = useRef<React.ElementRef<typeof ScrollView>>(null);
  const referencias = useMemo(() => ({ anio: anioScroll, mes: mesScroll, dia: diaScroll }), [anioScroll, mesScroll, diaScroll]);
  const valoresIniciales = leerFecha(value)
    ?? (initialDate ? { anio: initialDate.getFullYear(), mes: initialDate.getMonth() + 1, dia: initialDate.getDate() } : null)
    ?? (() => {
      const hoy = new Date();
      return { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1, dia: hoy.getDate() };
    })();
  const maximo = maximumDate
    ? { anio: maximumDate.getFullYear(), mes: maximumDate.getMonth() + 1, dia: maximumDate.getDate() }
    : null;
  const limitarFecha = (fecha: FechaPartes): FechaPartes => {
    const dia = Math.min(fecha.dia, diasEnMes(fecha.anio, fecha.mes));
    const limitada = { ...fecha, dia };
    return maximo && crearFechaTexto(limitada) > crearFechaTexto(maximo) ? { ...maximo } : limitada;
  };
  const [borrador, setBorrador] = useState(() => limitarFecha(valoresIniciales));
  const indiceProcesado = useRef<FechaPartes>({ ...borrador });
  const indiceHaptico = useRef<FechaPartes>({ ...borrador });
  const desplazamientos = useRef<Record<ColumnaFecha, number>>({
    anio: (borrador.anio - ANIO_MINIMO) * ALTURA_ITEM,
    mes: (borrador.mes - 1) * ALTURA_ITEM,
    dia: (borrador.dia - 1) * ALTURA_ITEM,
  });
  const ruedaActiva = useRef<Record<ColumnaFecha, boolean>>({ anio: false, mes: false, dia: false });
  const temporizadores = useRef<Partial<Record<ColumnaFecha, ReturnType<typeof setTimeout>>>>({});
  const [modoManual, setModoManual] = useState(false);
  const [fechaManual, setFechaManual] = useState({
    dia: String(borrador.dia).padStart(2, '0'),
    mes: String(borrador.mes).padStart(2, '0'),
    anio: String(borrador.anio),
  });
  const [fechaManualInvalida, setFechaManualInvalida] = useState(false);

  const cancelarFinRueda = (columna: ColumnaFecha) => {
    const temporizador = temporizadores.current[columna];
    if (temporizador) clearTimeout(temporizador);
    delete temporizadores.current[columna];
  };

  const iniciarRueda = (columna: ColumnaFecha) => {
    cancelarFinRueda(columna);
    ruedaActiva.current[columna] = true;
  };

  const finalizarRueda = (columna: ColumnaFecha) => {
    cancelarFinRueda(columna);
    ruedaActiva.current[columna] = false;
  };

  const aplicarDesplazamientoFinal = (columna: ColumnaFecha) => {
    const indice = Math.max(0, Math.min(
      valoresPorColumna[columna].length - 1,
      Math.round(desplazamientos.current[columna] / ALTURA_ITEM),
    ));
    actualizarColumna(columna, indice + baseColumna(columna));
  };

  const programarFinRueda = (columna: ColumnaFecha) => {
    cancelarFinRueda(columna);
    temporizadores.current[columna] = setTimeout(() => {
      aplicarDesplazamientoFinal(columna);
      finalizarRueda(columna);
    }, 450);
  };

  useEffect(() => () => {
    Object.values(temporizadores.current).forEach(temporizador => {
      if (temporizador) clearTimeout(temporizador);
    });
  }, []);

  useEffect(() => {
    (Object.keys(referencias) as ColumnaFecha[]).forEach(columna => {
      if (!ruedaActiva.current[columna]) {
        const desplazamiento = (borrador[columna] - baseColumna(columna)) * ALTURA_ITEM;
        desplazamientos.current[columna] = desplazamiento;
        referencias[columna].current?.scrollTo({ y: desplazamiento, animated: false });
      }
    });
  }, [borrador, referencias]);

  const maxDiaPermitido = (anio: number, mes: number) => {
    const limiteMes = diasEnMes(anio, mes);
    if (!maximo || anio < maximo.anio || (anio === maximo.anio && mes < maximo.mes)) return limiteMes;
    if (anio === maximo.anio && mes === maximo.mes) return Math.min(limiteMes, maximo.dia);
    return 0;
  };

  const actualizarColumna = (columna: ColumnaFecha, valor: number) => {
    let siguiente: FechaPartes = { ...indiceProcesado.current, [columna]: valor };
    siguiente.dia = Math.min(siguiente.dia, diasEnMes(siguiente.anio, siguiente.mes));
    if (maximo && crearFechaTexto(siguiente) > crearFechaTexto(maximo)) {
      siguiente = { ...maximo };
    }

    const anterior = indiceProcesado.current;
    if (anterior[columna] === siguiente[columna] && anterior.dia === siguiente.dia
      && anterior.mes === siguiente.mes && anterior.anio === siguiente.anio) return;
    indiceProcesado.current = siguiente;
    setBorrador(siguiente);

    if (indiceHaptico.current[columna] !== siguiente[columna]) {
      reproducirHaptico(usuarioActual?.intensidadHaptica ?? 'baja');
      indiceHaptico.current[columna] = siguiente[columna];
    }
    (Object.keys(referencias) as ColumnaFecha[]).forEach(nombre => {
      if (nombre !== columna && siguiente[nombre] !== anterior[nombre]) {
        const desplazamiento = (siguiente[nombre] - baseColumna(nombre)) * ALTURA_ITEM;
        desplazamientos.current[nombre] = desplazamiento;
        referencias[nombre].current?.scrollTo({ y: desplazamiento, animated: false });
        indiceHaptico.current[nombre] = siguiente[nombre];
      }
    });
  };

  const valoresPorColumna: Record<ColumnaFecha, number[]> = {
    anio: ANIOS.filter(anio => !maximo || anio <= maximo.anio),
    mes: Array.from({ length: 12 }, (_, i) => i + 1)
      .filter(mes => !maximo || borrador.anio < maximo.anio || mes <= maximo.mes),
    dia: DIAS.filter(dia => dia <= maxDiaPermitido(borrador.anio, borrador.mes)),
  };
  const textoVistaPrevia = `${String(borrador.dia).padStart(2, '0')} / ${String(borrador.mes).padStart(2, '0')} / ${borrador.anio}`;
  const cambiarFechaManual = (columna: ColumnaFecha, texto: string) => {
    const maxLength = columna === 'anio' ? 4 : 2;
    const digitos = texto.replace(/\D/g, '').slice(0, maxLength);
    const siguienteManual = { ...fechaManual, [columna]: digitos };
    setFechaManual(siguienteManual);
    const dia = Number(siguienteManual.dia);
    const mes = Number(siguienteManual.mes);
    const anio = Number(siguienteManual.anio);
    const candidata = { anio, mes, dia };
    const valida = siguienteManual.dia.length === 2
      && siguienteManual.mes.length === 2
      && siguienteManual.anio.length === 4
      && anio >= ANIO_MINIMO && anio <= ANIO_MAXIMO
      && mes >= 1 && mes <= 12
      && dia >= 1 && dia <= diasEnMes(anio, mes)
      && (!maximo || crearFechaTexto(candidata) <= crearFechaTexto(maximo));
    setFechaManualInvalida(!valida);
    if (!valida) return;

    indiceProcesado.current = candidata;
    setBorrador(candidata);
    (Object.keys(referencias) as ColumnaFecha[]).forEach(nombre => {
      const desplazamiento = (candidata[nombre] - baseColumna(nombre)) * ALTURA_ITEM;
      desplazamientos.current[nombre] = desplazamiento;
      referencias[nombre].current?.scrollTo({ y: desplazamiento, animated: false });
    });
  };

  const renderRueda = (columna: ColumnaFecha, etiqueta: string) => {
    const valores = valoresPorColumna[columna];
    const desplazamientoInicial = baseColumna(columna);
    return (
      <View key={columna} style={estilos.columna}>
        <Text style={estilos.etiquetaColumna}>{etiqueta}</Text>
        <View style={estilos.ruedaContenedor}>
          <ScrollView
            ref={referencias[columna]}
            style={estilos.rueda}
            contentContainerStyle={estilos.contenidoRueda}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            bounces={false}
            snapToInterval={ALTURA_ITEM}
            snapToAlignment="start"
            decelerationRate="fast"
            onScrollBeginDrag={() => iniciarRueda(columna)}
            onMomentumScrollBegin={() => iniciarRueda(columna)}
            onScroll={evento => {
              desplazamientos.current[columna] = Math.max(0, evento.nativeEvent.contentOffset.y);
            }}
            onScrollEndDrag={evento => {
              desplazamientos.current[columna] = Math.max(0, evento.nativeEvent.contentOffset.y);
              aplicarDesplazamientoFinal(columna);
              programarFinRueda(columna);
            }}
            onMomentumScrollEnd={evento => {
              desplazamientos.current[columna] = Math.max(0, evento.nativeEvent.contentOffset.y);
              aplicarDesplazamientoFinal(columna);
              finalizarRueda(columna);
            }}
          >
            {valores.map(opcion => {
              return (
                <TouchableHaptico
                  key={opcion}
                  style={estilos.itemRueda}
                  onPress={() => {
                    iniciarRueda(columna);
                    desplazamientos.current[columna] = (opcion - desplazamientoInicial) * ALTURA_ITEM;
                    referencias[columna].current?.scrollTo({ y: desplazamientos.current[columna], animated: true });
                    actualizarColumna(columna, opcion);
                    programarFinRueda(columna);
                  }}
                  activeOpacity={1}
                  intensidadHaptica="desactivada"
                  accessibilityRole="button"
                  accessibilityLabel={`${etiqueta} ${String(opcion).padStart(2, '0')}`}
                  accessibilityState={{ selected: borrador[columna] === opcion }}
                >
                  <Text style={[
                    estilos.textoRueda,
                    borrador[columna] === opcion && estilos.textoRuedaSeleccionado,
                  ]}>
                    {String(opcion).padStart(columna === 'anio' ? 4 : 2, '0')}
                  </Text>
                </TouchableHaptico>
              );
            })}
          </ScrollView>
          <View pointerEvents="none" style={estilos.seleccionRueda} />
        </View>
      </View>
    );
  };

  return (
    <View style={estilos.contenedor}>
      <View style={estilos.vistaPrevia}>
        <Text style={estilos.textoVistaPrevia}>{textoVistaPrevia}</Text>
        <TouchableHaptico
          style={estilos.botonModo}
          onPress={() => {
            setModoManual(actual => !actual);
            setFechaManual({
              dia: String(borrador.dia).padStart(2, '0'),
              mes: String(borrador.mes).padStart(2, '0'),
              anio: String(borrador.anio),
            });
            setFechaManualInvalida(false);
          }}
          accessibilityRole="button"
          accessibilityLabel={modoManual ? 'Elegir fecha con ruedas' : 'Escribir fecha manualmente'}
        >
          <Ionicons name={modoManual ? 'calendar-outline' : 'keypad-outline'} size={19} color={paleta.textoSecundario} />
        </TouchableHaptico>
      </View>
      {modoManual ? (
        <View>
          <View style={estilos.entradaManual}>
            <TextInput
              style={[estilos.campoManual, fechaManualInvalida && estilos.campoManualInvalido]}
              value={fechaManual.dia}
              onChangeText={texto => cambiarFechaManual('dia', texto)}
              placeholder="DD"
              placeholderTextColor={paleta.textoSecundario}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel="Día"
            />
            <Text style={estilos.separadorManual}>/</Text>
            <TextInput
              style={[estilos.campoManual, fechaManualInvalida && estilos.campoManualInvalido]}
              value={fechaManual.mes}
              onChangeText={texto => cambiarFechaManual('mes', texto)}
              placeholder="MM"
              placeholderTextColor={paleta.textoSecundario}
              keyboardType="number-pad"
              maxLength={2}
              selectTextOnFocus
              accessibilityLabel="Mes"
            />
            <Text style={estilos.separadorManual}>/</Text>
            <TextInput
              style={[estilos.campoManual, estilos.campoAnioManual, fechaManualInvalida && estilos.campoManualInvalido]}
              value={fechaManual.anio}
              onChangeText={texto => cambiarFechaManual('anio', texto)}
              placeholder="AAAA"
              placeholderTextColor={paleta.textoSecundario}
              keyboardType="number-pad"
              maxLength={4}
              selectTextOnFocus
              accessibilityLabel="Año"
            />
          </View>
          {fechaManualInvalida && Object.values(fechaManual).some(Boolean) ? <Text style={estilos.errorManual}>Escribe una fecha válida{maximo ? ' que no sea futura' : ''}.</Text> : null}
        </View>
      ) : (
        <View style={estilos.ruedas}>
          {renderRueda('dia', 'Día')}
          {renderRueda('mes', 'Mes')}
          {renderRueda('anio', 'Año')}
        </View>
      )}
      <View style={estilos.pie}>
        <TouchableHaptico style={estilos.botonCancelar} onPress={onCancel} accessibilityRole="button">
          <Text style={estilos.textoBotonCancelar}>Cancelar</Text>
        </TouchableHaptico>
        <TouchableHaptico
          style={[estilos.botonEstablecer, modoManual && fechaManualInvalida && estilos.botonEstablecerDeshabilitado]}
          onPress={() => {
            if (modoManual && fechaManualInvalida) return;
            onChange(crearFechaTexto(borrador));
          }}
          disabled={modoManual && fechaManualInvalida}
          accessibilityRole="button"
        >
          <Text style={estilos.textoBotonEstablecer}>Establecer</Text>
        </TouchableHaptico>
      </View>
    </View>
  );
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
