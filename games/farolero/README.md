# El Farolero

Souls-like en un pueblo real entero a escala 1:1 (Three.js): veinte guardianes, tres subterráneos, enemigos por las calles, historia con tres finales y 36 misiones secundarias. `npm run dev:farolero` desde la raíz y abrir http://localhost:5190.

- `src/stage.js`: plaza. Lo visual está separado de alturas y colisiones, para poder cambiarlo por un escaneo.
- `src/facades.js`: fachadas reales anotadas a mano (posición, huecos, colores) y coches aparcados. `src/street.js`: coches y contenedores.
- `src/rig.js`: esqueleto, cinemática inversa de brazos y piernas, poses por claves.
- `src/player.js`, `src/boss.js`: ataques (tablas `ATK`), ventanas de daño, IA y fases.
- `tools/make_cars.py`: genera los coches (carrocería en `src/cars.json` y texturas `public/tex/car_*`), diseño propio sin marcas ni matrículas. `tools/make_grime.py`: manchas, chorreones y grietas (`grime.jpg`) que `stage.js` aplica en coordenadas de mundo.
- Al cargar, `stage.capture()` fotografía la propia plaza y la usa como entorno: es lo que se refleja en cristales, chapa y armadura.
- `tools/make_textures.py` y después `tools/photo_textures.py <carpeta de fotos>`: materiales. Las fotos originales no se guardan aquí.
- `tools/catastro_to_json.py`: contornos de edificios.

Fuentes: Dirección General del Catastro, PNOA (IGN, CC BY 4.0), animaciones y esqueleto de Quaternius (CC0).

Personajes (licencia CC BY 4.0: hay que citar a los autores allí donde se publique):
- Caballero: «Lowpoly PBR Knight Armour» de soidev, https://sketchfab.com/3d-models/7e8485a272784e6cb3b5bda68ff319fa
- El Farolero: «Treeman» de bumstrum, https://sketchfab.com/3d-models/e3a094316a8c4820a94d271afffe497c

Para regenerarlos: `node tools/fbx_dump.mjs modelo.fbx volcado`, `python tools/build_characters.py knight|tree volcado tools/base/hero.glb|boss.glb public/models/knight.glb|treeman.glb` y `python tools/character_textures.py <texturas caballero> <texturas árbol>`.

Antes de publicar: no incluir matrículas, números de casa ni el nombre real de la plaza.

## El pueblo

- `tools/town/`: de los datos públicos al juego. `parse.py`, `geo.py`, `build.py` y `layout.py` leen Catastro, OpenStreetMap, PNOA y relieve; `export.py <carpeta de datos>` escribe `public/town/town.json` (casas, calles, árboles, farolas, coches y las doce arenas, tabla `zones`); con `--suelo` rehace también `ground.webp`. `map.py` dibuja la lámina del mapa y `aire.py` recorta la vista aérea real de cada arena.
- `src/town/`: el pueblo se levanta por trozos de 64 m en un worker (`mesh.js`), con árboles por instancias (`plants.js`). `landmarks.js`, `temples.js` y `sites.js` son los monumentos y plazas hechos a mano: planta medida en Catastro y ortofoto, alzado interpretado a partir de fotos públicas, sin medir. `props.js` es el mobiliario (bancos, bolardos, setos, vallas) y `skins.js` fija el color y los huecos de las casas concretas que rodean cada arena.
- Casas y calles vistas a pie de calle: `tools/town/fachadas.txt` tiene una línea por casa anotada (los códigos se explican en su cabecera) y `node tools/town/casas.mjs` la pasa a `src/town/casas.js`. `src/town/calles.js` convierte esos códigos en aspecto; las casas sin anotar toman la fachada de una vecina anotada y los huecos de otra, sin contar la de al lado. `src/town/vias.js` dice qué calles son de adoquín, qué acera llevan y dónde van naranjos y bolardos.
- Cosas de la calle: `src/town/enseres.js` dibuja maceteros, motos, señales, postes, veladores, papeleras, tapas y lo que asoma en fachadas y azoteas (parabólicas, termos, tendederos, buganvillas); `dress()` de `calles.js` decide dónde va cada una según las calles de `vias.js`, y `world.js` les pone colisión. `node tools/town/arreglos.mjs` retoca `town.json` después de `build.py` (calles que se metían dentro de una casa).
- `tools/town/prueba_trozos.mjs [parte] [partes]`: levanta todos los trozos en Node y avisa de fallos; dice también cuáles pesan más.
- Las imágenes de Google Maps y Street View solo se miran como referencia: ninguna está en el juego ni en este repositorio.
- `src/quest.js`: zonas, viajes y progreso guardado. `src/foes.js`: los doce guardianes (`k` ritmo, `dmg` daño, `cd` pausa entre ataques, `lv` nivel del 1 al 4). La dificultad del menú está en `DIF`, en `src/main.js`. `src/places.js`: nombre, dato y encuadre de cada sitio. `src/map.js`: mapa y minimapa.
- `src/bonfire.js`: una hoguera por zona, junto al punto de llegada. Descansar (`rest()` en `main.js`, `Quest.rest`) llena vida y frascos, devuelve a su sitio a los guardianes vencidos y fija dónde se reaparece al morir. Ganar un combate cura, pero ya no rellena frascos. En desarrollo, `__fuego(['calero'])` lo fotografía.
- `public/town/sitio/`: fotos tomadas dentro del juego (en desarrollo, `__site('calero')` devuelve la imagen). `public/town/aire/`: ortofoto PNOA (IGN, CC BY 4.0).
- Datos del mapa: © colaboradores de OpenStreetMap (ODbL). Los créditos del menú tienen que seguir a la vista.

