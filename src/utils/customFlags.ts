// V7.34: five hidden places have no Unicode flag emoji; they render custom
// SVG flags (components/PlaceFlag.tsx) and never a parent country's flag.
export const CUSTOM_FLAG_IDS = new Set([
  'somaliland',
  'northern_cyprus',
  'abkhazia',
  'south_ossetia',
  'transnistria',
]);

export interface FlagPlace {
  id: string;
  flag: string;
  name?: string;
}

/** Pure-text contexts (quiz prompts): stripe squares in the custom flag's
 * colours — never blank, never a parent country's flag. Canvas/JSX spots
 * draw the real custom flag instead (drawCustomFlagCanvas / PlaceFlag). */
const CUSTOM_FLAG_STRIPES: Record<string, string> = {
  somaliland: '🟩⬜🟥',
  northern_cyprus: '⬜🟥⬜',
  abkhazia: '🟩⬜🟥',
  south_ossetia: '⬜🟥🟨',
  transnistria: '🟥🟩🟥',
};
export function flagText(place: FlagPlace): string {
  const stripes = CUSTOM_FLAG_STRIPES[place.id];
  return stripes ? `${stripes} ` : `${place.flag} `;
}

/** V7.35: simplified custom flag drawn on canvas (globe labels + Flag Mode
 * fill) for the five places with no flag emoji. Never a parent flag. */
export const CUSTOM_FLAG_CHIP_W = 18;
export const CUSTOM_FLAG_CHIP_H = 12;

function canvasStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const px = cx + rad * Math.cos(a);
    const py = cy + rad * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawCustomFlagCanvas(
  ctx: CanvasRenderingContext2D, id: string,
  x: number, y: number, w: number, h: number,
): boolean {
  if (!CUSTOM_FLAG_IDS.has(id)) return false;
  const band = (yy: number, hh: number, color: string) => {
    ctx.fillStyle = color; ctx.fillRect(x, y + yy, w, hh + 0.5);
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  switch (id) {
    case 'somaliland':
      band(0, h / 3, '#007a3d'); band(h / 3, h / 3, '#ffffff'); band((2 * h) / 3, h / 3, '#ce1126');
      ctx.fillStyle = '#000000'; canvasStar(ctx, x + w / 2, y + h / 2, h * 0.16);
      break;
    case 'northern_cyprus':
      band(0, h, '#ffffff'); band(h * 0.1, h * 0.13, '#e30a17'); band(h * 0.77, h * 0.13, '#e30a17');
      ctx.fillStyle = '#e30a17';
      ctx.beginPath(); ctx.arc(x + w * 0.43, y + h / 2, h * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + w * 0.48, y + h / 2, h * 0.165, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e30a17'; canvasStar(ctx, x + w * 0.65, y + h / 2, h * 0.12);
      break;
    case 'abkhazia':
      for (let i = 0; i < 7; i++) band((i * h) / 7, h / 7, i % 2 === 0 ? '#009b4d' : '#ffffff');
      ctx.fillStyle = '#d21034'; ctx.fillRect(x, y, w * 0.4, (h * 3) / 7);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.15 + 0.7 * (i / 6));
        canvasStar(ctx, x + w * 0.2 - w * 0.14 * Math.cos(a), y + h * 0.21 - h * 0.12 * Math.sin(a), Math.max(1, h * 0.045));
      }
      // Simplified white open hand: palm block in the canton.
      ctx.fillRect(x + w * 0.16, y + h * 0.24, w * 0.09, h * 0.15);
      break;
    case 'south_ossetia':
      band(0, h / 3, '#ffffff'); band(h / 3, h / 3, '#ce1126'); band((2 * h) / 3, h / 3, '#f9d616');
      break;
    case 'transnistria':
      band(0, h * 0.375, '#de2010'); band(h * 0.375, h * 0.25, '#007a3d'); band(h * 0.625, h * 0.375, '#de2010');
      ctx.fillStyle = '#ffd700';
      ctx.font = `${Math.max(6, h * 0.3)}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('☭', x + w * 0.14, y + h * 0.2);
      break;
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(x + 0.35, y + 0.35, w - 0.7, h - 0.7);
  ctx.restore();
  return true;
}
