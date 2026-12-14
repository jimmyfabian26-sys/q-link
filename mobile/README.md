# Q-Link Mobile 2.0 Classic · J.D DEV

Candidata Android independiente, en la rama `android-apk-test`. Mantiene el motor QR local, fondo blanco y módulos negros por defecto, degradados independientes, personalización no modal, historial voluntario de hasta 30 QR con logos (sujeto al espacio local), sin historial Wi-Fi, y exportación PNG/SVG/PDF A4 mediante Compartir de Android. Los enlaces externos se abren con Capacitor Browser. Las donaciones permanecen deshabilitadas para esta candidata.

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

GitHub Actions compila al cambiar archivos de `mobile/` en esta rama. El artefacto contiene el APK de prueba y su SHA-256. ID provisional: `com.jimmydiaz.qlink`, versión 2.0.1 (20001).

No es una versión firmada para Google Play. Pendientes: pruebas en teléfono, verificación de la identidad Android anterior, revisión de permisos y política de donaciones, y AAB de producción. Windows y web en main no se modifican.

## Cambios 2.0.1 Android (candidata)
- PDF A4 sin conexión, con QR rasterizado sin pérdida.
- Miniatura del logo, nombre, dimensiones y tamaño del PNG local; opción de fondo sincronizado.
- Recuperación de logos del historial de enlaces y texto, conservando entradas antiguas.
- Aviso antes de compartir QR Wi-Fi; no se guardan redes ni contraseñas en el historial.
- Personalización sin botón superior duplicado; ajustes visuales para móvil.
- PayPal sigue deshabilitado. No se modifican Windows ni Vercel.
- El APK debug de CI puede estar firmado con una clave distinta a la compilación anterior; respaldar datos y verificar firma antes de instalar. No es un AAB de producción.