## Historia, misiones y armas (0.8.0)

- `src/historia.js`: todo el texto. Vecinos, los pasos de la historia principal, quince misiones secundarias (el resto, en `historia2.js`). Una misión es una lista de pasos con su tipo (`k`: talk, use, pick, kill, boss, fire, lamps, wave, elite, chase, lead, hear, pages, ronda, final); `src/misiones.js` sabe jugar cada tipo. Todos los vecinos son inventados.
- `src/animas.js`: figuras de los vecinos. `src/mobs.js`: enemigos de calle y élites, y dónde salen (816 puestos).
- `src/arms.js`: dieciséis armas en seis maneras de pelear. `k` daño frente a la espada, `po` desequilibrio, `lo`/`hi` alcance, `fx` efecto del golpe fuerte. `src/combat.js`: guardia, desvío y objetos.
- `src/saga.js`: lumbre (la moneda), niveles, armas, amuletos, objetos y otra noche (repetir más difícil). Se guarda dentro de la misma partida (`farolero-p`); las partidas anteriores a la 0.8.0 entran y reciben las armas de los guardianes ya vencidos.
- `src/panel.js`: bolsa, diario, nivel y forja (en una hoguera) y puesto (vecinos que venden).
- `tools/pruebas.js`, solo en desarrollo: `ready()`, `setup()`, `uno('cartero')` juega una misión sola, `__sim('sereno', 90)` un combate.
- Teclas: WASD y ratón; clic ligero, clic derecho fuerte; Espacio rodar; Mayús correr; C cubrirse (justo a tiempo, desvía); Q fijar; E curarse; G usar objeto y X cambiarlo; 1 2 3 o rueda, arma; F hablar, encender y descansar; I bolsa; J diario; M mapa.
- Fachadas: 6.612 de las 6.693 casas que dan a una calle tienen apunte propio en `fachadas.txt`. Salen de mirar una a una las fotos oficiales de fachada del Catastro y Street View; solo se guardan los códigos, ninguna imagen ni referencia catastral. Una nota por parcela, así que las parcelas con varias casas la comparten.

## El juego completo (1.0.0)

- `src/historia2.js`: la segunda mitad de la historia (capítulos VII a XII, pasos 15 a 31), los tres finales, nueve vecinos y once misiones más (26 en total), los 28 azulejos, el bestiario y los 26 logros. Tipos de paso nuevos en `src/misiones.js`: visit, cita, azu y bestia.
- `src/zonas.js` y `src/foes2.js`: los ocho guardianes que no son de los doce (cuatro en la calle, tres bajo tierra y el del final). `src/toro.js` es el Toro de Fuego, con esqueleto propio.
- `src/planos.js`: planos de los subterráneos, dibujados con letras (cada una, 4 x 4 m). `src/subsuelo.js` los levanta con su luz ya calculada, sus palancas, rejas, cofres y trampas; `src/bocas.js` son las bajadas desde la calle y `src/esfera.js` el escenario del último combate. Son inventados: en el pueblo real no hay nada debajo de esos sitios que sepamos. Texturas: `python tools/subsuelo_textures.py`.
- `src/cine.js`: prólogo, finales, créditos y cámara de fotos. `src/menu.js`: tres partidas (`farolero-p`, `farolero-p2`, `farolero-p3`) y opciones (`farolero-op`). `src/logros.js`: logros, consejos y porcentaje. Las partidas terminadas en la 0.8 siguen por el paso 15.
- Choques invisibles: `node tools/town/repasa.mjs` se pasa una vez después de `export.py`. Cierra los huecos por los que se entraba en las manzanas, levanta las casas enterradas y añade las paredes que faltan. Escribe en `town.json` y cada pasada vuelve a partir algunas tapias: guardar copia antes de repetirlo.
- `src/util.js`, `nearFade`: las hojas se aclaran cuando tapan al enemigo.
- Retratos (`public/town/boss`), fotos (`sitio`) y vistas desde arriba (`aire`) de los guardianes nuevos están hechos dentro del juego; las vistas aéreas de los doce primeros son ortofoto PNOA.
- Pruebas: `mision('principal', { jefes: true })` juega la historia peleando de verdad.

