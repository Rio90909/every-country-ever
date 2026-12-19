import { ProjectedLabel } from '../types/layers';
import { CUSTOM_FLAG_CHIP_H, CUSTOM_FLAG_CHIP_W, drawCustomFlagCanvas } from './customFlags';

export function renderProjectedLabelsCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  labels: ProjectedLabel[],
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (labels.length === 0) return;

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  for (const label of labels) {
    // Draw short leader line for offset small islands
    if (label.isIslandLeader) {
      ctx.save();
      ctx.strokeStyle = label.selected ? 'rgba(251, 191, 36, 0.78)' : 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(label.anchorX, label.anchorY);
      ctx.lineTo(label.x, label.y);
      ctx.stroke();
      ctx.restore();
    }

    if (label.kind === 'flag' && (label.flag || label.customFlagId)) {
      ctx.font = '15px ui-sans-serif, system-ui, sans-serif';
      const padX = 5;
      const boxW = 24;
      const boxH = 20;
      const rx = label.x - boxW / 2;
      const ry = label.y - boxH / 2;
      ctx.fillStyle = label.selected ? 'rgba(251, 191, 36, 0.25)' : 'rgba(7, 12, 29, 0.8)';
      ctx.strokeStyle = label.selected ? 'rgba(251, 191, 36, 0.9)' : 'rgba(56, 189, 248, 0.4)';
      ctx.lineWidth = label.selected ? 1.4 : 1;
      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();
      if (label.customFlagId) {
        drawCustomFlagCanvas(ctx, label.customFlagId, label.x - CUSTOM_FLAG_CHIP_W / 2, label.y - CUSTOM_FLAG_CHIP_H / 2, CUSTOM_FLAG_CHIP_W, CUSTOM_FLAG_CHIP_H);
      } else if (label.flag) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label.flag, label.x, label.y + 0.5);
      }
      void padX;
      continue;
    }

    const displayText =
      label.kind === 'combined' && label.flag
        ? `${label.flag} ${label.text}`
        : label.kind === 'city'
          ? `• ${label.text}`
          : label.text;

    const isCity = label.kind === 'city'; const isContinent = label.id.startsWith('continent:'); // V7.26 continent dark centered printed
    ctx.font = isContinent
      ? '800 14px ui-sans-serif, system-ui, -apple-system, sans-serif' // V7.38 continent subtle printed
      : label.selected
      ? '800 13px ui-sans-serif, system-ui, -apple-system, sans-serif'
      : isCity
        ? '700 12px ui-sans-serif, system-ui, -apple-system, sans-serif'
        : '700 12.5px ui-sans-serif, system-ui, -apple-system, sans-serif';

    const textWidth = ctx.measureText(displayText).width;
    const chipW = label.customFlagId && label.kind === 'combined' ? CUSTOM_FLAG_CHIP_W + 5 : 0; // V7.35 custom flag chip left of name
    const boxW = Math.ceil(textWidth + chipW + (isContinent ? 16 : 14));
    const boxH = isContinent ? 22 : isCity ? 18 : 20;
    const rx = label.x - boxW / 2;
    const ry = label.y - boxH / 2;

    ctx.fillStyle = isContinent
      ? 'rgba(248, 250, 252, 0.62)'
      : label.selected
      ? 'rgba(15, 23, 42, 0.94)'
      : isCity
        ? 'rgba(8, 22, 34, 0.86)'
        : 'rgba(2, 6, 23, 0.94)';
    ctx.strokeStyle = isContinent
      ? 'rgba(15, 23, 42, 0.35)'
      : label.selected
      ? 'rgba(251, 191, 36, 0.92)'
      : isCity
        ? 'rgba(52, 211, 153, 0.5)'
        : 'rgba(226, 232, 240, 0.75)';
    ctx.lineWidth = label.selected ? 1.4 : 0.9;

    ctx.beginPath();
    ctx.roundRect(rx, ry, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isContinent ? '#0f172a' : label.selected ? '#fef08a' : isCity ? '#a7f3d0' : '#ffffff'; // V7.26 white text only on dark pill, continent dark on light
    if (chipW && label.customFlagId) {
      drawCustomFlagCanvas(ctx, label.customFlagId, rx + 7, label.y - CUSTOM_FLAG_CHIP_H / 2, CUSTOM_FLAG_CHIP_W, CUSTOM_FLAG_CHIP_H);
      ctx.fillText(displayText, label.x + chipW / 2, label.y + 0.5);
    } else {
      ctx.fillText(displayText, label.x, label.y + 0.5);
    }
  }
}
