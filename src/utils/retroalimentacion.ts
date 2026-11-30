import * as Haptics from 'expo-haptics';
import type { Usuario } from '../context/AuthContext';

export type IntensidadHaptica = NonNullable<Usuario['intensidadHaptica']>;

export const reproducirHaptico = (intensidad: IntensidadHaptica = 'baja') => {
  if (intensidad === 'desactivada') return;
  const estilo = intensidad === 'alta'
    ? Haptics.ImpactFeedbackStyle.Heavy
    : intensidad === 'media'
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Light;
  void Haptics.impactAsync(estilo).catch(() => undefined);
};