## Jefes más duros, fragua y un pueblo que cambia (1.1.0)

- `src/golpes.js`: golpes y encadenados de los guardianes. `TALLA` ajusta vida, guardia y esquiva; `hard` marca los golpes que no se paran (el arma se pone roja antes). En la tercera fase se desata una tormenta.
- `src/oficio.js`: desgaste (`dur`, de 100 a 0; mellada pega un 14 % menos y rota la mitad), reparación, temple hasta +8, materiales y la receta de cada arma: molde o pieza, hierro, lumbre y materiales. `src/fragua.js` es la fragua de la Herrera, junto a la primera hoguera.
- `src/historia3.js`: la Herrera, la Espigadora, la Aparejadora y los cinco capítulos de su plano (`obra1` a `obra5`), sin ningún guardián: llegar, tocar campanas de oído, abrir válvulas, subir cuadros de luz, quemar zarzas y encender la feria. También los ocho enemigos con nombre que andan sueltos (`SUELTOS`). Pasos nuevos: reach, tane, noria y caen.
- `src/mundo.js`: lo que esos capítulos cambian en el pueblo (`SITIOS`): niebla, agua, luz, zarzas y feria, también en el mapa. Se guarda en `s.mundo`. Los sitios son reales; lo que pasa en ellos, inventado.
- `src/aliados.js`: los cinco vecinos que acompañan (`GENTE`). Se eligen en una hoguera, pestaña Compañía; con ayuda, el guardián tiene un 30 % más de vida. Si caen, se les levanta con F.
- `src/bichos.js`: esqueletos propios del podenco y del empedrado. Los tipos nuevos y dónde salen están en `src/mobs.js`.
- `src/clima.js`: el tiempo (claro, nubes, lluvia, tormenta y calima), suelo mojado con charcos, rayos, pájaros, luciérnagas y ruidos sueltos. Se fija en Opciones, Tiempo. En desarrollo, `__g.W.clima.salta('lluvia')`.
- Las partidas de versiones anteriores entran tal cual: las armas de guardianes ya vencidos que faltaran llegan como pieza para forjar.

## Gráficos y movimiento (1.2)

- `src/luz.js`: niebla con altura y sol (dentro de los trozos de sombreador de three) y el afinado del último pase. Cielo, luna y luz de noche, en `src/stage.js`.
- `src/town/hierba.js`: hierba, espigas y flores en parques y campo, y matojos al pie de los muros. No crece en solerías ni en corros de pelea.
- `src/town/material.js`: relieve por paralaje en adoquín, piedra, ladrillo y solería (`relieve` en las calidades Ultra y Alta; es el número de pasos).
- `src/paso.js`: andar va por fórmula; trotar y esprintar salen del clip `run` del animador (muestreado al cargar), con la zancada ajustada a la velocidad real. `LLEVA` dice cómo se lleva cada familia de armas a cada velocidad.

## Desvío y golpes críticos (1.3)

Las reglas están en `src/critico.js`; los movimientos, en `src/esgrima.js` (con los clips de `src/esgrima.datos.js`), que los apunta y los ajusta a cada arma.

- **Combo fuerte**: tres golpes distintos por arma (`CADENA` en `src/esgrima.js`). El segundo cuesta y pega un 15 % menos, el tercero un 20 % más; el primero conserva los números de siempre.

- **Desvío** (`V`, gatillo izquierdo o el botón del escudo con rayas): `PARRY.on` es la ventana en segundos, que crece con `parry` del arma. Fallarlo deja vendido. Cubrirse justo a tiempo sigue desviando, pero a los grandes les hace la mitad.
- **Remate**: el que queda abierto (`open`) recibe un crítico con el ataque ligero o el fuerte. Los guardianes se abren al aturdirse.
- **Por la espalda**: solo con el ataque fuerte y solo a sombras con cuerpo de persona; los guardianes no.
- Mientras dura, el jugador no recibe golpes. El daño sale del golpe fuerte del arma, multiplicado en `remata()`.

