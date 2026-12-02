# 08. Informe de verificación de AgendaCribe

Fecha: 2 de diciembre de 2026. Proyecto remoto: `nutddgeraazkyymsyijn`. Entorno interactivo: Expo SDK 58 en web. Se consultaron datos clínicos exclusivamente sintéticos.

## Resultado observado

La app usa Supabase para Auth, perfil, pacientes, citas, notas, cobros y foto de perfil. Las siete migraciones locales coinciden con las siete aplicadas en remoto (`20261130012000` a `20261201000300`). Las pruebas web y remotas descritas abajo pasaron. Esto no certifica el comportamiento de las APIs nativas ni la fluidez en un teléfono.

## Flujos verificados desde la app

| Flujo | Evidencia observada |
|---|---|
| Registro A y B | Dos cuentas nuevas, agenda inicialmente vacía y sesión restaurada. El registro con teléfono repetido fue rechazado; el mensaje visible identifica posibles duplicados. |
| Pacientes | Alta y edición de un paciente de A; recarga conservó los cambios remotos. |
| Citas y notas | Alta de cita; edición desde Notas de sesión y recarga con la nota actualizada. |
| Estados | Confirmación y cancelación desde Notificaciones, persistentes tras recarga. La cita cancelada deja de ser una próxima cita activa. |
| Pagos | Importe 250.50 capturado como 25050 centavos. Se marcó pagada y nuevamente pendiente desde Notificaciones; ambos estados persistieron al recargar. |
| Perfil | Nombre/especialidad y preferencias de apariencia/color/háptica persistentes; preferencias de notificaciones guardadas y recuperadas. Los avisos del sistema requieren app móvil. |
| Storage | `assets/icon.png` subido desde Perfil a `profile-photos/<id-A>/avatar`. Imagen de 1024 px cargada desde URL firmada; descarga HTTP 200, 393493 bytes. Tras recargar siguió visible. Quitar foto desde UI y recargar devolvió las iniciales; Storage quedó vacío para A. |
| Borrado individual | Una cita sintética eliminada desde el modal y ausente tras recargar el calendario. |
| Cascada de paciente | El paciente tenía dos citas restantes y dos notas. Se eliminó desde su ficha. La UI volvió a cero pacientes; consultas con JWT A confirmaron cero pacientes, citas vinculadas y notas. |
| Tutorial | Recorrido de nueve pasos por las pantallas reales, avance/retroceso, omisión y repetición desde Perfil. La marca de primera entrada se completa sin crear registros de agenda. |
| Privacidad | Opción de captura situada en Seguridad y privacidad, oculta hasta validar contraseña; contraseña incorrecta rechazada y sección bloqueada al volver a entrar. En web la captura del sistema no se controla. |
| Selectores | Fecha 4/02/2002 y hora 20:23 seleccionadas/aplicadas desde las ruedas en web. Comprobaciones de lógica para columnas simultáneas y año bisiesto pasaron. |
| Fondo oscuro | Entrar/salir de Seguridad y Notificaciones conservó el fondo `rgb(18,18,20)` y Perfil seleccionado debajo. No se verificaron cuadros de animación en dispositivo nativo. |

## Aislamiento y red

- B vio cero pacientes/citas de A. Lecturas REST con JWT B de los IDs de A devolvieron HTTP 200 con `[]`; la ruta directa del paciente no mostró su ficha.
- Storage con JWT B: lista de la carpeta A vacía; firma y descarga rechazadas con 404; sobrescritura rechazada con 403; borrado devolvió cero objetos y la foto de A siguió presente. Descarga anónima rechazada con 404.
- Para simular la red se usó un proxy local temporal hacia el mismo proyecto; no se modificaron el `.env` original ni la configuración de red del equipo. Se cortaron primero las conexiones de pacientes/citas y después todas las conexiones del cliente a Supabase. En ambos casos se recargó la página.
- El primer escenario mostró «No se pudo sincronizar tu agenda» y «Reintentar». Tras restaurar la conexión, el botón recuperó el paciente real de prueba.
- El corte completo detectó una restauración de perfil fallida que acababa mostrando una lista vacía. Se corrigió: el fallo de sesión restaurada mantiene la capa de error y permite rehidratar Auth/perfil; el mismo botón recuperó el paciente tras restablecer la red. También se ignoran respuestas obsoletas al cambiar de cuenta y se redirige a login si ya no hay sesión.

