# LUMA Series · Juegos móviles para Android

Serie de juegos con un **motor común** (`luma-core`) y seis juegos completos: **LUMA · Órbita**, **Marea** y **Prisma** (2D), y la sub-serie 3D **LUMA Run**: **Cumbre**, **Selva** y **Duna** (motor `luma-run`, Three.js).
El diseño y las mecánicas están explicados en [DISENO.md](DISENO.md).

```
juegos movil/
├─ luma-core/              Motor compartido por TODA la serie
│  └─ src/  ads.js (AdMob) · audio.js (música y efectos sintetizados) · storage.js (guardado)
│           wallet.js (gemas) · missions.js · daily.js · haptics.js · platform.js · i18n.js · ui.js · series.js
├─ luma-run/              Motor 3D de carreras (Cumbre, Selva, Duna): engine.js · track.js · env.js · hero.js · fx.js
│                          tools/make_run_assets.py (arte de tienda desde los renders)
├─ games/
│  ├─ cumbre/ selva/ duna/  Juegos 4-6: src/theme.js define el mundo (suelo, decorado, sectores, perseguidor)
│  ├─ marea/               Juego 2 (misma estructura que Órbita)
│  ├─ prisma/              Juego 3 (misma estructura que Órbita)
│  └─ orbita/              Juego 1
│     ├─ src/              game.js (núcleo) · world.js (generación) · render.js (gráficos) · fx.js (Marea/Prisma)
│     │                    sectors.js · skins.js · missions-def.js · strings.js (ES/EN)
│     │                    config.js  ← IDs de anuncios
│     ├─ android/          Proyecto Android nativo (Capacitor)
│     ├─ resources/        Icono 512, gráfico destacado 1024x500, splash (para Play Store)
│     └─ tools/make_assets.py   Genera todo el arte de iconos
└─ docs/privacidad.html    Política de privacidad (obligatoria con anuncios)
```

Cada juego tiene su carpeta `release/google-play/` con el AAB, el arte, las capturas y una guía
`LEEME-GOOGLE-PLAY.md` paso a paso. Comandos desde la raíz: `npm run dev:marea`, `npm run release:prisma`, etc.
Todos los juegos firman con la misma clave `games/orbita/luma-release.jks`.

---

## 1. Requisitos (una sola vez)

| Herramienta | Para qué | Estado en tu PC |
|-------------|----------|-----------------|
| Node.js | Compilar la web del juego | Tienes Node 20. Capacitor 9 pide **Node 24**: los scripts ya usan un Node 24 temporal con `npx`, pero es mejor instalar **Node 24 LTS** desde nodejs.org |
| Android SDK + JDK | Compilar el APK/AAB | ✅ Ya lo tienes |
| Android Studio (opcional) | Probar en emulador o depurar | Recomendado |
| Python + Pillow + numpy | Regenerar iconos | ✅ Ya lo tienes |

```bash
npm install          # en la carpeta raíz "juegos movil"
```

## 2. Jugar y probar en el ordenador

```bash
npm run dev
```
Abre la URL que aparece (también desde el móvil si está en la misma wifi).
En el navegador los anuncios se **simulan** (banner blanco y pantalla negra de 3 s) para poder probar todo el flujo.

Trucos de prueba: `http://localhost:5173/?debug&sector=5` empieza directamente en el sector 5.

## 3. Generar el APK y probarlo en tu móvil

```bash
cd games/orbita
npm run apk
```
El APK queda en `games/orbita/android/app/build/outputs/apk/debug/app-debug.apk`.
Pásalo al móvil e instálalo (activa "Instalar apps de origen desconocido"), o con el móvil conectado por USB y la depuración activada:
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
Con `npm run android` se abre en Android Studio, desde donde puedes usar un emulador.

---

## 4. Anuncios: configurar AdMob (no AdSense)

> **Importante:** en apps Android los anuncios de Google se gestionan con **AdMob**. AdSense es solo para páginas web.
> Puedes usar la misma cuenta de Google y los mismos datos de pago.

