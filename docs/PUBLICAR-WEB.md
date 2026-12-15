# Publicar LUMA · Órbita gratis en portales web

```bash
cd games/orbita
npm run web
```
Genera en `games/orbita/web-builds/` un ZIP por portal (cada uno con el SDK de anuncios de ese portal ya integrado):

| ZIP | Portal | Anuncios | Coste |
|-----|--------|----------|-------|
| `luma-orbita-crazygames.zip` | crazygames.com | SDK de CrazyGames (revivir, x2, entre partidas) | Gratis |
| `luma-orbita-gamedistribution.zip` | gamedistribution.com (lo reparte a cientos de webs) | SDK de GameDistribution | Gratis |
| `luma-orbita-poki.zip` | poki.com (muy selectivo, por solicitud) | SDK de Poki | Gratis |
| `luma-orbita-itch.zip` | itch.io (escaparate, sin anuncios; admite donaciones) | Ninguno | Gratis |

Portadas listas en `games/orbita/resources/web/` (1920×1080, 800×1200, 800×800, 630×500).

En los portales se ocultan solos los enlaces externos (Más juegos, Compartir, Privacidad): sus normas no los permiten
y la privacidad y los anuncios los gestiona el propio portal.

---

## 1. CrazyGames (recomendado para empezar)
1. Crea cuenta de desarrollador en **developer.crazygames.com**.
2. *Submit game* → tipo **HTML5** → sube `luma-orbita-crazygames.zip`.
3. Orientación: **vertical / portrait**; marca que funciona en **móvil y ordenador**.
4. Sube las portadas de `resources/web/`.
5. Título: **LUMA Orbit** · Categoría: *Casual / Arcade* · Controles: *Click / tap / Space to jump*.
6. Descripción (en inglés, su público es mundial):
   > You are a spark of light lost in space. Tap to fly off your orbit and get caught by the next planet.
   > One-finger controls, an endless procedurally generated universe and 7 sectors with new hazards:
   > drifting planets, rocky moons, collapsing suns, comets and black holes. Chain PERFECT jumps for combos,
   > collect gems, unlock 12 trails and complete missions. Every jump plays a note: you compose music as you play.
7. Revisan el juego (QA) y lo lanzan primero en prueba; si funciona bien, lo promocionan más.
8. En tu panel configura los datos de pago (PayPal o banco). Pagan tu parte de los ingresos de anuncios a partir de un mínimo.

## 2. GameDistribution
1. Crea cuenta en **gamedistribution.com** → *Developers* → *Upload game*.
2. Te da un **Game ID**. Pégalo en `games/orbita/src/config.js` → `PORTALS.gdGameId`.
3. Vuelve a generar: `npm run web -- gamedistribution`.
4. Sube `luma-orbita-gamedistribution.zip` y las portadas. Ellos lo revisan y lo distribuyen a muchas webs de juegos;
   ganas un porcentaje de los anuncios que se ven en todas ellas.

## 3. itch.io (escaparate, para darte a conocer)
1. Cuenta en **itch.io** → *Upload new project* → *Kind of project: HTML*.
2. Sube `luma-orbita-itch.zip` → marca *This file will be played in the browser*.
3. Tamaño del marco: **450 × 760** y marca *Mobile friendly* + *Fullscreen button*.
4. Precio: *No payments* o *Donate*. Sirve para conseguir jugadores y opiniones.

## 4. Poki
Solicita en **developers.poki.com**. Son muy selectivos; si te aceptan, te piden el juego y usan su SDK (ya integrado).

---

### Reglas que el juego ya cumple
- Anuncio entre partidas solo en pausas naturales (al pulsar *Otra vez* o *Menú*), nunca jugando.
- No se muestra un anuncio entre partidas si en esa misma muerte ya se ofreció revivir con anuncio (norma de CrazyGames).
- Los recompensados siempre son opcionales.
- Se silencia el sonido durante los anuncios.
- Avisos `gameplayStart/Stop`, `loadingStop` y `happytime` (récord) al SDK.

### Importante
- No subas el mismo ZIP a portales distintos: cada uno lleva el SDK de su portal.
- Algunos portales piden **exclusividad** para darte más visibilidad o mejor reparto. Lee las condiciones antes de aceptar.
- No juegues ni pulses anuncios tú mismo para "probar ingresos": cuenta como fraude.
