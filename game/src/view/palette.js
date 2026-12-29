export const TEAM = [
  { name: 'Red', deep: '#8f1518', main: '#dd2f2c', light: '#ff8a74', card: '#c92a28' },
  { name: 'Blue', deep: '#12286e', main: '#2458d8', light: '#8fb4ff', card: '#2250c0' },
];
export const INK = '#1b2338';
export const PAPER = '#f6ead0';
export const LAMP = '#ffc55c';
export const CHALK = '#f3f1e6';
export const SERIF = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = '"Segoe UI", "Avenir Next", "Helvetica Neue", Arial, sans-serif';

/** Draws one line of text; `style` carries size, weight, face, colour and alignment. */
export function write(ctx, text, x, y, { size = 16, weight = 600, face = SANS, colour = CHALK, align = 'left', outline = null, spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${spacing}px`;
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(3, size * 0.2);
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

export function roundedBox(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}
