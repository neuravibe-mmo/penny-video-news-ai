const FONT_FAMILY = "Be Vietnam Pro";

export function loadFonts() {
  // Local Be Vietnam Pro .ttf files are not tracked in Git (public/media/* is gitignored).
  // Skip requesting missing local files to avoid 404 / NetworkError during Remotion renders.
}

export const fontFamily = `"${FONT_FAMILY}", "Inter", "Noto Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
