import * as Notifications from 'expo-notifications';
import { Cita } from '../context/CitasContext';
import { Paciente } from '../context/PacientesContext';

const PREFIJO = 'agenda-cribe:';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function solicitarPermisoNotificaciones(): Promise<boolean> {
  if (Notifications.getPermissionsAsync) {
    const actual = await Notifications.getPermissionsAsync();
    if (actual.granted) return true;
  }
  const solicitado = await Notifications.requestPermissionsAsync();
  return solicitado.granted;
}

function fechaYHora(fecha: string, hora: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const horaMatch = /^(\d{1,2}):(\d{2})$/.exec(hora);
  if (!match || !horaMatch) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(horaMatch[1]), Number(horaMatch[2]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function fechaNacimiento(fecha: string): { mes: number; dia: number } | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(fecha);
  if (!match) return null;
  const mes = Number(match[1]);
  const dia = Number(match[2]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return { mes, dia };
}

interface PreferenciasNotificaciones {
  activas?: boolean;
  citasHoy?: boolean;
  porConfirmar?: boolean;
  cumpleanos?: boolean;
}

export async function sincronizarNotificaciones(citas: Cita[], pacientes: Paciente[], preferencias: PreferenciasNotificaciones = {}) {
  if (preferencias.activas === false) {
    await cancelarNotificacionesAgenda();
    return { programadas: 0, omitidas: 0, permiso: true };
  }
  const permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted) return { programadas: 0, omitidas: 0, permiso: false };
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  const propias = programadas.filter(item => String(item.content.data?.agendaKey ?? '').startsWith(PREFIJO));

  const ahora = Date.now();
  const tareas: { fecha: Date; titulo: string; cuerpo: string; clave: string; trigger: Notifications.NotificationTriggerInput }[] = [];
  for (const cita of citas) {
    const hoy = new Date();
    const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    if (preferencias.citasHoy === false && cita.fecha === hoyStr) continue;
    if (preferencias.porConfirmar === false && !cita.confirmada) continue;
    const inicio = fechaYHora(cita.fecha, cita.hora);
    if (!inicio) continue;
    for (const [ms, clave, etiqueta] of [
      [24 * 60 * 60 * 1000, '24h', 'mañana'],
      [60 * 60 * 1000, '1h', 'en una hora'],
    ] as const) {
      const fecha = new Date(inicio.getTime() - ms);
      if (fecha.getTime() <= ahora) continue;
      tareas.push({ fecha, titulo: 'Próxima cita', cuerpo: `Tienes una cita con ${cita.paciente} ${etiqueta}.`, clave: `${PREFIJO}cita:${cita.id}:${clave}`, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fecha } });
    }
  }

  for (const paciente of pacientes) {
    if (preferencias.cumpleanos === false) continue;
    const nacimiento = fechaNacimiento(paciente.fechaNacimiento);
    if (!nacimiento) continue;
    const hoy = new Date();
    let proximaCelebracion = new Date(hoy.getFullYear(), nacimiento.mes - 1, nacimiento.dia, 9, 0, 0, 0);
    if (proximaCelebracion.getTime() <= ahora) proximaCelebracion = new Date(hoy.getFullYear() + 1, nacimiento.mes - 1, nacimiento.dia, 9, 0, 0, 0);
    tareas.push({ fecha: proximaCelebracion, titulo: 'Cumpleaños próximo', cuerpo: `Hoy cumple años ${paciente.nombre}.`, clave: `${PREFIJO}cumple:${paciente.id}`, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: proximaCelebracion } });
  }

  tareas.sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const ventana = tareas.slice(0, 60);
  const nuevasIds: string[] = [];
  const conservar = new Set<string>();
  const pendientes: typeof ventana = [];
  for (const tarea of ventana) {
    const existente = propias.find(item => item.content.data?.agendaKey === tarea.clave);
    const disparador = existente?.trigger as { type?: string; date?: Date | number } | undefined;
    if (existente && disparador?.type === Notifications.SchedulableTriggerInputTypes.DATE && disparador.date !== undefined
      && (disparador.date instanceof Date ? disparador.date.getTime() : Number(disparador.date)) === tarea.fecha.getTime()) {
      conservar.add(existente.identifier);
    } else {
      pendientes.push(tarea);
    }
  }
  const obsoletas = propias.filter(item => !conservar.has(item.identifier));
  const programarPendientes = async () => {
    for (const tarea of pendientes) {
      nuevasIds.push(await Notifications.scheduleNotificationAsync({
        content: { title: tarea.titulo, body: tarea.cuerpo, data: { agendaKey: tarea.clave } },
        trigger: tarea.trigger,
      }));
    }
  };
  try {
    await programarPendientes();
  } catch {
    await Promise.all(nuevasIds.map(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
    nuevasIds.length = 0;
    // Free slots only after the first attempt fails; intact reminders are kept throughout.
    await Promise.all(obsoletas.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    obsoletas.splice(0);
    try {
      await programarPendientes();
    } catch (errorSegundoIntento) {
      await Promise.all(nuevasIds.map(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
      throw errorSegundoIntento;
    }
  }
  await Promise.all(obsoletas.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  return { programadas: conservar.size + nuevasIds.length, omitidas: Math.max(0, tareas.length - ventana.length), permiso: true };
}

export async function cancelarNotificacionesAgenda() {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  const propias = programadas.filter((item: any) => String(item.content.data?.agendaKey ?? '').startsWith(PREFIJO));
  await Promise.all(propias.map((item: any) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}
