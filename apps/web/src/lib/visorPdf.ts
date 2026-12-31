// Visor de PDF para navegadores sin visor propio.
//
// Chrome en Android (las PDI del aula llevan Chrome 99) no pinta PDF: dentro de
// un iframe sale en blanco y en pestaña nueva lo descarga. Para esos casos los
// PDF de edumind.es se abren con pdf.js publicado en el mismo dominio
// (https://edumind.es/visor-pdf/). La URL guardada en el
// tablero no cambia: solo se traduce al pintar o abrir.

const HOSTS_EDUMIND = new Set(["edumind.es", "www.edumind.es"]);
export const VISOR_PDF = "https://edumind.es/visor-pdf/web/viewer.html";

/** ¿Este navegador sabe mostrar PDF por sí mismo? Sin la propiedad (Chrome < 94) se asume que no. */
export function tieneVisorPdfPropio(nav: { pdfViewerEnabled?: boolean } | undefined =
  typeof navigator === "undefined" ? undefined : navigator): boolean {
  return nav?.pdfViewerEnabled === true;
}

/**
 * Devuelve la URL con la que mostrar `url`: la del visor si es un PDF de
 * edumind.es y el navegador no tiene visor propio; si no, la misma `url`.
 */
export function urlParaVer(url: string, visorPropio: boolean = tieneVisorPdfPropio()): string {
  if (visorPropio) return url;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  if (u.protocol !== "https:" || !HOSTS_EDUMIND.has(u.hostname)) return url;
  if (!/\.pdf$/i.test(u.pathname)) return url;
  // pdf.js solo abre ficheros de su mismo origen: se le pasa la ruta, no la URL completa
  return `${VISOR_PDF}?file=${encodeURIComponent(u.pathname + u.search)}`;
}
