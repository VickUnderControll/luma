# Publicar LUMA · Órbita en Xiaomi GetApps

Consola de desarrollador: **https://global.developer.mi.com** (cuenta Xiaomi gratuita).
AdMob admite apps publicadas en Xiaomi GetApps, así que los anuncios de AdMob generan dinero también aquí.

## Archivos listos

| Qué | Dónde |
|-----|-------|
| **APK firmado (anuncios REALES)** | `games/orbita/release/luma-orbita-1.0.0-1.apk` |
| Icono 512×512 | `games/orbita/resources/playstore-icon-512.png` |
| Icono 1024×1024 | `games/orbita/resources/icon-1024.png` |
| Capturas 1080×1920 (6) | `games/orbita/resources/store-screens/` |
| Imagen destacada 1024×500 | `games/orbita/resources/feature-graphic-1024x500.png` |
| Vídeo (si lo pide) | `games/orbita/resources/web/video-portrait-1080x1620.mp4` |
| Política de privacidad | https://claude.ai/artifact/7cSz88iWvmoEAQLcgB7Mzn (tiene que estar compartida como **pública**) |

Datos técnicos del APK: paquete `com.lumaseries.orbita` · versión `1.0.0` (código 1) · Android 8.0+ (API 26) ·
target API 37 · firmas v2 + v3 · ARM 32/64 bits y x86.

> ⚠️ Ese APK lleva tus anuncios reales. No lo instales para jugar tú ni pulses sus anuncios.
> Para probar usa `android/app/build/outputs/apk/debug/app-debug.apk` (anuncios de prueba).

## Pasos
1. Entra en global.developer.mi.com → regístrate como desarrollador (individual) y completa la verificación que pida.
2. **Crear app** → sube el APK.
3. Rellena la ficha con los textos de abajo, el icono y las capturas.
4. Categoría: **Juegos → Casual** (o Arcade). Clasificación por edad: para todos / 3+.
5. URL de la política de privacidad (la de arriba).
6. Indica que la app **contiene anuncios**.
7. Envía a revisión.

## Textos de la ficha

**Nombre:** LUMA Órbita
**Resumen (corto):** Salta de planeta en planeta con un solo dedo. ¿Hasta qué sector llegarás?

**Descripción (ES):**
> Eres una chispa de luz perdida en el cosmos. Toca la pantalla para salir disparada de tu órbita y quedar atrapada en la del siguiente planeta.
> Fácil de aprender, imposible de dejar.
>
> ✦ Se juega con un solo dedo
> ✦ Universo infinito generado al azar: cada partida es distinta
> ✦ 7 sectores con nuevos peligros: planetas a la deriva, lunas rocosas, soles que colapsan, cometas y agujeros negros
> ✦ Encadena saltos PERFECTOS para multiplicar tus puntos
> ✦ Cada salto toca una nota: compones música mientras juegas
> ✦ 12 estelas de luz para desbloquear
> ✦ Misiones y recompensa diaria
> ✦ Funciona sin conexión

**Description (EN):**
> You are a spark of light lost in space. Tap to fly off your orbit and get caught by the next planet.
> One-finger controls, an endless procedurally generated universe and 7 sectors with new hazards: drifting planets,
> rocky moons, collapsing suns, comets and black holes. Chain PERFECT jumps for combos, collect gems, unlock 12 light
> trails and complete daily missions. Every jump plays a note — you compose music as you play. Works offline.

**Palabras clave:** espacio, planetas, órbita, arcade, casual, un toque, infinito, relajante

## Después de que lo aprueben (para cobrar con AdMob)
1. Espera **24-48 h** (a veces hasta una semana) a que la ficha sea pública.
2. AdMob → Apps → LUMA Órbita → **Configuración de la aplicación → Vincular a una tienda** → elige **Xiaomi GetApps**
   y busca la app (mismo paquete `com.lumaseries.orbita`).
3. AdMob revisa la app ("preparación de la app"). Hasta que la aprueben, los anuncios salen de forma limitada.
4. Si te lo pide AdMob, publica `app-ads.txt` en la web de desarrollador que indiques en la ficha.
5. Pásame el enlace de la ficha y lo pongo en `GAME.storeUrl` para que "Compartir" lo incluya.

## Actualizar el juego más adelante
1. Sube `versionCode` (+1) y `versionName` en `android/app/build.gradle`.
2. `cd games/orbita && npm run release`
3. Sube el nuevo APK de `release/`. **Firma siempre con la misma clave** (`luma-release.jks`).

## Aviso: verificación de desarrolladores de Android
Google está implantando la **verificación obligatoria de desarrolladores** también para apps instaladas fuera de Google Play.
Según un aviso del equipo de GetApps, las apps que solo están en Xiaomi deben registrarse a mano en la
**Android Developer Console**. Comprueba si te afecta antes de publicar o justo después: si no, en algunos países
los móviles podrían bloquear la instalación.