## Limpieza y cascada de Auth

Se identificaron y eliminaron exclusivamente estas cuentas sintéticas mediante Auth Admin, después de limpiar sus objetos con la API Storage:

| Cuenta sintética | ID |
|---|---|
| `agenda.cribe.audit.20261202.721947@gmail.com` | `cb04e2c0-2afe-4438-87ed-d3c6fdb8c598` |
| `agenda.cribe.audit.b.20261202.721947@gmail.com` | `91052587-a588-4742-9155-befe59f8333b` |
| `qa.prueba.a.1796204165867@gmail.com` | `20f0ce80-ad5c-43fb-abdc-eb30335bbfc7` |

La preparación y los reintentos de verificación dejaron en B seis pacientes y seis citas sintéticas con notas. Antes de borrar Auth B, SQL de solo lectura contó 1 perfil, 6 pacientes y 6 citas; después contó 0/0/0. Las otras dos cuentas también quedaron sin perfil, pacientes ni citas.

La consulta SQL final filtrada por esos tres IDs devolvió `synthetic_auth=0`, `synthetic_profiles=0`, `synthetic_patients=0`, `synthetic_appointments=0` y `synthetic_storage=0`. Erick se conservó; también se conservaron otras tres cuentas no identificadas inequívocamente como sintéticas. Sus identidades y metadatos Auth coincidieron antes/después; no se consultaron sus pacientes, citas o notas.

Las claves legacy están deshabilitadas. Se utilizó una clave secret vigente únicamente en memoria de un proceso administrativo local. No se imprimió ni se agregó a Expo, archivos versionados o `.env`. Los GRANT de `service_role` no se ampliaron: los conteos se verificaron por CLI con transacciones de solo lectura.

## Validación local

- `npx supabase test db`: tres archivos, 97/97 aserciones aprobadas (27 de esquema, 36 de RLS, 34 de integridad).
- `npx tsc --noEmit`: aprobado.
- `npx eslint .`: aprobado.
- `npx expo-doctor`: 20/20, sin problemas detectados.
- Se conservaron el stash `respaldo-local-antes-de-pull` y los archivos de los worktrees. `.env`, `.expo/`, dependencias y artefactos generados permanecen ignorados.

## Entrega en Git y límites

El destino solicitado es `main`, incorporando los cuatro commits de integración posteriores a `e29c615` y los cambios de esta verificación. El SHA publicado y la lista final de ramas se comprueban con `git ls-remote --heads origin` al concluir la publicación; no se necesita un PR al realizar esta integración directa autorizada.

Pendientes concretos:

1. Probar en Android/iOS la fluidez del swipe, su bloqueo durante modales, los selectores táctiles, la captura/grabación protegida y los frames de salida de ajustes. En web se verificaron rutas, estado y fondo; no se certificó el rendimiento nativo.
2. `notify_unpaid_appointments` existe en el esquema pero no tiene interruptor en preferencias ni programa avisos del sistema. El listado de pagos y los cambios de estado sí están implementados y verificados.
3. `/auth/v1/settings` sigue reportando `mailer_autoconfirm: true`. Revisar la confirmación de correo en Dashboard antes del uso definitivo. La entrega de correo de recuperación y el enlace de retorno no se verificaron de extremo a extremo.
4. La foto usa URL firmada de una hora, regenerada al restaurar el perfil; no se ejecutó una prueba de sesión abierta durante más de una hora.

## Revisión del profesor

- Observaciones: ______________________________________________
- Aprobación: ☐ Aprobado ☐ Requiere cambios
- Nombre/firma: __________________________ Fecha: ______________
