# > sudo Dungeon_

Roguelike dungeon crawler de acción en tiempo real para el navegador. Eres quien tiene que limpiar un servidor infectado: bajas piso a piso, con muerte permanente y un jefe al fondo. Si mueres: **KERNEL PANIC**.

## Qué incluye
- 3 clases (SysAdmin, Pentester, DevOps) con 2 armas a elegir y 2 habilidades cada una
- Esquiva con un instante de invulnerabilidad; cada ataque enemigo se avisa antes de golpear
- Enemigos que cambian la forma de pelear, como un troyano disfrazado de backup o gusanos que propagan infección
- Equipo con ranuras de arma, armadura y dos módulos; mochila para comparar y cambiar piezas sin perderlas
- Cajas y botín en tres calidades, con ocho efectos que cambian la forma de jugar
- Un parche a elegir entre tres cada vez que bajas de piso
- Créditos para gastar en la máquina expendedora y commits, la moneda que se conserva entre intentos
- Acto 1 de la campaña: cuatro pisos con ambiente y música propios, cuatro enemigos nuevos y un jefe en tres fases, «El Legacy»
- Partida clásica aparte: cinco pisos y un ransomware al final
- Campaña con una base que se recorre andando: mejoras permanentes, almacén y rescate de equipo (la partida clásica sigue aparte)
- Curación, CPU, antivirus, 3 armas y 3 armaduras, experiencia y niveles
- Minimapa de lo explorado; al ampliarlo el tiempo se para
- Pixel art y audio propios, generados por código (sin assets de terceros)
- Modo invitado, o cuenta para guardar el progreso en la nube
- Teclado y ratón; en móvil y tablet, joystick flotante y botones grandes, en vertical y apaisado

## Estilo
Un sótano de servidores tomado por una infección que crece como un hongo. El juego se dibuja a baja resolución y se amplía; sprites, escenario y efectos están hechos con código (`src/themes/sysadmin/sprites.ts`, `src/themes/sysadmin/scenery.ts`, `src/ui/fx.ts`). Las tipografías (Pixelify Sans, Courier Prime y Gochi Hand, licencia SIL OFL) van incluidas en la compilación mediante Fontsource.

## Controles
WASD: mover · Flechas: atacar o disparar hacia ese lado (dos a la vez, en diagonal) · Ratón: apuntar y atacar · Espacio: atacar al más cercano · Shift o clic derecho: esquivar · Q / E: habilidades · 1-8: usar objeto · I: equipo y mochila · Tab: mapa · Enter: bajar o abrir la máquina · P o Esc: pausa · M: sonido

Táctil: joystick en cualquier punto de su zona · ⚔ (mantener) ataca al más cercano · tocar el tablero ataca hacia ahí · botones de esquivar, habilidades y objetos · 🎒 equipo y mochila · tocar el minimapa lo amplía.

## Armas
| Clase | Arma inicial | Alternativa |
|---|---|---|
| SysAdmin | Teclado de acero: barrido | Látigo RJ45: estocada larga y estrecha |
| DevOps | Llave inglesa: barrido | Martillo de build: lento, en área, corta ataques (no los del jefe) |
| Pentester | Inyector: disparo preciso y lejano | Ping flood: 4 proyectiles de corto alcance |

## Inventario
- Los consumibles se apilan de 5 en 5 en 8 huecos; los 8 son los accesos rápidos y se pueden reordenar.
- Nada se tira. Un objeto solo sale al usarlo con éxito o al venderlo en la máquina, con confirmación. Lo equipado no se puede vender.
- Si no hay sitio, la pieza se queda en el suelo.
- Las reglas están en `src/engine/gear.ts` y `src/engine/game.ts`. Lo que se ve de cada efecto usa la misma geometría que decide el daño.

## Campaña: la guardia
- En la base hay cinco puestos: tu mesa, las taquillas (clase y arma), el terminal de mejoras, el almacén y el servidor. Se llega andando (WASD o flechas), tocando el suelo o con los botones.
- El servidor lleva al acto 1: cuarto de cableado, archivo de cintas, CPD sin refrigeración y sala sin inventariar, donde espera «El Legacy».
- Una campaña empezada antes del acto termina sus cinco pisos; las bajadas nuevas son del acto.
- El intento del acto se guarda en `actRun`, aparte de `run`, para que una versión antigua no lo pise.
- Al acabar un intento eliges qué equipo guardas: 1 pieza si caes o abandonas y 3 si ganas. La elección no se pierde si cierras el juego.
- En cada bajada sacas una copia de una pieza del almacén (dos con la mejora). El original no se pierde. La copia de un arma entra con +2 de ataque como mucho y la de una armadura con 2 de defensa; no se puede vender ni rescatar.
- Una pieza del almacén solo desaparece si la reciclas, con confirmación, a cambio de commits.
- Reglas en `src/engine/meta.ts`; geometría de la sala en `src/engine/base.ts`.

