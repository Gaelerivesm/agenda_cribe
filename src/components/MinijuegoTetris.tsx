import TouchableHaptico from './TouchableHaptico';
import React, { useEffect, useMemo, useReducer } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { PanResponder, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tema, colorTextoContraste } from '../theme/tema';

const COLUMNAS = 10;
const FILAS = 20;
const FORMAS: number[][][] = [
  [[0, 1], [1, 1], [2, 1], [3, 1]],
  [[1, 1], [2, 1], [1, 2], [2, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [0, 1], [1, 1], [2, 1]],
  [[2, 0], [0, 1], [1, 1], [2, 1]],
];
const COLORES = ['#22D3EE', '#FACC15', '#C084FC', '#4ADE80', '#F472B6', '#60A5FA', '#FB923C'];
const tableroVacio = () => Array.from({ length: FILAS }, () => Array<number>(COLUMNAS).fill(-1));

interface Pieza {
  forma: number;
  bloques: number[][];
  x: number;
  y: number;
}

interface EstadoJuego {
  tablero: number[][];
  pieza: Pieza;
  siguienteForma: number;
  puntaje: number;
  lineas: number;
  pausado: boolean;
  terminado: boolean;
}

type Accion =
  | { tipo: 'mover'; x: number }
  | { tipo: 'tick'; proximaForma: number }
  | { tipo: 'bajar'; proximaForma: number }
  | { tipo: 'caidaInstantanea'; proximaForma: number }
  | { tipo: 'girar' }
  | { tipo: 'pausar' }
  | { tipo: 'reiniciar'; forma: number; siguienteForma: number };

const piezaNueva = (forma: number): Pieza => ({
  forma,
  bloques: FORMAS[forma],
  x: 3,
  y: 0,
});

const estadoInicial = (forma: number, siguienteForma: number): EstadoJuego => ({
  tablero: tableroVacio(),
  pieza: piezaNueva(forma),
  siguienteForma,
  puntaje: 0,
  lineas: 0,
  pausado: false,
  terminado: false,
});

const cabe = (tablero: number[][], pieza: Pieza) => pieza.bloques.every(([x, y]) => {
  const columna = pieza.x + x;
  const fila = pieza.y + y;
  return columna >= 0 && columna < COLUMNAS && fila < FILAS
    && (fila < 0 || tablero[fila][columna] === -1);
});

const fijarPieza = (
  estado: EstadoJuego,
  proximaForma: number,
  bonificacion = 0,
): EstadoJuego => {
  const tablero = estado.tablero.map(fila => [...fila]);
  const rebasaTablero = estado.pieza.bloques.some(([x, y]) => estado.pieza.y + y < 0);
  estado.pieza.bloques.forEach(([x, y]) => {
    const fila = estado.pieza.y + y;
    const columna = estado.pieza.x + x;
    if (fila >= 0 && fila < FILAS && columna >= 0 && columna < COLUMNAS) {
      tablero[fila][columna] = estado.pieza.forma;
    }
  });

  const filasCompletas = tablero.filter(fila => fila.every(celda => celda !== -1)).length;
  const tableroLimpio = tablero.filter(fila => fila.some(celda => celda === -1));
  while (tableroLimpio.length < FILAS) tableroLimpio.unshift(Array<number>(COLUMNAS).fill(-1));

  if (rebasaTablero) return { ...estado, tablero: tableroLimpio, terminado: true };

  const pieza = piezaNueva(estado.siguienteForma);
  if (!cabe(tableroLimpio, pieza)) {
    return { ...estado, tablero: tableroLimpio, terminado: true };
  }

  const puntajes = [0, 40, 100, 300, 1200];
  const nivel = Math.floor(estado.lineas / 10) + 1;
  return {
    ...estado,
    tablero: tableroLimpio,
    pieza,
    siguienteForma: proximaForma,
    lineas: estado.lineas + filasCompletas,
    puntaje: estado.puntaje + puntajes[filasCompletas] * nivel + bonificacion,
  };
};

const reducirJuego = (estado: EstadoJuego, accion: Accion): EstadoJuego => {
  if (accion.tipo === 'reiniciar') return estadoInicial(accion.forma, accion.siguienteForma);
  if (accion.tipo === 'pausar') return estado.terminado ? estado : { ...estado, pausado: !estado.pausado };
  if (estado.pausado || estado.terminado) return estado;

  if (accion.tipo === 'mover') {
    const pieza = { ...estado.pieza, x: estado.pieza.x + accion.x };
    return cabe(estado.tablero, pieza) ? { ...estado, pieza } : estado;
  }

  if (accion.tipo === 'girar') {
    if (estado.pieza.forma === 1) return estado;
    const bloques = estado.pieza.bloques.map(([x, y]) => [3 - y, x]);
    const ajustes = [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]];
    for (const [ajusteX, ajusteY] of ajustes) {
      const pieza = {
        ...estado.pieza,
        bloques,
        x: estado.pieza.x + ajusteX,
        y: estado.pieza.y + ajusteY,
      };
      if (cabe(estado.tablero, pieza)) return { ...estado, pieza };
    }
    return estado;
  }

  if (accion.tipo === 'caidaInstantanea') {
    let pieza = estado.pieza;
    let distancia = 0;
    while (cabe(estado.tablero, { ...pieza, y: pieza.y + 1 })) {
      pieza = { ...pieza, y: pieza.y + 1 };
      distancia += 1;
    }
    return fijarPieza({ ...estado, pieza }, accion.proximaForma, distancia * 2);
  }

  const piezaAbajo = { ...estado.pieza, y: estado.pieza.y + 1 };
  if (cabe(estado.tablero, piezaAbajo)) {
    return {
      ...estado,
      pieza: piezaAbajo,
      puntaje: estado.puntaje + (accion.tipo === 'bajar' ? 1 : 0),
    };
  }
  return fijarPieza(estado, accion.proximaForma);
};

