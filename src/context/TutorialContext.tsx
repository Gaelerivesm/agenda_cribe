import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { View, ViewProps } from 'react-native';
type Objetivo = { nodo: React.ElementRef<typeof View>; mostrar?: () => void; pulsar?: () => void };
const Contexto = createContext<{
  activo: boolean; manual: boolean; paso: number;
  iniciar: (manual?: boolean) => void; cerrar: () => void; cambiarPaso: (paso: number) => void;
  registrar: (id: string, objetivo: Objetivo | null) => void; obtener: (id: string) => Objetivo | undefined;
} | null>(null);
export function TutorialProvider({ children }: { children: React.ReactNode }) {
  const [activo, setActivo] = useState(false);
  const [manual, setManual] = useState(false);
  const [paso, cambiarPaso] = useState(0);
  const objetivos = useRef(new Map<string, Objetivo>());
  const registrar = useCallback((id: string, objetivo: Objetivo | null) => {
    if (objetivo) objetivos.current.set(id, objetivo); else objetivos.current.delete(id);
  }, []);
  const obtener = useCallback((id: string) => objetivos.current.get(id), []);
  const iniciar = useCallback((repetir = true) => { cambiarPaso(0); setManual(repetir); setActivo(true); }, []);
  const cerrar = useCallback(() => setActivo(false), []);
  return <Contexto.Provider value={{ activo, manual, paso, iniciar, cerrar, cambiarPaso, registrar, obtener }}>{children}</Contexto.Provider>;
}
export function useTutorial() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('TutorialProvider no está disponible');
  return contexto;
}
export function TutorialObjetivo({ id, mostrar, pulsar, ...props }: ViewProps & { id: string; mostrar?: () => void; pulsar?: () => void }) {
  const { registrar } = useTutorial();
  const ref = useCallback((nodo: React.ElementRef<typeof View> | null) => { registrar(id, nodo ? { nodo, mostrar, pulsar } : null); }, [id, registrar, mostrar, pulsar]);
  return <View {...props} ref={ref} collapsable={false} />;
}
