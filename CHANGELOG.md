# Registro de cambios

Formato libre, en español. Las versiones siguen el `version` de `package.json`.

## Sin publicar

- **Entrar con el móvil:** la pizarra o el ordenador compartido enseñan un QR
  y el docente aprueba la entrada en su teléfono (flujo de código de
  dispositivo, RFC 8628); en la pantalla del aula no se escribe nada. El
  proveedor de identidad tiene que anunciar `device_authorization_endpoint`.
  La dirección para teclear el código a mano sale del enlace que devuelve el
  proveedor, no de un dominio fijo.
- **La sesión deja de llevar el `id_token` en la cookie** (migración v3, tabla
  `oidc_sessions`): con muchos grupos la cabecera pasaba del búfer por defecto
  de nginx y el acceso respondía 502 con la sesión ya creada. La cookie lleva
  ahora un identificador opaco; las cookies anteriores siguen valiendo.
- **Instalaciones propias:** `EDUMIND_RESOURCES_ROOT` apunta por defecto a
  `./data/recursos` y los orígenes propios que los recursos pueden embeber van
  en `EDUMIND_RESOURCES_FRAME_SRC_EXTRA` (ver `.env.example`).
- **La barra de arriba cabe sin deslizarla.** Con todos los rótulos pedía
  1.632 px de ventana (unos 1.875 con sesión): a 1.180 px «PDI» y
  «Compartir» quedaban fuera, a la derecha, y a 820 «Compartir» salía
  cortado. Ahora se aprieta por escalones (`styles.css`): los cinco botones
  de acción pasan a icono —con su `title` y su `aria-label`—, la marca cede
  y luego se oculta solo a la vista, y título, desplegables y rejilla de zoom
  se estrechan. Medido a 1920, 1366, 1280, 1180, 1024 y 820 px, sin sesión y
  con ella: todo dentro y pulsable. A 1.920 px no cambia nada.

- **Una PDI anclada a la versión anterior ya no se queda sin Mates 3D tras
  un despliegue.** El 27/10/2026 la pizarra seguía ejecutando la app vieja
  (el service worker nuevo espera a que nadie esté en clase) y pidió el motor
  3D por su nombre antiguo, que ya no existía: 404 y el widget en blanco.
  Tres arreglos: el script de despliegue (que no forma parte de esta release
  pública) enlaza en la versión nueva los assets de las anteriores que
  conserva (enlaces duros, sin gastar disco); una versión
  pendiente detectada nada más arrancar se aplica en el acto en lugar de
  avisar; y si un chunk en diferido no llega, la app activa la versión
  pendiente y recarga una sola vez (`lib/cargaChunk.ts`, con pruebas).

- **Widget «Cálculo» (estrategias paso a paso):** multiplicar más allá de la
  tabla hecho visible. La pizarra revela los pasos de uno en uno (botones
  Atrás / Paso / Todo, o el deslizador del Inspector) y, al lado, el apoyo
  visual: el **modelo de área** de 23 × 14 partido en sus cuatro productos
  parciales, que se destapan con su paso; la **tabla posicional** de ×10,
  ×100 y ×1000 con las cifras subiendo de lugar; y el **cuadrado** de una
  potencia de exponente 2 o de una raíz cuadrada. Cubre suma y resta
  (descomponer en valor posicional, o redondear y compensar), multiplicación
  (distributiva; atajos ×5, ×9, ×11, ×12, ×15, ×19, ×20, ×21, ×25, ×50, ×99,
  ×101 y redondear y compensar), división (cocientes parciales; atajos ÷4,
  ÷5, ÷8, ÷20, ÷25, ÷50), potencia (producto repetido) y raíz cuadrada y
  cúbica por tanteo. La lógica es pura (`lib/calculo.ts`, 27 pruebas) y el
  widget se prueba renderizado sobre canvas.

Cuatro fases de la auditoría integral de octubre de 2026, cada una con
guardias automáticas en
`apps/web/src/pruebas/`.

- **Fase 0, quitar el ruido:** paneles sin desenfoque y con fondo opaco;
  respaldo de cada `color-mix()` para Chrome 99; Poppins y Bricolage servidas
  desde el propio servidor; un solo panel flotante abierto a la vez y la
  biblioteca cerrada al arrancar; inspector solo con selección; los widgets
  nuevos nacen en el centro de lo visible; el temporizador suena al terminar;
  el service worker ya no precachea el motor 3D (1,9 MB → 1,1 MB); diálogo
  propio en lugar de `window.prompt`.
- **Fase 1, herramientas de aula a un toque:** barra de acciones sobre el
  widget seleccionado; «Grande» lleva un widget a toda la pantalla; timer con
  presets y cuenta por instante de fin; ruleta con rueda real y «retirar al
  elegido»; varios dados; lista de clase por tablero con grupos y parejas;
  marcador de equipos; gestos de trabajo; edición de notas y textos sobre el
  lienzo; favoritos del perfil siempre visibles. «Grande» y la barra de
  favoritos hacen lo que en `jjdeharo/escritorio` (Juan José de Haro, sobre
  la idea original de María Teresa González, CC BY-SA 4.0) hacen «maximizar»
  y la barra de tareas; se toma el enfoque, no el código.
