# > sudo Dungeon_

Roguelike dungeon crawler de acción en tiempo real para el navegador. Eres quien tiene que limpiar un servidor infectado: cinco pisos, muerte permanente y un ransomware al final. Si mueres: **KERNEL PANIC**.

## Qué incluye
- 3 clases (SysAdmin, Pentester, DevOps) con 2 armas a elegir y 2 habilidades cada una
- Esquiva con un instante de invulnerabilidad; cada ataque enemigo se avisa antes de golpear
- 5 enemigos y un jefe, incluidos un troyano disfrazado de backup y gusanos que propagan infección
- Curación, CPU, antivirus, 3 armas y 3 armaduras, experiencia y niveles
- Pixel art y audio propios, generados por código (sin assets de terceros)
- Modo invitado, o cuenta para guardar el progreso en la nube
- Teclado y ratón; en móvil y tablet, joystick flotante y botones grandes, en vertical y apaisado

## Estilo
Un sótano de servidores tomado por una infección que crece como un hongo. El juego se dibuja a baja resolución y se amplía; sprites, escenario y efectos están hechos con código (`src/themes/sysadmin/sprites.ts`, `src/themes/sysadmin/scenery.ts`, `src/ui/fx.ts`). Las tipografías (Pixelify Sans, Courier Prime y Gochi Hand, licencia SIL OFL) van incluidas en la compilación mediante Fontsource.

## Controles
WASD: mover · Flechas: atacar o disparar hacia ese lado (dos a la vez, en diagonal) · Ratón: apuntar y atacar · Espacio: atacar al más cercano · Shift o clic derecho: esquivar · Q / E: habilidades · 1-8: usar objeto · Enter: bajar · P o Esc: pausa · M: sonido

Táctil: joystick en cualquier punto de su zona · ⚔ (mantener) ataca al más cercano · tocar el tablero ataca hacia ahí · botones de esquivar, habilidades y objetos.

## Armas
| Clase | Arma inicial | Alternativa |
|---|---|---|
| SysAdmin | Teclado de acero: barrido | Látigo RJ45: estocada larga y estrecha |
| DevOps | Llave inglesa: barrido | Martillo de build: lento, en área, corta ataques (no los del jefe) |
| Pentester | Inyector: disparo preciso y lejano | Ping flood: 4 proyectiles de corto alcance |

## Desarrollo
```bash
npm install
npm run dev       # solo el juego (modo invitado)
npm run local     # build + API con Postgres en memoria en http://localhost:4173
npm test          # motor, mapas, sprites y API
npm run balance   # un bot juega 80 partidas por arma, sin y con esquiva (compara cambios; no mide la dificultad humana)
```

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
`src/engine/save.ts` separa lo permanente (estadísticas y `profile`, por ejemplo el arma elegida) del intento en curso (`run`). Solo se añaden campos, para que una versión anterior pueda leer el guardado sin perderlos. Antes de convertir un guardado antiguo se conserva una copia en el navegador, y si lo escribió una versión más nueva no se sobrescribe.

## Seguridad y limitaciones
- Contraseñas con scrypt y sal; de los tokens de sesión solo se guarda el hash; consultas parametrizadas; límite de intentos.
- No se pide email, así que no hay recuperación de contraseña.
- La partida se calcula en el navegador y se puede manipular. Antes de añadir un ranking habría que validar las partidas en el servidor.
- Dos dispositivos jugando a la vez con la misma cuenta se pisan el guardado: gana el último.
