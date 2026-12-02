/**
 * Draws a crisp min/max amplitude envelope waveform for the rendered loop,
 * plus center axis and loop boundary markers.
 */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  channels: readonly Float32Array[] | null,
): void {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(180, Math.round(rect.width || canvas.clientWidth || 420));
  const height = Math.max(40, Math.round(rect.height || canvas.clientHeight || 46));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (
    canvas.width !== Math.round(width * dpr) ||
    canvas.height !== Math.round(height * dpr)
  ) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const midY = height / 2;

  // Center reference line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(width, midY);
  ctx.stroke();

  if (!channels || channels.length === 0 || channels[0].length === 0) {
    ctx.restore();
    return;
  }

  const primary = channels[0];
  const secondary = channels.length > 1 ? channels[1] : primary;
  const total = primary.length;
  const ampScale = (height / 2) * 0.88;

  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  gradient.addColorStop(0, '#ffb347');
  gradient.addColorStop(0.5, '#ff6b2c');
  gradient.addColorStop(1, '#ffb347');

  ctx.fillStyle = gradient;

  for (let x = 0; x < width; x += 1) {
    const start = Math.floor((x / width) * total);
    const end = Math.max(start + 1, Math.floor(((x + 1) / width) * total));
    let min = 1;
    let max = -1;

    for (let i = start; i < end && i < total; i += 1) {
      const sample = (primary[i] + secondary[i]) * 0.5;
      if (sample < min) min = sample;
      if (sample > max) max = sample;
    }

    const top = midY - max * ampScale;
    const bottom = midY - min * ampScale;
    const barHeight = Math.max(1, bottom - top);
    ctx.fillRect(x, top, 1, barHeight);
  }

  // Loop start & end markers
  ctx.strokeStyle = 'rgba(57, 217, 138, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, 4);
  ctx.lineTo(1, height - 4);
  ctx.moveTo(width - 1, 4);
  ctx.lineTo(width - 1, height - 4);
  ctx.stroke();

  ctx.restore();
}