## Sonidos, materiales y cuerpos (1.3.4)

- `public/snd/sonidos.ogg` + `sonidos.json`: 188 grabaciones CC0 en una sola pista, agrupadas (`filo`, `chapa`, `lena`, `grune`…). Autores en `public/snd/CREDITOS.txt`. Se rehacen con `python -I tools/sonidos.py <carpeta con los paquetes>`; ahí se elige qué toma va en cada grupo.
- `src/audio.js`: `suena(grupo, …)` toca una toma al azar; `desde(pos)` la coloca a su lado y a su distancia. Si la pista no carga, cada sonido tiene su versión sintetizada. El volumen de los quejidos de quien juega está en `esfuerzo()`; el aviso de que te han visto, en `shade()`.
- `src/gastado.js`: `gasta()` da óxido, desconchones, arañazos y filo pulido a cualquier material; `hoja()` y `corva()` forjan las hojas.
- `src/anda.js`: enemigos, guardianes y vecinos andan con el paso de `src/paso.js`, acusan los golpes y sueltan el arma hacia atrás al desviarlos. Es solo postura: no cambia daño, alcance ni tiempos.

## Manzanas cerradas

Por el pueblo solo se anda por la calle: patios, solares cercados y rendijas entre casas están tapados con muro y ahí no aparece nada.

- `public/town/paso.bin`: plano de paso, 1 m por casilla. Lo usan `Town.paso()` e `inside()`, y por ellos `W.free`, las apariciones y el rescate de quien se queda encerrado.
- Para rehacerlo si cambia el pueblo, con el juego abierto en el puerto 5190: `node tools/town/plano.cjs plano.json` (con los muros añadidos quitados), `python3 tools/town/manzanas.py plano.json` y `node tools/town/empuja.cjs`, que empuja contra todo el borde y dice por dónde se entra.
- Un paso de misión con `pared: true` se cuelga de la fachada a la calle más próxima a sus coordenadas (`Misiones.fachada`).

## iPhone y web instalable

- `npm run build:web` deja en `dist-web` la versión ligera como app web (necesita Python con Pillow y ffmpeg). Se sube tal cual a cualquier alojamiento con HTTPS; vale una subcarpeta.
- `tools/sw.js` guarda todos los archivos en el móvil y los sirve sin red; `tools/web.py` le pone la lista. Una versión nueva baja solo lo que cambia y entra al volver a abrir el juego.
- `tools/servidor/`: para ponerla en un servidor propio con Docker y Caddy. `paquete.sh salida.zip` junta juego e instalador; `instalar.sh` lo monta o lo actualiza, y deshace el cambio de Caddy si falla. Necesita `datos.env` (`DOMINIO`, `IP`, `OTRA_WEB`, `ORIGEN`), que no se sube.
- Publicar es subir el cambio: `.github/workflows/farolero-web.yml` compila y deja el paquete en la entrega `farolero-web`; el servidor lo mira cada 5 minutos (`actualiza.sh`) y lo cambia solo.
- `src/touch.js`: `MOVIL` es el aparato y `TOUCH` con qué se juega en cada momento; `usa()` cambia los controles al tocar la pantalla, el teclado, el ratón o el mando. `LIGERO` decide gráficos y texturas.
- `src/mando.js`: mando en la web y en la app (jugar, menús, mapa, bolsa, diálogos, vibración y rótulos de Xbox, PlayStation o Nintendo). En los textos, `<kbd data-b="n">` pone el nombre del botón n. `#cruz` (en `panel.js`) enseña frasco, armas y objetos; los iconos están en `src/iconos.js`.
- `src/pwa.js`: avisos del menú, giro de pantalla y vuelta de segundo plano. Solo actúa en esta compilación (`window.__WEB`).

## Móvil (Android)

- `npm run apk -w games/farolero`: compila la versión móvil, reduce sus texturas y genera `android/app/build/outputs/apk/debug/app-debug.apk`. La versión de PC (`npm run build`, en `dist/`) no pasa por ahí.
- `src/touch.js`: detección de móvil y controles táctiles. `src/lite.js`: calidades del móvil y todo lo que se aligera (sombra de 4 muestras, cielo precalculado, halos en vez de luces y resplandor). En PC no se ejecuta.
- Para probarlo en el PC: `npm run dev -w games/farolero` y abrir `http://localhost:5190/?movil`; el paquete real se sirve con `npm run preview:movil -w games/farolero`.
- Iconos: `python tools/make_icons.py`, a partir de `resources/jefe-1024.jpg`.
- Para publicar: falta `android/keystore.properties` (hay un ejemplo) y cambiar el nombre real de la plaza.
