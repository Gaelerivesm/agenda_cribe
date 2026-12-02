# AgendaCribe

Aplicación móvil para profesionales de la salud: pacientes, citas, notas de sesión, notificaciones y control del estado de pagos. Construida con Expo SDK 58, React Native, TypeScript y Supabase.

## Ejecutar

1. Instalar Node.js y npm. La verificación del proyecto se realizó con Node `24.22.0`.
2. Clonar el repositorio y ejecutar `npm ci` desde su carpeta.
3. Crear `.env` local con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` del proyecto Supabase. No agregar claves administrativas; `.env` está ignorado por Git.
4. Ejecutar `npx expo start` y abrir con un entorno móvil compatible con el SDK. Para web: `npx expo start --web`.

Las funciones de captura de pantalla, notificaciones del sistema y háptica requieren comprobación en dispositivo móvil. El tutorial se muestra tras el registro y puede repetirse desde Perfil. Los pagos se registran manualmente; la app no procesa transacciones bancarias.

## Verificar

```sh
npx tsc --noEmit
npx eslint .
npx expo-doctor
npx supabase test db
```

La última orden requiere el stack local de Supabase y los fixtures indicados en la documentación. No ejecutar resets ni cargar fixtures sobre el proyecto remoto.

La evidencia, los flujos probados, la limpieza de cuentas sintéticas y los límites de las pruebas están en [el informe de verificación](docs/database/08_informe_profesor.md). Las migraciones y la guía de despliegue están en [docs/database](docs/database/07_guia_despliegue.md).

## Integrantes

- QA: Victor Leonardo Cruz Torres
- Seguridad: Gael Manuel Erives Mejia
- Programador: Erick Garcia Lopez
- Programador: Emiliano Armendariz
