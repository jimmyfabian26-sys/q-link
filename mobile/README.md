# Q-Link Mobile 2.0 Classic · J.D DEV

Candidata Android independiente, en la rama `android-apk-test`. Mantiene el motor QR local, fondo blanco y módulos negros por defecto, degradados independientes, personalización no modal, historial voluntario de hasta 30 QR sin credenciales Wi-Fi y exportación PNG/SVG mediante Compartir de Android. Los enlaces externos se abren con Capacitor Browser. Las donaciones permanecen deshabilitadas para esta candidata.

## Compilación
Node 22+, Java 21 y Android SDK 36. Desde la raíz:
```sh
cd mobile
npm install
npm test
npm run prepare:android
cd android
./gradlew assembleDebug
```
La preparación anterior corresponde a un checkout limpio; para una carpeta Android ya creada, ejecutar `npm run build`, `npx cap sync android` y `node configure-android.mjs` antes de compilar.

GitHub Actions compila al cambiar archivos de `mobile/` en esta rama. El artefacto contiene el APK de prueba y su SHA-256. ID provisional: `com.jimmydiaz.qlink`, versión 2.0.0 (20000).

No es una versión firmada para Google Play. Pendientes: pruebas en teléfono, verificación de la identidad Android anterior, revisión de permisos y política de donaciones, y AAB de producción. Windows y web en main no se modifican.
