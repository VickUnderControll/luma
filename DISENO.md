# LUMA Series · Documento de diseño

## 1. La serie

**LUMA** es una serie de juegos móviles *hyper-casual / casual* unidos por la misma identidad:
luz sobre fondos oscuros, una chispa como protagonista, música generativa y controles de un solo dedo.
Cada juego explora una mecánica distinta, pero todos comparten el motor `luma-core`: anuncios,
guardado, economía de gemas, misiones, recompensa diaria, sonido, vibración y promoción cruzada.

| # | Juego | Mecánica principal | Estado |
|---|-------|--------------------|--------|
| 1 | **LUMA · Órbita** | Saltar de órbita en órbita entre planetas | ✅ Hecho |
| 2 | LUMA · Marea (idea) | La chispa flota en un océano de luz; mantener pulsado = sumergirse, soltar = emerger, siguiendo corrientes | Propuesta |
| 3 | LUMA · Prisma (idea) | Girar un prisma para refractar el haz de luz hacia cristales del color correcto | Propuesta |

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

## 4. Ideas para próximas versiones
- Tabla de clasificación y logros con Google Play Games Services.
- Compra integrada "Quitar anuncios" (Google Play Billing).
- Modo "Reto diario" con semilla fija igual para todos.
- Eventos de temporada (paletas especiales).
