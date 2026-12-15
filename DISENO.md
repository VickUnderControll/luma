# LUMA Series · Documento de diseño

## 1. La serie

**LUMA** es una serie de juegos móviles *hyper-casual / casual* unidos por la misma identidad:
luz sobre fondos oscuros, una chispa como protagonista, música generativa y controles de un solo dedo.
Cada juego explora una mecánica distinta, pero todos comparten el motor `luma-core`: anuncios,
guardado, economía de gemas, misiones, recompensa diaria, sonido, vibración y promoción cruzada.

| # | Juego | Mecánica principal | Estado |
|---|-------|--------------------|--------|
| 1 | **LUMA · Órbita** | Saltar de órbita en órbita entre planetas | ✅ Hecho |
| 2 | **LUMA · Marea** | Mantener pulsado = bucear; soltar = salir disparado por el aire. Aros de luz, perlas y criaturas | ✅ Hecho |
| 3 | **LUMA · Prisma** | Tocar izquierda/derecha para girar un prisma de 3 caras: cada cristal debe chocar con la cara de su color | ✅ Hecho |
| 4 | **LUMA · Cumbre** | Carrera 3D infinita por crestas de montaña (deslizar: carril, salto, agacharse, girar). Te persigue un alud | ✅ Hecho |
| 5 | **LUMA · Selva** | Carrera 3D por pasarelas de un bosque mágico, con lianas y troncos rodantes. Te persigue la Niebla | ✅ Hecho |
| 6 | **LUMA · Duna** | Carrera 3D por cañones del desierto, con rampas y arenas movedizas. Te persigue la tormenta de arena | ✅ Hecho |

Los juegos 4-6 forman la sub-serie **LUMA Run** y comparten el motor 3D `luma-run` (Three.js), además de `luma-core`.

## 2. Mecánicas revisadas en los juegos de más éxito (y cómo se aplican)

Son patrones de diseño del género. Se usan como ideas generales: no se copia el contenido, el arte ni el nombre de ningún juego.

| Mecánica | Por qué funciona | En Órbita |
|----------|------------------|-----------|
| **Un toque** | Se aprende en 2 segundos, se puede jugar con una mano en cualquier sitio | Tocar = salir disparado en tangente |
| **Fácil de aprender, difícil de dominar** | Retiene a jugadores casuales y a expertos | Cualquier captura vale, pero el **PERFECTO** (entrar hacia el centro) da combos |
| **Dificultad en escalera** ("dientes de sierra") | La tensión sube y luego da un respiro; evita la frustración y marca hitos | Sectores de 12 planetas: dentro de cada uno sube la dificultad, al empezar el siguiente baja un poco |
| **Introducir de una en una** | Cada mecánica nueva se presenta sola antes de mezclarla | Cada sector presenta 1 elemento nuevo con un aviso en pantalla |
| **Infinito procedural** | Partidas siempre distintas, sin fin de contenido | Generación aleatoria; tras el sector 7 el ciclo se repite más rápido (II, III…) |
| **"Una más"** | Partidas cortas y reinicio instantáneo | Botón "Otra vez" grande y la partida empieza al momento |
| **Combos y multiplicadores** | Premian la habilidad y dan picos de emoción | PERFECTO ×N suma puntos extra |
| **Recompensar el riesgo** | Decisiones interesantes | Saltar un planeta (+2), esquivar por los pelos (+1), gemas fuera de la ruta y planetas dorados |
| **Feedback jugoso ("juice")** | Sensación de calidad | Partículas, ondas, vibración del teclado, temblor de pantalla, cámara lenta al morir, números flotantes |
| **Sonido que responde** | Inmersión | Cada captura toca la siguiente nota de una escala: el jugador "compone" mientras juega |
| **Metajuego / progresión** | Motivos para volver | Gemas → 12 aspectos con estelas distintas |
| **Misiones rotativas** | Objetivos a corto plazo | 3 misiones activas que escalan de nivel sin fin |
| **Recompensa diaria con racha** | Hábito diario (retención D1/D7) | 7 días crecientes; si faltas un día, vuelves al día 1 |
| **Desbloqueos por logro** | Estatus | Aspectos "Corona" y "Supernova" solo por récord |
| **Segunda oportunidad** | Reduce la frustración y monetiza bien | Revivir 1 vez por partida (anuncio o gemas), con cuenta atrás de 5 s |
| **Recompensados opcionales** | El jugador elige ver anuncios = mejor experiencia y más ingresos | Revivir, x2 gemas, gemas gratis, x2 diaria, aspecto "Neón" |
| **Onboarding sin texto** | Nadie lee tutoriales | Mano animada + línea guía de puntería en las 3 primeras partidas |
| **Compartir récord** | Crecimiento orgánico | Botón Compartir en el fin de partida |
| **Promoción cruzada** | Cada juego impulsa la serie | "Más juegos LUMA" |

