# 06. Plan de pruebas de base de datos

## Estado

**EJECUTADO EN LOCAL: APROBADO.** Las 86 pruebas pgTAP pasaron. Auth local creó cuentas sintéticas, se validaron metadata vacía/duplicados, y Storage confirmó acceso solo a la ruta del propietario, con denegación para anon y el otro usuario.

## Entorno y ejecución realizada

1. Stack local iniciado en Docker con Postgres, Auth y Storage; se excluyeron PostgREST/Studio y otros servicios porque la imagen PostgREST `v17.1` referida por la CLI no se encuentra en los registros.
2. `npx supabase db reset` aplicó desde cero las migraciones locales.
3. `node scripts/database/prepare_local_test_data.mjs` creó cuentas de prueba solo mediante Auth, verificó metadata ausente y duplicados, cargó fixtures y probó Storage.
4. `npx supabase test db` pasó los tres archivos y 86 aserciones pgTAP.

## Casos preparados

| Archivo/caso | Comprobacion | Resultado esperado |
|---|---|---|
| `00_schema_test.sql` | Tablas, PKs, FK, indice de agenda, RLS y conjunto de politicas | Todos los objetos y politicas requeridos existen. |
| `00_schema_test.sql` | Vista segura, estados permitidos, perfil incompleto y bucket privado | Vista `security_invoker`; estado obligatorio y bucket privado; username/telefono pueden faltar en metadata. |
| `10_rls_isolation_test.sql` | Usuario A ve y administra solo sus fichas/citas; usuario B ve solo las suyas | Operaciones propias permitidas; datos ajenos ocultos; insercion y reasignacion de propietario ajeno rechazadas con SQLSTATE `42501`. |
| `10_rls_isolation_test.sql` | Rol `anon` y permisos de perfil | Sin GRANT de lectura anonima; perfil no permite alta o borrado por el cliente. |
| `20_integrity_test.sql` | Tres estados, persistencia de cancelada, exclusion de recordatorios, campos invalidos, FK cruzada, nombre actual y cascadas | Solo estados permitidos; cancelada persiste y se filtra de recordatorios; nombre actual por vista; citas/notas vinculadas eliminadas y registro ambiguo preservado. |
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
| Migraciones locales desde cero | Correcto; las cinco migraciones se aplicaron. |
| `00_schema_test.sql` | 27/27 aserciones aprobadas. |
| `10_rls_isolation_test.sql` | 36/36 aserciones aprobadas. |
| `20_integrity_test.sql` | 23/23 aserciones aprobadas. |
| Auth local | Cuentas creadas por signup; metadata vacía genera perfil válido y username/teléfono duplicados se rechazan. |
| Storage local | Propietarios pueden operar en su propia ruta; anon y el otro usuario no pueden leer, escribir ni borrar la ruta ajena. |
| Stack | Postgres/Auth/Storage operativos; PostgREST no se inició por etiqueta de imagen inexistente `v17.1`. |

La prueba efectiva de Storage fue local. No se cargaron fixtures ni cuentas sintéticas al proyecto remoto.
