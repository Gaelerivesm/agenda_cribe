import React from 'react';
import { TouchableOpacity, TouchableOpacityProps } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { IntensidadHaptica, reproducirHaptico } from '../utils/retroalimentacion';

interface Props extends TouchableOpacityProps {
  intensidadHaptica?: IntensidadHaptica;
}

export default function TouchableHaptico({ intensidadHaptica, onPress, ...props }: Props) {
  const { usuarioActual } = useAuth();
  const intensidad = intensidadHaptica ?? usuarioActual?.intensidadHaptica ?? 'baja';

  return (
    <TouchableOpacity
      {...props}
      onPress={onPress ? evento => {
        reproducirHaptico(intensidad);
        onPress(evento);
      } : undefined}
    />
  );
}