1. Entra en <https://admob.google.com> → **Apps → Añadir app** → Android → "¿Publicada en Play Store?" → *No* (la vincularás después).
2. Copia el **ID de aplicación** (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`) y ponlo en
   `games/orbita/android/app/src/main/res/values/strings.xml` → `admob_app_id`.
3. Crea **3 bloques de anuncios**: *Banner*, *Intersticial* y *Bonificado* (recompensado).
4. Pega sus IDs (`ca-app-pub-XXXX/ZZZZ`) en `games/orbita/src/config.js`.
5. En `config.js` deja `testing: true` mientras pruebas. **Pon `testing: false` solo en la versión que subas a Play Store.**
   ⚠️ Nunca pulses tus propios anuncios reales: Google puede cerrar la cuenta.
6. En AdMob → **Privacidad y mensajes**, crea un mensaje de **RGPD** (consentimiento europeo). El juego ya lo muestra automáticamente
   y tiene el botón *Ajustes → Privacidad de anuncios*.
7. Cuando la app esté publicada, vincúlala en AdMob y añade `app-ads.txt` a tu web (AdMob te da el contenido).

Frecuencias de anuncios configurables en `config.js → policy`. Las de serie están pensadas para no espantar a los jugadores
(ver [DISENO.md](DISENO.md#monetización-admob--equilibrio-jugador--ingresos)).

---

## 4b. Publicar GRATIS como juego web (CrazyGames, GameDistribution, itch.io, Poki)

`npm run web` (dentro de `games/orbita`) genera un ZIP por portal con su SDK de anuncios integrado.
Guía paso a paso: [docs/PUBLICAR-WEB.md](docs/PUBLICAR-WEB.md).

## 5. Publicar en Google Play Store

### 5.1 Crear la clave de firma (una sola vez, ¡guárdala bien!)
```bash
cd games/orbita/android
keytool -genkey -v -keystore ../luma-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias luma
```
Copia `keystore.properties.example` como `keystore.properties` y rellena las contraseñas.
Haz copia de seguridad del `.jks` y las contraseñas fuera del ordenador: sin ellos no podrás actualizar el juego
(aunque Play App Signing permite recuperar la clave de subida contactando con Google).

### 5.2 Generar el paquete para la tienda (AAB)
1. `src/config.js` → `testing: false` e IDs reales.
2. `android/app/build.gradle` → sube `versionCode` (+1 en cada subida) y `versionName`.
3. ```bash
   cd games/orbita
   npm run aab
   ```
   Resultado: `android/app/build/outputs/bundle/release/app-release.aab`

### 5.3 Ficha en Play Console (<https://play.google.com/console>, cuota única de 25 $)
- **Crear app** → Juego · Gratis.
- **Icono 512×512**: `resources/playstore-icon-512.png`
- **Gráfico destacado 1024×500**: `resources/feature-graphic-1024x500.png`
- **Capturas**: haz 4-8 en el móvil (menú, partida, sector nuevo, tienda).
- **Política de privacidad**: publica `docs/privacidad.html` (por ejemplo en GitHub Pages gratis), rellena los campos
  `[TU NOMBRE]`, `[EMAIL]`, `[FECHA]` y pon la URL en Play Console y en `src/config.js → privacyUrl`.
- **Contiene anuncios**: Sí.
- **Seguridad de los datos**: declara que la app (a través del SDK de Google Mobile Ads) recoge *ID de dispositivo o de publicidad*,
  *interacciones con la app* y *diagnósticos*, para *publicidad y analíticas*; datos cifrados en tránsito; no se venden.
- **Público objetivo**: 13+ (si incluyes menores de 13, hay que activar el modo para familias en AdMob).
- **Clasificación de contenido**: cuestionario IARC (sin violencia → PEGI 3).
- **Cuentas personales nuevas**: Google exige una **prueba cerrada con al menos 12 testers durante 14 días** antes de producción.
  Busca testers entre amigos o comunidades de testers.

### Textos sugeridos para la ficha
**Título:** LUMA · Órbita – Salto espacial
**Descripción corta:** Salta de planeta en planeta con un solo dedo. ¿Hasta qué sector llegarás?
**Descripción larga:**
> Eres una chispa de luz perdida en el cosmos. Toca para salir disparada de tu órbita y atrápate en el siguiente planeta.
> Fácil de aprender, imposible de dejar.
> ✦ Un solo dedo · ✦ Universo infinito generado al azar · ✦ 7 sectores con nuevos peligros: planetas a la deriva, lunas rocosas,
> soles que colapsan, cometas y agujeros negros · ✦ Combos PERFECTO · ✦ Música que compones tú al jugar ·
> ✦ 12 estelas para desbloquear · ✦ Misiones y recompensa diaria · ✦ Sin conexión

---

## 6. Crear el siguiente juego de la serie

1. Copia `games/orbita` como `games/<nuevo>` (sin `android/`, `dist/`, `node_modules/`).
2. Cambia `name` en su `package.json`, `appId`/`appName` en `capacitor.config.json` (p. ej. `com.lumaseries.marea`)
   y `GAME` en `src/config.js`.
3. Sustituye `game.js`, `world.js`, `render.js` y los textos por la nueva mecánica. Todo lo de `luma-core`
   (anuncios, guardado, misiones, diaria, sonido, tienda) se reutiliza tal cual.
4. `npm install` en la raíz y `npm run cap -- add android` dentro de la carpeta del juego; repite los ajustes de la sección
   "Ajustes Android" de abajo.
5. Añade el juego a `luma-core/src/series.js` (promoción cruzada) con `status: 'live'` cuando esté publicado.

### Ajustes Android ya hechos en Órbita (repetir en cada juego nuevo)
- `AndroidManifest.xml`: `meta-data` de `APPLICATION_ID` de AdMob y `android:screenOrientation="portrait"`.
- `res/values/strings.xml`: `admob_app_id`.
- `MainActivity.java`: pantalla completa inmersiva y pantalla siempre encendida.
- `app/build.gradle`: firma de release con `keystore.properties`.
- `python tools/make_assets.py` para iconos y splash.

## 7. Ajustar el juego
- Dificultad: `src/sectors.js` (`params`, `SECTOR_LEN`, probabilidades de cada peligro).
- Precios y aspectos: `src/skins.js`. Misiones: `src/missions-def.js`. Recompensa diaria: `DAILY_REWARDS`.
- Coste de revivir y gemas gratis: `src/config.js → GAME`.
- Textos e idiomas: `src/strings.js` (añadir un idioma = añadir un bloque, p. ej. `pt: {...}`).
