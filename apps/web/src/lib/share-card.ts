import type { NutriGrade, ProductApiResponse, TrafficLightLevel } from '@truelabel/schemas';

const GRADE_COLORS: Record<NutriGrade, { bg: string; ink: string }> = {
  A: { bg: '#0f6e4a', ink: '#ffffff' },
  B: { bg: '#5d8a21', ink: '#0b1403' },
  C: { bg: '#e0aa26', ink: '#1a1302' },
  D: { bg: '#a8440c', ink: '#ffffff' },
  E: { bg: '#b42d26', ink: '#ffffff' },
};

const LEVEL_COLORS: Record<
  TrafficLightLevel,
  { bg: string; border: string; ink: string; label: string }
> = {
  green: { bg: '#ebf6f0', border: '#c5e4d4', ink: '#0d4b33', label: 'LOW' },
  yellow: { bg: '#fcf4e1', border: '#edd9a6', ink: '#644006', label: 'MEDIUM' },
  red: { bg: '#fceceb', border: '#f2c8c5', ink: '#6d1f1b', label: 'HIGH' },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Generates a crisp 1080×1350 WhatsApp/Instagram-friendly PNG verdict card using HTML5 Canvas
 * with zero external dependencies.
 */
export async function generateVerdictCardBlob(data: ProductApiResponse): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Warm alabaster background
  ctx.fillStyle = '#f7f7f5';
  ctx.fillRect(0, 0, W, H);

  // Outer card
  drawRoundRect(ctx, 56, 56, W - 112, H - 112, 48);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 21, 18, 0.1)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Brand mark
  drawRoundRect(ctx, 112, 116, 68, 68, 20);
  ctx.fillStyle = '#0b6b4f';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px Inter Variable, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LC', 146, 151);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0e1512';
  ctx.font = '700 38px Inter Variable, system-ui, sans-serif';
  ctx.fillText('LabelCheck', 200, 162);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#56645d';
  ctx.font = '500 24px Inter Variable, system-ui, sans-serif';
  ctx.fillText(data.product.barcode, W - 112, 158);

  // Brand & title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#094a37';
  ctx.font = '600 24px Inter Variable, system-ui, sans-serif';
  const subLabel = [data.product.brand ?? 'Packaged Food', data.product.category]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();
  ctx.fillText(subLabel.slice(0, 56), 112, 260);

  ctx.fillStyle = '#0e1512';
  ctx.font = '700 54px Inter Variable, system-ui, sans-serif';
  const titleLines = wrapText(
    ctx,
    data.product.name ?? `Product ${data.product.barcode}`,
    W - 224,
    2,
  );
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 112, 330 + idx * 66);
  });

  // Hero score band
  const heroY = titleLines.length > 1 ? 440 : 388;
  drawRoundRect(ctx, 112, heroY, W - 224, 210, 32);
  ctx.fillStyle = '#f1f2ed';
  ctx.fill();

  ctx.fillStyle = '#0e1512';
  ctx.font = '700 84px Inter Variable, system-ui, sans-serif';
  ctx.fillText(`${data.score.stars.adjusted} / 5`, 156, heroY + 114);
  ctx.fillStyle = '#c4860e';
  ctx.font = '600 32px Inter Variable, system-ui, sans-serif';
  const filledStars = Math.round(data.score.stars.adjusted);
  ctx.fillText(
    '★'.repeat(filledStars) + '☆'.repeat(Math.max(0, 5 - filledStars)),
    156,
    heroY + 166,
  );

  // Nutri-Score badge on right
  const grade = data.score.nutriScore.grade;
  const gColor = GRADE_COLORS[grade];
  drawRoundRect(ctx, W - 296, heroY + 34, 140, 140, 28);
  ctx.fillStyle = gColor.bg;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gColor.ink;
  ctx.font = '800 84px Inter Variable, system-ui, sans-serif';
  ctx.fillText(grade, W - 226, heroY + 106);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#3f4d46';
  ctx.font = '600 24px Inter Variable, system-ui, sans-serif';
  ctx.fillText(`Nutri-Score ${grade} · NOVA ${data.score.nova.group}`, W - 560, heroY + 166);

  // Traffic light 2×2 grid
  const gridY = heroY + 252;
  const cellW = (W - 224 - 28) / 2;
  const cellH = 152;
  const tlRows: Array<{ label: string; value: number; level: TrafficLightLevel; extra?: string }> =
    [
      {
        label: 'Total fat',
        value: data.score.trafficLights.fat.value,
        level: data.score.trafficLights.fat.level,
      },
      {
        label: 'Saturated fat',
        value: data.score.trafficLights.saturatedFat.value,
        level: data.score.trafficLights.saturatedFat.level,
      },
      {
        label: 'Sugars',
        value: data.score.trafficLights.sugars.value,
        level: data.score.trafficLights.sugars.level,
        extra:
          data.score.trafficLights.sugars.value >= 2
            ? `≈ ${(data.score.trafficLights.sugars.value / 4).toFixed(1)} tsp`
            : undefined,
      },
      {
        label: 'Salt',
        value: data.score.trafficLights.salt.value,
        level: data.score.trafficLights.salt.level,
      },
    ];

  tlRows.forEach((row, i) => {
    const col = i % 2;
    const rowIdx = Math.floor(i / 2);
    const x = 112 + col * (cellW + 28);
    const y = gridY + rowIdx * (cellH + 24);
    const palette = LEVEL_COLORS[row.level];

    drawRoundRect(ctx, x, y, cellW, cellH, 26);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = '600 24px Inter Variable, system-ui, sans-serif';
    ctx.fillText(row.label, x + 28, y + 48);

    ctx.font = '700 44px Inter Variable, system-ui, sans-serif';
    ctx.fillText(`${row.value.toFixed(1)} g`, x + 28, y + 106);

    ctx.textAlign = 'right';
    ctx.font = '700 22px Inter Variable, system-ui, sans-serif';
    ctx.fillText(palette.label, x + cellW - 28, y + 48);
    if (row.extra) {
      ctx.font = '600 22px Inter Variable, system-ui, sans-serif';
      ctx.fillText(row.extra, x + cellW - 28, y + 106);
    }
    ctx.textAlign = 'left';
  });

  // Top watch-outs / positives
  const noteY = gridY + cellH * 2 + 68;
  const highlights = (data.score.cons.length > 0 ? data.score.cons : data.score.pros).slice(0, 2);
  if (highlights.length > 0) {
    ctx.fillStyle = data.score.cons.length > 0 ? '#644006' : '#0d4b33';
    ctx.font = '700 24px Inter Variable, system-ui, sans-serif';
    ctx.fillText(data.score.cons.length > 0 ? 'KEY WATCH-OUTS' : 'KEY POSITIVES', 112, noteY);

    ctx.fillStyle = '#0e1512';
    ctx.font = '500 26px Inter Variable, system-ui, sans-serif';
    highlights.forEach((h, idx) => {
      ctx.fillText(`• ${h.slice(0, 56)}`, 112, noteY + 46 + idx * 40);
    });
  }

  // Footer
  ctx.strokeStyle = 'rgba(14, 21, 18, 0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(112, H - 180);
  ctx.lineTo(W - 112, H - 180);
  ctx.stroke();

  ctx.fillStyle = '#56645d';
  ctx.font = '500 22px Inter Variable, system-ui, sans-serif';
  ctx.fillText(
    `Deterministic score (${data.score.methodVersion}) · Informational only`,
    112,
    H - 128,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0b6b4f';
  ctx.font = '700 24px Inter Variable, system-ui, sans-serif';
  ctx.fillText('LabelCheck', W - 112, H - 128);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render PNG verdict card'));
    }, 'image/png');
  });
}

export async function shareVerdictCard(data: ProductApiResponse): Promise<'shared' | 'downloaded'> {
  const blob = await generateVerdictCardBlob(data);
  const fileName = `labelcheck-${data.product.barcode}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFiles) {
    try {
      await navigator.share({
        title: `${data.product.name ?? data.product.barcode} — LabelCheck`,
        text: `${data.product.name ?? data.product.barcode}: ${data.score.stars.adjusted}/5★ · Nutri-Score ${data.score.nutriScore.grade}`,
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall through to PNG download if user cancels share sheet or browser blocks it.
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
