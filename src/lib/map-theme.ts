// Detectarea temei întunecate în contextul hărții. Nu depinde de felul în care
// aplicația marchează tema (clasă, data-theme, color-scheme sau media query).

type Rgba = [number, number, number, number];

let probeContext: CanvasRenderingContext2D | null | undefined;

// Convertește orice culoare CSS (rgb, oklch, lab, color()...) în [r, g, b, a].
function toRgba(color: string): Rgba | null {
  if (probeContext === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probeContext = canvas.getContext("2d", { willReadFrequently: true });
  }
  const ctx = probeContext;
  if (!ctx) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#010203";
  ctx.fillStyle = color;
  // O culoare invalidă lasă valoarea sentinelă neschimbată.
  if (ctx.fillStyle === "#010203") return null;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a];
}

function luminance([r, g, b]: Rgba) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// Aceleași selectoare ca în CSS-ul temei întunecate.
const DARK_SELECTOR = '.dark, [data-theme="dark"]';

export function readIsDark(container: HTMLElement) {
  // 1. Selectoarele temei, pe orice strămoș al hărții.
  if (container.closest(DARK_SELECTOR)) return true;
  const styles = getComputedStyle(container);
  // 2. Tema întunecată setează color-scheme: dark (proprietate moștenită).
  if (styles.colorScheme.trim() === "dark") return true;
  // 3. Culoarea reală a fundalului temei, rezolvată în contextul hărții.
  const background = toRgba(styles.getPropertyValue("--background").trim());
  if (background && background[3] > 200) return luminance(background) < 0.4;
  // 4. Ultima soluție: culoarea textului (deschisă = temă întunecată).
  const text = toRgba(styles.color);
  return text ? luminance(text) > 0.6 : false;
}

export function subscribeToTheme(
  container: HTMLElement,
  onChange: () => void,
) {
  let timer: number | undefined;
  const notify = () => {
    onChange();
    // Citește din nou după eventualele tranziții CSS ale temei.
    window.clearTimeout(timer);
    timer = window.setTimeout(onChange, 400);
  };
  const observer = new MutationObserver(notify);
  // Tema poate fi pusă pe orice strămoș (html, body sau un wrapper).
  for (
    let element = container.parentElement;
    element;
    element = element.parentElement
  ) {
    observer.observe(element, { attributes: true });
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", notify);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", notify);
    window.clearTimeout(timer);
  };
}
