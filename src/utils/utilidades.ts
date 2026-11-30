import { formatearFecha } from '../context/CitasContext';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const normalizarNombre = (nombre: string) => nombre
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('es');

export const iniciales = (nombre: string) =>
  nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => (p[0] ? p[0].toUpperCase() : ''))
    .join('');

export const fechaLarga = (fecha: string) => {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!anio || !mes || !dia) return fecha;
  return `${dia} de ${MESES[mes - 1]} de ${anio}`;
};

export const fechaCorta = (fecha: string) => {
  const [, mes, dia] = fecha.split('-').map(Number);
  if (!mes || !dia) return fecha;
  return `${dia} de ${MESES[mes - 1]}`;
};

export const marcaTiempo = (fecha: string, hora: string) => `${fecha} ${hora}`;

export const marcaAhora = (ref: Date = new Date()) =>
  `${formatearFecha(ref)} ${String(ref.getHours()).padStart(2, '0')}:${String(ref.getMinutes()).padStart(2, '0')}`;

export const etiquetaRelativa = (fecha: string, ref: Date = new Date()) => {
  const hoy = formatearFecha(ref);
  const manana = formatearFecha(new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 1));
  const ayer = formatearFecha(new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 1));
  if (fecha === hoy) return 'Hoy';
  if (fecha === manana) return 'Mañana';
  if (fecha === ayer) return 'Ayer';
  const [, mes, dia] = fecha.split('-').map(Number);
  return `${dia} ${MESES[mes - 1].slice(0, 3)}`;
};

const DOMINIOS_CORREO_VALIDOS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.com.mx',
  'yahoo.es',
  'ymail.com',
  'hotmail.com',
  'hotmail.com.mx',
  'hotmail.es',
  'outlook.com',
  'outlook.es',
  'live.com',
  'live.com.mx',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'zoho.com',
  'gmx.com',
  'mail.com',
]);

/** Valida formato básico y que el correo pertenezca a un dominio reconocido. */
export const validarCorreo = (correo: string): { valido: boolean; error?: string } => {
  const limpio = correo.trim().toLowerCase();
  if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(limpio)) {
    return {
      valido: false,
      error: 'Escribe un correo válido (ej. nombre@gmail.com).',
    };
  }
  const dominio = limpio.split('@')[1];
  if (!DOMINIOS_CORREO_VALIDOS.has(dominio)) {
    return {
      valido: false,
      error: 'Usa un dominio de correo válido (ej. gmail.com, yahoo.com, hotmail.com, outlook.com, icloud.com).',
    };
  }
  return { valido: true };
};

/** Conserva como máximo 10 dígitos numéricos y los presenta como XXX-XXX-XXXX. */
export const formatearTelefono10 = (valor: string): string => {
  const digitos = valor.replace(/\D/g, '').slice(0, 10);
  return digitos
    .replace(/^(\d{3})(?=\d)/, '$1-')
    .replace(/^(\d{3}-\d{3})(?=\d)/, '$1-');
};

const PALABRAS_INAPROPIADAS = new Set([
  'puto', 'puta', 'putos', 'putas', 'pendejo', 'pendeja', 'pendejos', 'pendejas',
  'cabron', 'cabrona', 'cabrones', 'cabronas', 'verga', 'vergas', 'chingar',
  'chingado', 'chingada', 'chingados', 'chingadas', 'pinche', 'mierda', 'mierdas',
  'culo', 'culero', 'culera', 'culeros', 'culeras', 'mamon', 'mamona', 'mamadas',
  'joder', 'jodido', 'jodida', 'cono', 'cagar', 'cagada', 'cagado',
]);

export const contienePalabraInapropiada = (texto: string) => {
  const tokens = normalizarNombre(texto).split(/[^a-zñ]+/i).filter(Boolean);
  return tokens.some(token => PALABRAS_INAPROPIADAS.has(token));
};