const formaAleatoria = () => Math.floor(Math.random() * FORMAS.length);

interface Props {
  paleta: Tema;
  onSalir: () => void;
}

export default function MinijuegoTetris({ paleta, onSalir }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [juego, dispatch] = useReducer(reducirJuego, undefined, () => estadoInicial(formaAleatoria(), formaAleatoria()));
  const estilos = useMemo(() => crearStyles(paleta), [paleta]);
  const nivel = Math.floor(juego.lineas / 10) + 1;
  const tamanoCelda = Math.max(16, Math.floor(Math.min(
    (width - 48) / COLUMNAS,
    (height - insets.top - insets.bottom - 270) / FILAS,
  )));
  const intervalo = Math.max(90, 800 - (nivel - 1) * 65);

  useEffect(() => {
    if (juego.pausado || juego.terminado) return;
    const temporizador = setInterval(
      () => dispatch({ tipo: 'tick', proximaForma: formaAleatoria() }),
      intervalo,
    );
    return () => clearInterval(temporizador);
  }, [intervalo, juego.pausado, juego.terminado]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const manejarTecla = (evento: KeyboardEvent) => {
      const teclasControladas = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'x', 'X', 'p', 'P'];
      if (!teclasControladas.includes(evento.key)) return;
      evento.preventDefault();
      if (evento.key === 'ArrowLeft') dispatch({ tipo: 'mover', x: -1 });
      else if (evento.key === 'ArrowRight') dispatch({ tipo: 'mover', x: 1 });
      else if (evento.key === 'ArrowDown') dispatch({ tipo: 'bajar', proximaForma: formaAleatoria() });
      else if (evento.key === 'ArrowUp' || evento.key.toLowerCase() === 'x') dispatch({ tipo: 'girar' });
      else if (evento.key === ' ') dispatch({ tipo: 'caidaInstantanea', proximaForma: formaAleatoria() });
      else if (evento.key.toLowerCase() === 'p') dispatch({ tipo: 'pausar' });
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, []);

  const panResponder = useMemo(() => {
    const seguimiento = { eje: null as 'x' | 'y' | null, pasosX: 0, pasosY: 0, giroHecho: false };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, desplazamiento) =>
        Math.abs(desplazamiento.dx) > 12 || Math.abs(desplazamiento.dy) > 12,
      onPanResponderGrant: () => {
        seguimiento.eje = null;
        seguimiento.pasosX = 0;
        seguimiento.pasosY = 0;
        seguimiento.giroHecho = false;
      },
      onPanResponderMove: (_, desplazamiento) => {
        if (!seguimiento.eje && (Math.abs(desplazamiento.dx) > 16 || Math.abs(desplazamiento.dy) > 16)) {
          seguimiento.eje = Math.abs(desplazamiento.dx) > Math.abs(desplazamiento.dy) ? 'x' : 'y';
        }
        if (seguimiento.eje === 'x') {
          const pasos = Math.trunc(desplazamiento.dx / Math.max(16, tamanoCelda * 0.6));
          while (seguimiento.pasosX < pasos) {
            dispatch({ tipo: 'mover', x: 1 });
            seguimiento.pasosX += 1;
          }
          while (seguimiento.pasosX > pasos) {
            dispatch({ tipo: 'mover', x: -1 });
            seguimiento.pasosX -= 1;
          }
        } else if (seguimiento.eje === 'y' && desplazamiento.dy < -32 && !seguimiento.giroHecho) {
          dispatch({ tipo: 'girar' });
          seguimiento.giroHecho = true;
        } else if (seguimiento.eje === 'y' && desplazamiento.dy >= 0) {
          const pasos = Math.trunc(desplazamiento.dy / 24);
          while (seguimiento.pasosY < pasos) {
            dispatch({ tipo: 'bajar', proximaForma: formaAleatoria() });
            seguimiento.pasosY += 1;
          }
        }
      },
      onPanResponderTerminationRequest: () => false,
    });
  }, [tamanoCelda]);

  const tableroVisible = juego.tablero.map(fila => [...fila]);
  juego.pieza.bloques.forEach(([x, y]) => {
    const fila = juego.pieza.y + y;
    const columna = juego.pieza.x + x;
    if (fila >= 0 && fila < FILAS && columna >= 0 && columna < COLUMNAS) {
      tableroVisible[fila][columna] = juego.pieza.forma;
    }
  });

  const reiniciar = () => dispatch({ tipo: 'reiniciar', forma: formaAleatoria(), siguienteForma: formaAleatoria() });
  const bajar = () => dispatch({ tipo: 'bajar', proximaForma: formaAleatoria() });
  const caidaInstantanea = () => dispatch({ tipo: 'caidaInstantanea', proximaForma: formaAleatoria() });

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 14) }]}>
      <View style={estilos.encabezado}>
        <TouchableHaptico style={estilos.botonIcono} onPress={onSalir} accessibilityRole="button" accessibilityLabel="Volver a pacientes">
          <Ionicons name="chevron-back" size={24} color={paleta.texto} />
        </TouchableHaptico>
        <View style={estilos.tituloGrupo}>
          <Text style={estilos.titulo}>Tetris</Text>
          <Text style={estilos.subtitulo}>Paciente secreto</Text>
        </View>
        <TouchableHaptico style={estilos.botonIcono} onPress={reiniciar} accessibilityRole="button" accessibilityLabel="Reiniciar juego">
          <Ionicons name="refresh" size={21} color={paleta.texto} />
        </TouchableHaptico>
      </View>

      <View style={estilos.informacion}>
        <View style={estilos.marcadores}>
          <View style={estilos.marcador}>
            <Text style={estilos.etiquetaMarcador}>PUNTOS</Text>
            <Text style={estilos.valorMarcador}>{juego.puntaje}</Text>
          </View>
          <View style={estilos.marcador}>
            <Text style={estilos.etiquetaMarcador}>LÍNEAS</Text>
            <Text style={estilos.valorMarcador}>{juego.lineas}</Text>
          </View>
          <View style={estilos.marcador}>
            <Text style={estilos.etiquetaMarcador}>NIVEL</Text>
            <Text style={estilos.valorMarcador}>{nivel}</Text>
          </View>
        </View>
        <View style={estilos.siguiente}>
          <Text style={estilos.etiquetaMarcador}>SIGUIENTE</Text>
          <View style={estilos.vistaPreviaPieza}>
            {Array.from({ length: 4 }, (_, fila) => (
              <View key={fila} style={estilos.filaPrevia}>
                {Array.from({ length: 4 }, (_, columna) => {
                  const ocupado = FORMAS[juego.siguienteForma].some(([x, y]) => x === columna && y === fila);
                  return (
                    <View
                      key={columna}
                      style={[
                        estilos.celdaPrevia,
                        ocupado && { backgroundColor: COLORES[juego.siguienteForma], borderColor: paleta.tarjeta },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        </View>
        <TouchableHaptico
          style={estilos.botonPausa}
          onPress={() => dispatch({ tipo: 'pausar' })}
          accessibilityRole="button"
          accessibilityLabel={juego.pausado ? 'Continuar juego' : 'Pausar juego'}
        >
          <Ionicons name={juego.pausado ? 'play' : 'pause'} size={20} color={colorTextoContraste(paleta.primaria)} />
        </TouchableHaptico>
      </View>

      <View
        {...panResponder.panHandlers}
        style={[estilos.marcoTablero, { width: tamanoCelda * COLUMNAS, height: tamanoCelda * FILAS }]}
        accessibilityLabel="Tablero. Desliza horizontalmente para mover y hacia arriba para girar."
      >
        {tableroVisible.map((fila, indiceFila) => (
          <View key={indiceFila} style={estilos.filaTablero}>
            {fila.map((celda, indiceColumna) => (
              <View
                key={indiceColumna}
                style={[
                  estilos.celda,
                  { width: tamanoCelda, height: tamanoCelda },
                  celda >= 0 && { backgroundColor: COLORES[celda], borderColor: '#0B1020' },
                ]}
              />
            ))}
          </View>
        ))}
        {juego.pausado || juego.terminado ? (
          <View style={estilos.capaJuego}>
            <Text style={estilos.textoCapa}>{juego.terminado ? 'Fin del juego' : 'Pausa'}</Text>
            {juego.terminado ? (
              <TouchableHaptico style={estilos.botonReintentar} onPress={reiniciar}>
                <Text style={estilos.textoReintentar}>Jugar otra vez</Text>
              </TouchableHaptico>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={estilos.controles}>
        <TouchableHaptico style={estilos.botonControl} onPress={() => dispatch({ tipo: 'mover', x: -1 })} accessibilityRole="button" accessibilityLabel="Mover pieza a la izquierda">
          <Ionicons name="chevron-back" size={24} color={paleta.texto} />
        </TouchableHaptico>
        <TouchableHaptico style={estilos.botonControl} onPress={bajar} accessibilityRole="button" accessibilityLabel="Caída suave">
          <Ionicons name="chevron-down" size={24} color={paleta.texto} />
        </TouchableHaptico>
        <TouchableHaptico style={estilos.botonControl} onPress={() => dispatch({ tipo: 'girar' })} accessibilityRole="button" accessibilityLabel="Girar pieza">
          <Ionicons name="sync" size={22} color={paleta.texto} />
        </TouchableHaptico>
        <TouchableHaptico style={estilos.botonControl} onPress={caidaInstantanea} accessibilityRole="button" accessibilityLabel="Caída instantánea">
          <Ionicons name="download" size={22} color={paleta.texto} />
        </TouchableHaptico>
        <TouchableHaptico style={estilos.botonControl} onPress={() => dispatch({ tipo: 'mover', x: 1 })} accessibilityRole="button" accessibilityLabel="Mover pieza a la derecha">
          <Ionicons name="chevron-forward" size={24} color={paleta.texto} />
        </TouchableHaptico>
      </View>
      <Text style={estilos.instruccion}>Desliza a los lados para mover y hacia arriba para girar. Desliza hacia abajo para acelerar.</Text>
    </View>
  );
}

const crearStyles = (paleta: Tema) => StyleSheet.create({
  pantalla: { flex: 1, alignItems: 'center', justifyContent: 'space-between', backgroundColor: paleta.fondo, paddingHorizontal: 20 },
  encabezado: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  botonIcono: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde },
  tituloGrupo: { alignItems: 'center' },
  titulo: { fontSize: 22, fontWeight: '800', color: paleta.texto },
  subtitulo: { fontSize: 12, color: paleta.textoSecundario, marginTop: 1 },
  informacion: { width: '100%', maxWidth: 340, flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  marcadores: { flex: 1, flexDirection: 'row', gap: 5 },
  marcador: { flex: 1, minHeight: 50, justifyContent: 'center', paddingHorizontal: 7, borderRadius: 10, backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde },
  etiquetaMarcador: { color: paleta.textoSecundario, fontSize: 9, fontWeight: '700', letterSpacing: 0.3 },
  valorMarcador: { color: paleta.texto, fontSize: 16, fontWeight: '700', marginTop: 2 },
  siguiente: { height: 54, width: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde },
  vistaPreviaPieza: { marginTop: 1 },
  filaPrevia: { height: 8, flexDirection: 'row' },
  celdaPrevia: { width: 8, height: 8, borderWidth: 0.5, borderColor: '#28344B' },
  botonPausa: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.primaria },
  marcoTablero: { overflow: 'hidden', borderWidth: 2, borderColor: '#43516E', borderRadius: 5, backgroundColor: '#0B1020' },
  filaTablero: { flexDirection: 'row' },
  celda: { borderWidth: 0.5, borderColor: '#26324A', backgroundColor: '#101A2D' },
  capaJuego: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(7, 11, 24, 0.86)' },
  textoCapa: { color: '#F8FAFC', fontSize: 24, fontWeight: '800' },
  botonReintentar: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: paleta.primaria },
  textoReintentar: { color: colorTextoContraste(paleta.primaria), fontWeight: '700' },
  controles: { width: '100%', maxWidth: 340, flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  botonControl: { width: 52, height: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: paleta.tarjeta, borderWidth: 1, borderColor: paleta.borde },
  instruccion: { maxWidth: 310, color: paleta.textoSecundario, fontSize: 11, textAlign: 'center', lineHeight: 16, marginTop: 4, marginBottom: 3 },
});
