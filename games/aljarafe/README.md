# Aljarafe

Caza en primera persona y mundo abierto en el Aljarafe sevillano, con una comarca que administrar entre salida y salida: de una piedra en la Edad del Cobre a un coto moderno con fincas.

## Jugar

```
npm install
npm run dev        # navegador, http://localhost:5199
npm run desktop    # ventana de escritorio (Electron)
```

| Tecla | Acción | Tecla | Acción |
| --- | --- | --- | --- |
| WASD | Andar | F | Leer y seguir un rastro |
| Ratón | Mirar | B | Mirar lejos y fijar piezas |
| Clic derecho | Apuntar (o con un toque, en Ajustes) | Q | Reclamo |
| Clic izquierdo | Tensar y soltar, o disparar | G | Mandar al perro (la caza menuda abatida la cobra solo) |
| Mayús | Correr | R / X | Cargar / cambiar de munición |
| C / Z | Agacharse / tumbarse | T | Esperar otra hora |
| Espacio | Saltar | M / Tab | Mapa / libro |
| E | Leer una huella, cobrar la pieza, recoger flechas | 1 a 9 | Cambiar de arma |
| V | Acompañar al proyectil: siempre, al acertar o nunca | | |

Escape pone el juego en pausa y suelta el ratón; al volver, el juego lo recoge solo. F11 cambia entre pantalla completa y ventana. Solo puede haber una ventana abierta: si se vuelve a abrir el juego, pasa al frente la que ya estaba.

Donde el agua cubre se va a nado: Mayús bracea más fuerte y no se puede disparar. Las piezas que caen en el río flotan y el agua las arrima a la orilla.

También hay mando y controles táctiles: el juego cambia solo según lo que se use. En el móvil, manteniendo «Lanzar» y arrastrando se apunta con la cuerda tensa.

### En el iPhone, sin tienda

`npm run build:web` deja en `dist-web` una versión que se instala desde Safari (Compartir, «Añadir a pantalla de inicio») y funciona sin internet. Con cada cambio en GitHub se compila sola y queda en la entrega `aljarafe-web`, de donde la coge el servidor. El instalador está en `tools/servidor`; necesita un `datos.env` que no se sube.

### Modalidades

En el mapa hay nueve sitios marcados: red de pájaros, palomos de muestra, perdiz con reclamo, conejo con hurón, liebre con galgos, zorzales al paso, patos con cabresto, montería y aguardo. Se empiezan con E en el sitio o desde la pestaña «Modos» del libro, y duran unos minutos. Cada una enseña sus teclas en pantalla; T la termina.

### El tiro

Cada animal lleva dentro corazón, pulmones, hígado, tripa, cerebro, espina y huesos, y lo que pasa depende de lo que toque el proyectil y de cuánto entre. Corazón o cerebro lo tumban; con los pulmones corre poco; con la tripa hay que esperar y seguir la sangre. Tras cada tiro sale una lámina con la entrada, la distancia y la velocidad. La cámara puede acompañar al proyectil: siempre, solo si acierta o nunca (Ajustes).

Las armas se cambian por pieles; la munición, los avíos y las fincas se pagan con el dinero de cada época. Cada precio dice en qué se paga y cuánto te falta.

La munición se gasta. En la pestaña «Tienda» del libro se compra, se elige clase y se mejoran los avíos; las flechas y lanzas que claves se recogen con E.

## Qué hay dentro

| Carpeta | Contenido |
| --- | --- |
| `src/core` | Simulación sin gráficos: economía, encargos, acabados, logros |
| `src/mundo` | Mundo en primera persona: terreno, hierba, árboles, cielo, fauna, sentidos y huida, balística, armas |
| `src/ui` | Interfaz en Preact y mapas |
| `src/audio` | Banco de grabaciones, mezcla, sonido en el espacio y música |
| `src/play.ts` | Une simulación, mundo, sonido e interfaz |
| `public` | Texturas, modelos horneados y grabaciones (`son/`) |
| `electron` | Ventana, guardado en disco y logros de Steam |
| `steam` | Subida, logros, acabados para el inventario, ficha e imágenes |
| `docs` | Diseño, fuentes históricas y licencias |
| `tools/recursos` | Conversión de los modelos, cielos y sonidos libres, y la música (`musica.py`) |
| `tools` | Escultura de la fauna, horneado, bot de equilibrio, pruebas y empaquetado |

## Órdenes útiles

```
npm test                       # pruebas de economía, fauna y balística
npm run balance -- 4 24        # un bot juega 24 h cobrando una pieza cada 4 minutos
npm run bake                   # vuelve a esculpir fauna y manos
npm run fotos                  # rehace los retratos (con npm run dev en marcha)
npm run steam                  # rehace logros.csv e items.json
npm run build:web              # dist-web, para alojarlo en una web
npm run pack:win               # release/Aljarafe-win32-x64
npm run pack:linux             # release/Aljarafe-linux-x64
```

Para publicarlo: `steam/PUBLICAR.md`. Para el mercado de acabados: `steam/MERCADO.md`. Licencias de terceros: `public/licencias.txt`.
