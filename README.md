# > sudo Dungeon_

Roguelike dungeon crawler de acción en tiempo real para el navegador. Eres quien tiene que limpiar un servidor infectado: cinco pisos, muerte permanente y un ransomware al final. Si mueres: **KERNEL PANIC**.

## Qué incluye
- 3 clases (SysAdmin, Pentester, DevOps) con 2 armas a elegir y 2 habilidades cada una
- Esquiva con un instante de invulnerabilidad; cada ataque enemigo se avisa antes de golpear
- 5 enemigos y un jefe, incluidos un troyano disfrazado de backup y gusanos que propagan infección
- Equipo con ranuras de arma, armadura y dos módulos; mochila para comparar y cambiar piezas sin perderlas
- Cajas y botín en tres calidades, con ocho efectos que cambian la forma de jugar
- Un parche a elegir entre tres cada vez que bajas de piso
- Créditos para gastar en la máquina expendedora y commits, la moneda que se conserva entre intentos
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
- De momento el servidor lleva a los cinco pisos de la partida clásica.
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
npm run e2e:act   # lo mismo con el acto 1 activado
npm run balance   # un bot juega 80 partidas por arma, sin y con esquiva (compara cambios; no mide la dificultad humana)
```

### Acto 1 (en construcción)
Los cuatro pisos nuevos y sus enemigos están terminados; falta su jefe, «El Legacy». En lo publicado va desactivado y la campaña sigue con los cinco pisos. Para probarlo en local:
```bash
VITE_ACT1=1 npm run dev     # solo el juego, en modo invitado
VITE_ACT1=1 npm run local   # con cuentas, sobre Postgres en memoria
```
No pongas esa variable en Vercel ni al generar el ZIP. Mientras no esté su jefe, el acto termina en el Ransomware. Para el bot: `ACT=1 npm run balance`.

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
