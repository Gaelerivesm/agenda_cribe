# 06. Plan de pruebas de base de datos

## Estado

**PREPARADO PENDIENTE DE EJECUCION.** No se inicio PostgreSQL, no se ejecutaron migraciones, fixtures, SQL de prueba ni pgTAP. Los archivos en `supabase/tests/` son planes ejecutables para una fase posterior, con aprobacion del profesor.

## Preparacion requerida para una ejecucion futura

1. Despues de aprobacion, iniciar un entorno local desechable y aplicar migraciones solo a ese entorno.
2. Habilitar pgTAP en el esquema `extensions` segun la documentacion oficial. No instalar pgTAP en produccion salvo decision expresa.
3. Crear dos usuarios ficticios mediante Supabase Auth (no insertar en `auth.users` por SQL). Deben tener `user_metadata` con `full_name`, `username`, `phone` y `specialty`: A usa `Profesional de prueba A`, `test_profesional_a`, `5550000101`; B usa `Profesional de prueba B`, `test_profesional_b`, `5550000102`.
4. Ejecutar manualmente `scripts/database/test_fixtures.sql` contra la base local desechable. Resuelve los UUID reales mediante emails de prueba y falla explicitamente si faltan las cuentas.
5. Ejecutar `npx supabase test db` solo con aprobacion para pruebas locales. Nunca contra un proyecto remoto de datos reales.

## Casos preparados

| Archivo/caso | Comprobacion | Resultado esperado |
|---|---|---|
| `00_schema_test.sql` | Tablas, PKs, FK, indice de agenda, RLS y conjunto de politicas | Todos los objetos y politicas requeridos existen. |
| `10_rls_isolation_test.sql` | Usuario A ve y administra solo sus fichas/citas; usuario B ve solo las suyas | Operaciones propias permitidas; datos del otro propietario ocultos; insercion con propietario ajeno rechazada con SQLSTATE `42501`. |
| `10_rls_isolation_test.sql` | Rol `anon` y permisos de perfil | Sin GRANT de lectura anonima; perfil no permite alta o borrado por el cliente. |
| `20_integrity_test.sql` | Ficha valida, telefono invalido, nacimiento futuro, FK de cita a paciente de otro propietario | Validos aceptados; invalidos rechazados con errores de restriccion/relacion. |
| `20_integrity_test.sql` | Cita heredada sin `patient_id` y borrado de paciente con cita vinculada | La cita heredada se conserva; la vinculada desaparece al borrar la ficha. |
| `test_fixtures.sql` | Dos propietarios, varias fichas, estados de cita y caso historico no vinculado | Datos ficticios e idempotentes, sin UUID de usuarios inventados ni datos personales reales. |

## Cobertura manual adicional

- Probar login, cierre, verificacion de email, cambio/recuperacion de contrasena y cambio de email mediante Supabase Auth cuando se decida el flujo.
- Probar CRUD de perfil, paciente y cita desde la app autenticada para ambos usuarios.
- Comprobar que ninguna solicitud anonima obtiene nombres, contactos o notas clinicas; repetir con llave publica y JWT ausente.
- Comprobar que cuenta A no puede falsificar `owner_id`, modificar el perfil de B, asociar una cita al paciente de B ni acceder al objeto Storage de B.
- Verificar cascada al borrar paciente y cuenta de prueba; ejecutar siempre dentro de una base local desechable y con rollback/limpieza de fixtures.
- Verificar restricciones de unicidad, longitudes, preferencias y restricciones CHECK con valores validos e invalidos.

## Resultados

No hay resultados de ejecucion. El hecho de que los archivos esten preparados no confirma que las migraciones, RLS o pruebas funcionen. Reportar cada resultado real en el informe del profesor despues de la fase autorizada.