## 3. LUMA · Órbita en detalle

### Bucle principal
1. La chispa orbita un planeta.
2. Tocas → sale disparada en línea recta (tangente).
3. Si entra en el campo de otro planeta → queda atrapada (+1 punto).
4. Si se pierde en el vacío o choca → fin (o revivir).

### Puntuación
- +1 por planeta nuevo (+N si te saltas planetas, +2 de bonus por salto doble).
- **PERFECTO**: si tu trayectoria apuntaba cerca del centro → combo +1, bonus = combo (máx. +5).
- **¡POR POCO!**: +1 por cada peligro que esquivaste rozando.
- Planeta dorado: +5 gemas.

### Sectores (escalones)
| Sector | Nombre | Novedad |
|--------|--------|---------|
| 1 | Aurora | Planetas fijos, lo básico |
| 2 | Marea Coral | Planetas que se desplazan |
| 3 | Cinturón Ámbar | Lunas rocosas que giran en la órbita: hay que salir antes de chocar |
| 4 | Soles Moribundos | Estrellas que colapsan unos segundos después de llegar |
| 5 | Lluvia de Cometas | Cometas que cruzan la pantalla (con aviso en el borde) |
| 6 | Horizonte Oscuro | Agujeros negros que curvan tu trayectoria |
| 7 | Singularidad | Todo mezclado |
| 8+ | Aurora II… | El ciclo se repite más rápido y difícil, sin fin |

Parámetros que suben con la dificultad: velocidad de giro, distancia entre planetas, tamaño de órbita (más pequeña),
margen de captura (más estrecho) y velocidad de vuelo. Todos tienen tope para que siempre sea justo.

### Monetización (AdMob) – equilibrio jugador / ingresos
- **Banner**: solo en menús y fin de partida, nunca durante el juego.
- **Intersticial**: máx. 1 cada 3 partidas, ≥150 s entre ellos, nunca en las 3 primeras partidas del jugador,
  nunca en los primeros 90 s de la sesión ni justo tras un recompensado.
- **Recompensados**: siempre opcionales y con valor real.
- Consentimiento GDPR (UMP) y botón de opciones de privacidad.
- Preparado para un futuro "Quitar anuncios" (campo `noAds` en el guardado).

## 4. LUMA · Marea en detalle

### Bucle principal
1. La chispa avanza sola sobre el mar.
2. **Mantener pulsado** = bucea (acelera hacia el fondo). **Soltar** = el agua la empuja hacia arriba (más fuerte cuanto más hondo).
3. Al cruzar la superficie sale volando; la gravedad la devuelve al agua. Mantener en el aire = caer más rápido.
4. Choca con el fondo, una roca o una criatura → fin (o revivir).

### Puntuación
- +1 cada 100 unidades recorridas.
- Aro: +2. Por el centro (**PERFECTO**): +1 + combo (máx. +5). Aro dorado: +5 gemas.
- **¡GRAN SALTO!** (más de 0,9 s en el aire): +2. **¡POR POCO!**: +1.

### Sectores (6.500 unidades cada uno)
| Sector | Nombre | Novedad |
|--------|--------|---------|
| 1 | Bahía Lunar | Aros, perlas y rocas del arrecife |
| 2 | Jardín de Medusas | Medusas que suben y bajan |
| 3 | Corrientes | Zonas que empujan hacia arriba o abajo |
| 4 | Cielo Espinoso | Erizos flotando en el aire: no saltar de más |
| 5 | Paso de Anguilas | Anguilas rápidas con aviso en el borde derecho |
| 6 | Tormenta Eléctrica | Rayos periódicos (bucear hondo protege) y olas más altas |
| 7 | Abismo | Todo mezclado; después el ciclo se repite más rápido |

## 5. LUMA · Prisma en detalle

### Bucle principal
1. Un prisma de 3 caras (3 colores) en el centro. Los cristales llegan desde fuera.
2. Las direcciones se dividen en **3 zonas fijas** (arriba, abajo-derecha, abajo-izquierda). Tocar izquierda/derecha gira el prisma 120° y cambia qué color mira a cada zona.
3. Cristal que choca con la cara de su color → absorbido y refractado en un haz. Color equivocado → grieta. 3 grietas → fin (o revivir).
4. **Generador justo:** cada impacto se puede resolver con un solo toque (con 3 caras, cualquier color está a 1 giro), y entre impactos siempre hay un tiempo mínimo de reacción.

