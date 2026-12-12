import { continueRender, delayRender, staticFile } from "remotion";

const FONT_FAMILY = "Be Vietnam Pro";

const fontFaces = [
  { weight: 300, file: "BeVietnamPro-Light.ttf" },
  { weight: 400, file: "BeVietnamPro-Regular.ttf" },
  { weight: 500, file: "BeVietnamPro-Medium.ttf" },
  { weight: 600, file: "BeVietnamPro-SemiBold.ttf" },
  { weight: 700, file: "BeVietnamPro-Bold.ttf" },
  { weight: 800, file: "BeVietnamPro-ExtraBold.ttf" },
  { weight: 900, file: "BeVietnamPro-Black.ttf" },
];

let fontsLoaded = false;

export function loadFonts() {
  if (fontsLoaded || typeof document === "undefined" || typeof FontFace === "undefined") {
    return;
  }
  fontsLoaded = true;

  const handle = delayRender("Loading Be Vietnam Pro fonts");
  Promise.all(
    fontFaces.map(({ weight, file }) => {
      const font = new FontFace(
        FONT_FAMILY,
        `url('${staticFile(`fonts/Be_Vietnam_Pro/${file}`)}')`,
        { weight: String(weight), style: "normal" }
      );
      return font
        .load()
        .then(() => {
          document.fonts.add(font);
        })
        .catch(() => { });
    })
  ).finally(() => {
    continueRender(handle);
  });
}

export const fontFamily = `"${FONT_FAMILY}", "Inter", "Noto Sans", sans-serif`;
