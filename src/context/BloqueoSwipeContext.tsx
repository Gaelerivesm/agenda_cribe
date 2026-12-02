import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';

const Contexto = createContext<{
  bloqueado: boolean;
  estaBloqueado: () => boolean;
  bloquear: () => () => void;
} | null>(null);

export function BloqueoSwipeProvider({ children }: { children: React.ReactNode }) {
  const bloqueos = useRef(new Set<symbol>());
  const [cantidad, setCantidad] = useState(0);
  const estaBloqueado = useCallback(() => bloqueos.current.size > 0, []);
  const bloquear = useCallback(() => {
    const token = Symbol('formulario');
    bloqueos.current.add(token);
    setCantidad(bloqueos.current.size);
    return () => {
      if (bloqueos.current.delete(token)) setCantidad(bloqueos.current.size);
    };
  }, []);
  const valor = useMemo(() => ({ bloqueado: cantidad > 0, estaBloqueado, bloquear }), [cantidad, estaBloqueado, bloquear]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useBloqueoSwipe() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('BloqueoSwipeProvider no está disponible');
  return contexto;
}

/** Cada modal conserva su bloqueo, incluso cuando abre otro formulario encima. */
export function useBloquearSwipe(visible: boolean) {
  const { bloquear } = useBloqueoSwipe();
  useLayoutEffect(() => {
    if (visible) return bloquear();
  }, [visible, bloquear]);
}
