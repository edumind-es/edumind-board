// Tokens del Sistema Lámina para el código que no puede leer CSS.
//
// Los widgets dibujan en un <canvas> con Konva y Konva no entiende
// `var(--lm-ink)`: hasta octubre de 2026 cada widget llevaba sus colores a
// mano (415 hex literales en TSX, tres paletas conviviendo) y el sistema
// visual se quedaba en el :root de styles.css. Este módulo es la misma lista
// que `src/vendor/lamina-v1.css`; una prueba (tokens.test.ts) comprueba que
// los valores coinciden, así que cambiar Lámina obliga a cambiar aquí, y al
// revés.
//
// Nombres en castellano y sin «-deep»: las variantes «profundo» son las únicas
// válidas para texto pequeño sobre papel (≥ 4,5:1).

export const LAMINA = {
  // Los Cinco Mundos (color plano)
  fisico: "#e8613f",
  social: "#e8a92e",
  emocional: "#6ea94a",
  mental: "#3f7d99",
  interior: "#2c5c66",
  // Variantes para texto pequeño sobre papel
  fisicoProfundo: "#a63a1f",
  socialProfundo: "#7d560e",
  emocionalProfundo: "#3f6b2a",
  mentalProfundo: "#2f6076",
  interiorProfundo: "#2c5c66",
  // Papel y tinta
  papel: "#e9e6dd",
  papel2: "#f0ede5",
  tinta: "#1c1a16",
  tinta2: "#4f4a41",
  tinta3: "#8a8377",
  regla: "#c7c0b1"
} as const;

/** Nombre de cada token en lamina-v1.css, para la prueba de coincidencia. */
export const LAMINA_CSS: Record<keyof typeof LAMINA, string> = {
  fisico: "--lm-fisico",
  social: "--lm-social",
  emocional: "--lm-emocional",
  mental: "--lm-mental",
  interior: "--lm-interior",
  fisicoProfundo: "--lm-fisico-deep",
  socialProfundo: "--lm-social-deep",
  emocionalProfundo: "--lm-emocional-deep",
  mentalProfundo: "--lm-mental-deep",
  interiorProfundo: "--lm-interior-deep",
  papel: "--lm-paper",
  papel2: "--lm-paper-2",
  tinta: "--lm-ink",
  tinta2: "--lm-ink-2",
  tinta3: "--lm-ink-3",
  regla: "--lm-rule"
};

/**
 * Lo que consumen los widgets: nombres por función, no por color, para que
 * «el fondo de un widget» sea una sola decisión y no 37 literales.
 */
export const TOKENS = {
  /** Fondo de la mayoría de widgets (papel elevado). */
  papelWidget: LAMINA.papel2,
  /** Texto y trazos sobre papel. */
  tinta: LAMINA.tinta,
  tintaSuave: LAMINA.tinta2,
  /** Acento principal (terracota, mundo físico). */
  acento: LAMINA.fisico,
  /** Acento para texto pequeño o estados de alerta. */
  acentoProfundo: LAMINA.fisicoProfundo,
  /** Acento secundario (teal, mundo interior): marcos, cabeceras. */
  acento2: LAMINA.interior,
  /** Filetes y bordes suaves. */
  linea: LAMINA.regla,
  /** Blanco puro: solo sobre fondos saturados. */
  blanco: "#ffffff"
} as const;
