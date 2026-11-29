export function validarNombreUsuario(usuario: string): { valido: boolean; error?: string } {
  const limpio = usuario.trim();
  if (!limpio) {
    return { valido: false, error: 'Ingresa un nombre de usuario.' };
  }
  const cantidadNumeros = (limpio.match(/\d/g) || []).length;
  if (cantidadNumeros > 3) {
    return {
      valido: false,
      error: 'El nombre de usuario puede contener como máximo 3 números.',
    };
  }
  return { valido: true };
}

export function contarNumeros(texto: string): number {
  return (texto.match(/\d/g) || []).length;
}