### Puntuación
- Cada cristal: +multiplicador (×1, y +1 cada 10 seguidos, máx. ×5).
- **¡JUSTO!** (girar menos de 0,28 s antes del impacto): +2. Cristal con gema: +1 gema; dorado: +5.
- Cada color lleva un símbolo (punto, anillo, barra) para jugadores con daltonismo.

### Sectores (24 cristales cada uno)
| Sector | Nombre | Novedad |
|--------|--------|---------|
| 1 | Alba | Solo desde arriba |
| 2 | Rosa de los Vientos | Desde las 3 zonas |
| 3 | Gemelos | Dos cristales a la vez (mismo giro válido para ambos) |
| 4 | Camaleón | Cristales que cambian de color a mitad de camino (parpadean antes) |
| 5 | Remolino | Cristales en espiral: cuenta dónde terminan |
| 6 | Estampida | Cristales que aceleran de golpe |
| 7 | Espectro | Todo mezclado; después el ciclo se repite más rápido |

## 6. LUMA Run (Cumbre, Selva, Duna)

### Motor común `luma-run`
- Three.js con geometría procedural y colores por vértice: aspecto "realista suave", sin texturas pesadas.
  Cielo con sol y nubes, niebla, sombras, partículas de clima, tono ACES.
- 3 carriles. Deslizar ←/→ cambia de carril (o gira en los cruces), ↑ salta y ↓ se agacha (en el aire, cae rápido).
- El circuito se encadena con giros de 90°, nunca 3 seguidos hacia el mismo lado.
- Obstáculos: bloque, bajo (saltar), alto (agacharse), mixto, hueco, agujero, móvil, hielo, liana, rampa y arena.
- **Separación justa:** la distancia entre filas sale del tiempo de reacción y de cuántos carriles hay que moverse.
  Un bot honesto aguanta más de 5 minutos, así que nunca hay trampas imposibles.
- **Perseguidor:** un roce te hace tropezar y aparece detrás de ti. Un segundo roce antes de alejarte = te atrapa.
- Calidad automática: si baja de 38 fps, pasa a modo ligero.

### Técnicas de retención aplicadas (investigación)
| Técnica | De dónde | Cómo está en LUMA Run |
|---------|----------|-----------------------|
| Dificultad en diente de sierra | Análisis de progresión en runners (Game Developer); curvas de dificultad (PocketGamer.biz) | Cada sector de 520 m sube la velocidad y la densidad. Al empezar el siguiente baja un poco: tensión y alivio |
| Multiplicador permanente por misiones | Análisis de Subway Surfers (Game World Observer) | 3 misiones activas; cada 3 completadas, +1 al multiplicador (hasta x30) |
| Power-ups mejorables | Ídem | Imán, escudo, x2 y turbo, con 5 niveles de duración comprados con gemas |
| Objetivo visible | "10 formas de retener jugadores" (Game Developer) | Marca de tu récord dentro del propio camino |
| Tutorial jugando | Ídem | Las 3 primeras partidas: cámara lenta e indicaciones en el momento justo |
| Recompensa al riesgo | Ídem | Rozar obstáculos (near miss) y rachas dan bonus |
| Variedad | Ídem | 7 sectores temáticos por juego, con clima y luz propios, y un obstáculo estrella en cada uno |
| Volver cada día | Motor `luma-core` | Recompensa diaria, revivir con anuncio y 12 trajes |

### Sectores
- **Cumbre:** Sendero del Alba · Puerta de Piedra · Glaciar · Aludes · Grietas · Ventisca · La Cima
- **Selva:** Bosque Dorado · Raíces Altas · Lianas · Troncos Rodantes · Pasarelas Rotas · Noche de Luciérnagas · Corazón del Bosque
- **Duna:** Mar de Dunas · Arcos de Piedra · Rampas · Arenas Movedizas · Rocas Rodantes · Tormenta de Arena · El Oasis

Después del sector 7 el ciclo se repite más rápido.

## 7. Ideas para próximas versiones
- Tabla de clasificación y logros con Google Play Games Services.
- Compra integrada "Quitar anuncios" (Google Play Billing).
- Modo "Reto diario" con semilla fija igual para todos.
- Eventos de temporada (paletas especiales).