## Desarrollo
```bash
npm install
npm run dev       # solo el juego (modo invitado)
npm run local     # build + API con Postgres en memoria en http://localhost:4173
npm test          # motor, mapas, sprites y API
npm run e2e       # PC, tablet y móvil simulados en Chrome (usa el ya instalado, o CHROME_PATH)
npm run e2e:sin-acto # compilado con VITE_ACT1=0: el intento del acto se conserva sin asomar
npm run e2e:sin-rutas # compilado con VITE_ROUTES=0: las mismas pruebas sin bifurcaciones
npm run e2e:sin-acto2 # compilado con VITE_ACT2=0: sin el acto 2
npm run balance   # un bot juega 80 partidas por arma, sin y con esquiva (compara cambios; no mide la dificultad humana)
npm run music -- tema.wav 60 0 0 floor2  # pinta un tema en un WAV (menu, classic, floor1-4, boss, win, lose)
```

La música y los efectos se sintetizan con WebAudio, sin archivos. Las canciones son datos de la temática (`src/themes/sysadmin/music.ts`, formato en `src/themes/music.ts`) y las toca `src/ui/music.ts`.

Para el bot en el acto 1: `ACT=1 npm run balance`. El acto va activado; compilar con `VITE_ACT1=0` lo oculta (no hace falta ninguna variable en Vercel ni al generar el ZIP).

Las salas y rutas del acto (bifurcaciones con puertas) van activadas, y qué salas tocan cambia de un intento a otro. `VITE_ROUTES=0` compila sin ellas. Para el bot: `ACT=1 ROUTES=1 npm run balance` (`DOOR=event`, por ejemplo, fuerza esa sala; `EVENTS=all` o `none` acepta todo o nada en las terminales).

El acto 2 («La nube») va activado: se desbloquea al vencer una vez a El Legacy y se elige en el puesto de la base. Tiene sus enemigos, jefe (El Orquestador), música, la sala Pipeline y ocho sucesos de terminal. `VITE_ACT2=0` compila sin él (un intento suyo guardado se conserva sin tocarlo). Para el bot: `ACT=2 ROUTES=1 npm run balance`.

## Despliegue en Vercel
1. Importa el repo (framework: Vite).
2. En **Storage**, conecta una base de datos **Neon** al proyecto: añade `DATABASE_URL`.
3. Vuelve a desplegar. Las tablas se crean solas en la primera petición.

Sin base de datos el juego funciona igual en modo invitado.

## Publicar en un portal (itch.io y similares)
```bash
VITE_API_BASE=https://TU-DESPLIEGUE.vercel.app npm run build:itch
```
Genera `sudo-dungeon-web.zip` con `index.html` en la raíz.

## Arquitectura
```
src/engine/            reglas del juego, sin DOM; paso fijo a 60 Hz, azar con semilla y estado serializable
src/themes/sysadmin/   toda la ambientación: textos, clases, armas, enemigos, objetos, sprites, escenario y logotipo
src/themes/active.ts   qué ambientación usa la interfaz
src/ui/                canvas, audio, guardado e interfaz
api/                   funciones de Vercel: cuentas y partidas
```
Para otra ambientación se crea una carpeta en `src/themes/` con las mismas piezas (`Theme` y `Look`) y se cambia `active.ts`. Una prueba comprueba que el motor funciona con una ambientación renombrada sin dejar textos de la actual. Quedan en `src/ui/` algunas frases de ayuda, los dibujos de ciertos efectos y los colores de la hoja de estilos.

## Guardado
`src/engine/save.ts` separa lo permanente (estadísticas y `profile`, por ejemplo el arma elegida, los commits, las mejoras y el almacén) del intento en curso (`run`). Solo se añaden campos, para que una versión anterior pueda leer el guardado sin perderlos. El equipo nuevo se refleja además en los campos antiguos con identificadores que la versión anterior conoce. Antes de convertir un guardado antiguo se conserva una copia en el navegador, y si lo escribió una versión más nueva no se sobrescribe.

## Seguridad y limitaciones
- Contraseñas con scrypt y sal; de los tokens de sesión solo se guarda el hash; consultas parametrizadas; límite de intentos.
- No se pide email, así que no hay recuperación de contraseña.
- La partida se calcula en el navegador y se puede manipular. Antes de añadir un ranking habría que validar las partidas en el servidor.
- Dos dispositivos jugando a la vez con la misma cuenta se pisan el guardado: gana el último.

## Licencia
© 2026 José Ángel Alejo Sillero.

El código, el pixel art y el audio (todo generado por código) se publican bajo la licencia **GNU AGPL-3.0** ([`LICENSE`](LICENSE)). Puedes estudiarlo, modificarlo y compartirlo, pero si publicas una versión modificada, aunque sea como web, tienes que liberar su código bajo la misma licencia y mantener la atribución.

Las tipografías incluidas (Pixelify Sans, Courier Prime y Gochi Hand) tienen su propia licencia, SIL OFL 1.1.