- **Fase 2, sistema de diseño ejecutable:** `lib/tokens.ts` con los valores
  de Lámina para los widgets (Konva no lee CSS), probado contra
  `lamina-v1.css`; los ocho colores más repetidos sustituidos por tokens y
  variables; un componente `Panel` para los ocho paneles y una sola caja
  modal; solo iconos Lucide (fuera emojis y glifos, que salían como cajas en
  la PDI); barra lateral de ocho entradas de 56 px; un único selector de
  aspecto que incluye el modo noche.
- **Fase 3, motor:** el editor deja de suscribirse al tablero entero
  (selectores finos; el guardado local, el aviso entre pestañas y la subida a
  la nube viven en un componente aparte que no pinta nada); la rueda y el
  pinch mueven el lienzo directamente y guardan el encuadre al soltar; los
  widgets que se repintan solos (temporizador, reloj, medidor, ruleta, dados)
  van en una capa propia; el lápiz acumula los puntos sin pasar por React y el
  borrador confirma al soltar; Inspector, recursos, versiones, sala, entrar y
  guía se cargan en diferido (el chunk inicial baja 27 kB).
- **Fase 4, el escritorio de verdad:** la plantilla «Escritorio docente» (la
  primera pantalla de un docente nuevo) deja de cargar tres apps enteras en
  iframes y pasa a ser un escritorio de herramientas de aula (timer,
  semáforo, gestos, medidor, ruleta y grupos) con las apps EDUmind como
  tarjetas que abren en otra pestaña; los avisos del medidor de ruido se
  guardan en el tablero, como ya hacían los segundos del timer y los nombres
  retirados de la ruleta; el shell (barra superior, menú, paletas, favoritos y
  paneles) está en castellano, gallego e inglés, con un selector en la barra
  superior que se recuerda en el dispositivo. El modelo de escritorio de
  herramientas y el shell en gallego vienen de `jjdeharo/escritorio`
  (ver CREDITS.md).
- **Cronómetro con vueltas y metrónomo** (lo que quedaba de la Fase 1.4,
  mismo esqueleto que el timer): el cronómetro cuenta por instante de
  arranque, así que sigue tras recargar, en «Grande» y en el proyector, y
  anota hasta cincuenta vueltas con su duración; el metrónomo lleva pulsos
  por minuto y compás en el tablero (el primer pulso suena más agudo y la
  fila de pulsos se ilumina), y suena con un oscilador, sin descargar nada.
  Los dos van en la capa viva y en la paleta «Aula»; el cronómetro entra en
  los favoritos del perfil «Sesión activa».
- **Mates 3D, quitar piezas de una en una:** un toque sobre una pieza de
  base 10 la selecciona (borde blanco) y el botón «Quitar», o Supr, la retira
  sola; antes solo se podía «Vaciar» el suelo entero. Tocar el suelo suelta la
  selección. La regla es pura (`removePiece`) y tiene prueba en cada commit y
  en `check:space3d`.

- **Panel del aula:** la comprobación de sesión usaba `AbortSignal.timeout`,
  que el Chrome 99 del panel (Android 11) no tiene; el error dejaba la app
  siempre en anónimo sin preguntar al servidor, y «Entrar con el móvil»
  parecía no llegar aunque Authentik ya había aprobado. Ahora el tope de
  espera va con `AbortController`.

## 0.1.1 — 2026-09-26

Revisión con la rúbrica VCER (evaluación del 2026-09-25).

- **Datos personales:** las respuestas del alumnado en la sala de clase se
  borran del servidor a las 24 h (antes solo al pulsar «limpiar»). La vista del
  alumnado avisa de que el nombre es opcional, admite alias y lo ve solo su
  docente. `PRIVACIDAD.md` nuevo, en español.
- **Accesibilidad:** vía de teclado y lector de pantalla para el lienzo (lista
  accesible de elementos: flechas, Mayús+flechas, Enter); etiqueta en el
  selector de tema; contraste de «Iniciar sesión» a 5,2:1; filas de la
  biblioteca sin controles anidados; `<main>` y `h1` (también en la vista del
  alumnado y en móvil); landmarks con nombre. Cero violaciones de axe-core en
  inicio, biblioteca, 375 px y sala.
- **Contenido:** tildes en actividades y plantillas.
- **Documentación:** `CREDITS.md`, `DECISIONES.md`, este registro; README con
  qué hace, qué guarda, con qué se comunica, cómo modificarlo y «Hecho con IA».
- Enlace a los créditos desde el pie de la biblioteca.

## 0.1.0 — 2026-09-13

Primera release pública saneada: pizarra local-first con widgets, plantillas,
actividades guiadas, sala de clase, música de aula CC BY y sistema visual Lámina.
