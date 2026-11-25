# > sudo Dungeon_

Roguelike dungeon crawler por turnos para el navegador. Eres quien tiene que limpiar un servidor infectado: cinco pisos, muerte permanente y un ransomware al final. Si mueres: **KERNEL PANIC**.

## Qué incluye
- 3 clases (SysAdmin, Pentester, DevOps) con ataque básico y 2 habilidades cada una
- 5 enemigos y un jefe, incluidos un troyano disfrazado de backup y gusanos que propagan infección
- Curación, CPU, antivirus, 3 armas y 3 armaduras, experiencia y niveles
- Pixel art y audio propios, generados por código (sin assets de terceros)
- Modo invitado, o cuenta para guardar el progreso en la nube
- Teclado y controles táctiles

## Controles
WASD / flechas: mover y atacar · F: ataque · Q / E: habilidades · 1-8: usar objeto · Mayús+número o clic derecho: tirarlo · Espacio: esperar · Enter: bajar · M: sonido · Esc: menú

## Desarrollo
```bash
npm install
npm run dev       # solo el juego (modo invitado)
npm run local     # build + API con Postgres en memoria en http://localhost:4173
npm test          # motor, mapas, sprites y API
npm run balance   # simula 400 partidas por clase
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
src/engine/            reglas del juego, sin DOM; azar con semilla y estado serializable
src/themes/sysadmin/   clases, enemigos, objetos y sprites
src/ui/                canvas, audio, guardado e interfaz
api/                   funciones de Vercel: cuentas y partidas
```
El motor está preparado para añadir otra temática. De momento, la interfaz y algunos textos del motor siguen siendo específicos de `sysadmin` y habrá que extraerlos al crear la segunda.

## Seguridad y limitaciones
- Contraseñas con scrypt y sal; de los tokens de sesión solo se guarda el hash; consultas parametrizadas; límite de intentos.
- No se pide email, así que no hay recuperación de contraseña.
- La partida se calcula en el navegador y se puede manipular. Antes de añadir un ranking habría que validar las partidas en el servidor.
- Dos dispositivos jugando a la vez con la misma cuenta se pisan el guardado: gana el último.
