import React, { memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, Platform, StyleSheet, Text, View } from 'react-native';
import TouchableHaptico from './TouchableHaptico';
import { Tema } from '../theme/tema';
import { useAuth } from '../context/AuthContext';
import { reproducirHaptico } from '../utils/retroalimentacion';
export const ALTURA_ITEM = 48;
const ALTO = ALTURA_ITEM * 3;
interface Props {
  valores: number[]; value: number; etiqueta: string; paleta: Tema;
  onChange: (valor: number) => void;
  onInteractionChange: (activa: boolean) => void;
}
/** Una rueda solo confirma gestos de usuario, nunca eventos de scroll programático. */
function RuedaSelector({ valores, value, etiqueta, paleta, onChange, onInteractionChange }: Props) {
  const { usuarioActual } = useAuth();
  const lista = useRef<React.ElementRef<typeof FlatList<number>>>(null);
  const activa = useRef(false);
  const tocando = useRef(false);
  const offset = useRef(Math.max(0, valores.indexOf(value)) * ALTURA_ITEM);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacks = useRef({ onChange, onInteractionChange, valores, value, usuarioActual });
  useLayoutEffect(() => { callbacks.current = { onChange, onInteractionChange, valores, value, usuarioActual }; });
  const inicial = Math.max(0, valores.indexOf(value));
  useLayoutEffect(() => {
    if (!activa.current && !tocando.current) lista.current?.scrollToOffset({ offset: inicial * ALTURA_ITEM, animated: false });
  });
  const cancelarTimer = useCallback(() => { if (timer.current) clearTimeout(timer.current); }, []);
  const confirmar = useCallback((valor: number) => {
    cancelarTimer();
    activa.current = false;
    tocando.current = false;
    const datos = callbacks.current;
    const indice = Math.max(0, datos.valores.indexOf(valor));
    offset.current = indice * ALTURA_ITEM;
    lista.current?.scrollToOffset({ offset: offset.current, animated: false });
    if (valor !== datos.value) reproducirHaptico(datos.usuarioActual?.intensidadHaptica ?? 'baja');
    // Actualizar el valor antes de habilitar Establecer/Listo.
    datos.onChange(valor);
    datos.onInteractionChange(false);
  }, [cancelarTimer]);
  const finalizar = useCallback(() => {
    if (!activa.current || tocando.current) return;
    const datos = callbacks.current;
    const indice = Math.max(0, Math.min(datos.valores.length - 1, Math.round(offset.current / ALTURA_ITEM)));
    confirmar(datos.valores[indice]);
  }, [confirmar]);
  const esperarFin = useCallback(() => {
    cancelarTimer();
    timer.current = setTimeout(finalizar, 160);
  }, [cancelarTimer, finalizar]);
  const comenzar = useCallback(() => {
    cancelarTimer(); activa.current = true;
    callbacks.current.onInteractionChange(true);
  }, [cancelarTimer]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const nodo = lista.current?.getNativeScrollRef() as unknown as HTMLElement | null;
    nodo?.addEventListener('wheel', comenzar, { passive: true });
    return () => nodo?.removeEventListener('wheel', comenzar);
  }, [comenzar]);
  const desplazar = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = Math.max(0, e.nativeEvent.contentOffset.y);
    if (activa.current) esperarFin();
  }, [esperarFin]);
  useEffect(() => () => { cancelarTimer(); callbacks.current.onInteractionChange(false); }, [cancelarTimer]);
  return <View style={[styles.contenedor, { backgroundColor: paleta.inputFondo }]}>
    <FlatList<number> ref={lista} data={valores} extraData={value}
      style={styles.lista} contentContainerStyle={styles.contenido}
      keyExtractor={item => String(item)} initialScrollIndex={inicial}
      getItemLayout={(_, index) => ({ length: ALTURA_ITEM, offset: index * ALTURA_ITEM, index })}
      initialNumToRender={7} maxToRenderPerBatch={7} windowSize={5} removeClippedSubviews={false}
      showsVerticalScrollIndicator={false} bounces={false} nestedScrollEnabled
      keyboardShouldPersistTaps="always" snapToInterval={ALTURA_ITEM} snapToAlignment="start"
      decelerationRate="fast" scrollEventThrottle={32} directionalLockEnabled
      onTouchStart={() => { tocando.current = true; comenzar(); }}
      onTouchEnd={() => { tocando.current = false; esperarFin(); }}
      onTouchCancel={() => { tocando.current = false; esperarFin(); }}
      onScrollBeginDrag={comenzar} onScroll={desplazar}
      onMomentumScrollBegin={cancelarTimer}
      onScrollEndDrag={e => { tocando.current = false; desplazar(e); esperarFin(); }}
      onMomentumScrollEnd={e => { desplazar(e); finalizar(); }}
      renderItem={({ item }) => <TouchableHaptico style={styles.item} activeOpacity={0.8}
        intensidadHaptica="desactivada" onPress={() => confirmar(item)} accessibilityRole="button"
        accessibilityLabel={`${etiqueta} ${String(item).padStart(2, '0')}`} accessibilityState={{ selected: item === value }}>
        <Text style={{ fontSize: item === value ? 22 : 18, fontWeight: item === value ? '700' : '400', color: item === value ? paleta.texto : paleta.textoSecundario }}>{String(item).padStart(2, '0')}</Text>
      </TouchableHaptico>} />
    <View pointerEvents="none" style={[styles.marca, { borderColor: paleta.primaria }]} />
  </View>;
}
export default memo(RuedaSelector);
const styles = StyleSheet.create({
  contenedor: { height: ALTO, overflow: 'hidden', borderRadius: 12 },
  lista: { flex: 1 }, contenido: { paddingVertical: ALTURA_ITEM },
  item: { height: ALTURA_ITEM, alignItems: 'center', justifyContent: 'center' },
  marca: { position: 'absolute', top: ALTURA_ITEM, height: ALTURA_ITEM, left: 0, right: 0, borderTopWidth: 1, borderBottomWidth: 1 },
});
