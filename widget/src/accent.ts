/** Black or white, whichever reads better on the colour. Undefined if it isn't a colour. */
export function textOn(color: string, inside: Element): string | undefined {
  if (!CSS.supports("color", color)) return undefined;
  // Lets the browser work out values like var(--brand)
  const probe = document.createElement("i");
  probe.style.color = color;
  inside.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d")!;
  context.fillStyle = computed;
  // Hex comes back for ordinary colours. Others, like oklch(), have to be painted.
  let rgb = /^#(..)(..)(..)$/.exec(context.fillStyle)?.slice(1).map((x) => parseInt(x, 16));
  if (!rgb) {
    context.fillRect(0, 0, 1, 1);
    rgb = Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }
  return luminance(rgb) > 0.179 ? "#000" : "#fff";
}

export function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((x) => {
    const c = x / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
