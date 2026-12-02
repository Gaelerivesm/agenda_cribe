# 06. Plan de pruebas de base de datos

## Estado

**PGTAP LOCAL: 97/97 APROBADAS.** La suite incluye once aserciones nuevas para cobros y la restriccion de importe obligatorio. Auth y Storage pasaron en una ejecucion local anterior; no se reejecutaron en esta ronda porque el servicio REST local estaba excluido y devolvio HTTP 503.

La UI web de login y registro se abrio con Expo SDK 58. Tras confirmar que la migracion 7 estaba aplicada y desactivar temporalmente la confirmacion de correo, se registraron dos cuentas sinteticas. La cuenta A creo y edito un paciente, creo una cita y actualizo sus notas; la cuenta B vio cero pacientes/citas y sus lecturas autenticadas directas de los IDs de A devolvieron HTTP 200 con cero filas. No se verifico el borrado ni se limpiaron estos datos sinteticos. No se consultaron filas reales.

## Entorno y ejecución realizada

1. Stack local iniciado en Docker con Postgres, Auth y Storage; PostgREST/Studio y otros servicios se excluyeron porque la imagen PostgREST `v17.1` referida por la CLI no se encuentra en los registros.
2. Se aplicaron localmente las migraciones 6 y 7; la 7 corrige un CHECK que aceptaba cobros pendientes/pagados sin importe.
3. La suite de preparación no se pudo repetir: tras crear cuentas Auth sintéticas, la consulta REST de perfil devolvió HTTP 503. Se comprobó que solo había tres usuarios de prueba conocidos y ningún otro usuario local; se cargaron los fixtures sinteticos mediante SQL local.
4. `npx supabase test db` pasó los tres archivos y 97 aserciones pgTAP. Las comprobaciones Auth/Storage corresponden a una ejecucion local previa.

## Casos preparados

| Archivo/caso | Comprobacion | Resultado esperado |
|---|---|---|
| `00_schema_test.sql` | Tablas, PKs, FK, indice de agenda, RLS y conjunto de politicas | Todos los objetos y politicas requeridos existen. |
| `00_schema_test.sql` | Vista segura, estados permitidos, perfil incompleto y bucket privado | Vista `security_invoker`; estado obligatorio y bucket privado; username/telefono pueden faltar en metadata. |
| `10_rls_isolation_test.sql` | Usuario A ve y administra solo sus fichas/citas; usuario B ve solo las suyas | Operaciones propias permitidas; datos ajenos ocultos; insercion y reasignacion de propietario ajeno rechazadas con SQLSTATE `42501`. |
| `10_rls_isolation_test.sql` | Rol `anon` y permisos de perfil | Sin GRANT de lectura anonima; perfil no permite alta o borrado por el cliente. |
| `20_integrity_test.sql` | Tres estados, persistencia de cancelada, exclusion de recordatorios, integridad de cobros, campos invalidos, FK cruzada, nombre actual y cascadas | Estados y pagos validos aceptados; importes/fechas/estados inconsistentes rechazados; nombre actual por vista; citas/notas vinculadas eliminadas y registro ambiguo preservado. |
| `prepare_local_test_data.mjs` | Auth signup/login, metadata faltante y duplicados | Dos propietarios Auth con perfil; trigger acepta metadata opcional y rechaza duplicados. |
| `prepare_local_test_data.mjs` | Lectura, escritura y borrado del avatar privado | Cada propietario opera en su ruta; anonimo y el otro usuario no pueden acceder a la ruta ajena. |
| `test_fixtures.sql` | Dos propietarios, varias fichas, tres estados y cita antigua no vinculada | Datos sinteticos reejecutables solo en local; sin UUID inventados de Auth ni datos reales. |

## Cobertura manual adicional

- Probar login, cierre, verificacion de email, cambio/recuperacion de contrasena y cambio de email mediante Supabase Auth tras verificar los ajustes existentes en Dashboard.
- Probar CRUD de perfil, paciente y cita desde la app autenticada para ambos usuarios.
- Comprobar que ninguna solicitud anonima obtiene nombres, contactos o notas clinicas; repetir con llave publica y JWT ausente.
- Comprobar que cuenta A no puede falsificar `owner_id`, modificar el perfil de B, asociar una cita al paciente de B ni acceder al objeto Storage de B.
- Verificar cascada al borrar paciente y cuenta de prueba; ejecutar siempre dentro de una base local desechable y con rollback/limpieza de fixtures.
- Verificar restricciones de unicidad, longitudes, preferencias y restricciones CHECK con valores validos e invalidos.

## Resultados observados

| Comprobacion | Resultado |
|---|---|
| Migraciones locales/remotas | Siete aplicadas localmente; la persona usuaria confirmo el despliegue remoto de la septima y la lista remota se verifico con siete versiones. |
| `00_schema_test.sql` | 27/27 aserciones aprobadas. |
| `10_rls_isolation_test.sql` | 36/36 aserciones aprobadas. |
| `20_integrity_test.sql` | 34/34 aserciones aprobadas. |
| Auth local | Verificado en ejecucion previa; signup creo perfiles, metadata vacia fue aceptada y duplicados rechazados. |
| Storage local | Verificado en ejecucion previa; propietarios operaron en su ruta y anon/el otro usuario fueron denegados. |
| Auth/UI remoto | Dos cuentas sinteticas registradas; sesion y carga de perfil de A y B verificadas desde web. |
| CRUD y aislamiento remoto | Paciente A: alta/edicion; cita A: alta/lectura y actualizacion de notas. B ve cero datos y PostgREST devuelve 200 con cero filas al consultar los IDs de A. |
| Borrado/limpieza remota | Borrado individual desde UI; paciente con dos citas/notas eliminado por cascada. Auth B pasó de 1 perfil/6 pacientes/6 citas a cero. Tres cuentas sintéticas y sus objetos eliminados; cinco conteos finales remotos en cero. |
| Stack | Postgres/Auth/Storage operativos; PostgREST no se inició por etiqueta de imagen inexistente `v17.1`. |

Storage remoto: foto subida desde Perfil, URL firmada HTTP 200 (393493 bytes), imagen persistente al recargar, quitada desde UI y ausencia tras recargar. B: lista vacía, firma/descarga 404, sobrescritura 403, borrado sin filas; A conservó su foto. Anónimo: descarga 404. Las pruebas remotas usaron únicamente datos sintéticos, ya limpiados.

Fallo de red: una instancia temporal de Expo usó un proxy local hacia el mismo proyecto, que cortó los sockets de datos y luego todos los endpoints. Se recargó la página sin conexión, se verificó la capa de error, se restauró el tráfico y Reintentar recuperó el paciente desde Supabase en ambos casos. El proxy y su configuración no forman parte de la app publicada.
