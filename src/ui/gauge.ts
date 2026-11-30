const CX = 200;
const CY = 190;
const RADIUS = 145;
const START_ANGLE = -120;
const END_ANGLE = 120;

export const GAUGE_MAX_RPM = 8000;
export const GAUGE_REDLINE_RPM = 6800;

interface Point {
  x: number;
  y: number;
}

function polar(angleDegrees: number, radius: number): Point {
  const angle = (angleDegrees * Math.PI) / 180;
  return {
    x: CX + radius * Math.sin(angle),
    y: CY - radius * Math.cos(angle),
  };
}

function arcPath(radius: number, startAngle: number, endAngle: number): string {
  const start = polar(startAngle, radius);
  const end = polar(endAngle, radius);
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;

  return [
    `M ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
  ].join(' ');
}

function angleForRpm(rpm: number): number {
  const ratio = Math.min(1, Math.max(0, rpm / GAUGE_MAX_RPM));
  return START_ANGLE + ratio * (END_ANGLE - START_ANGLE);
}

export function buildGauge(svg: SVGSVGElement): void {
  const ticks: string[] = [];

  for (let index = 0; index <= 16; index += 1) {
    const rpm = index * 500;
    const angle = angleForRpm(rpm);
    const major = index % 2 === 0;
    const innerRadius = major ? 124 : 132;
    const outerRadius = RADIUS;
    const inner = polar(angle, innerRadius);
    const outer = polar(angle, outerRadius);
    const isRedline = rpm >= GAUGE_REDLINE_RPM;
    const stroke = major ? (isRedline ? '#ff6b6b' : '#9aa7b8') : '#3b4655';

    ticks.push(
      `<line x1="${inner.x.toFixed(2)}" y1="${inner.y.toFixed(2)}" x2="${outer.x.toFixed(2)}" y2="${outer.y.toFixed(2)}" stroke="${stroke}" stroke-width="${major ? 2.2 : 1.2}" stroke-linecap="round" />`,
    );

    if (major) {
      const label = polar(angle, 104);
      const fill = isRedline ? '#ff7a70' : '#8b97a8';
      ticks.push(
        `<text x="${label.x.toFixed(2)}" y="${label.y.toFixed(2)}" fill="${fill}" font-size="13" font-family="ui-monospace, 'Cascadia Mono', monospace" text-anchor="middle" dominant-baseline="middle">${rpm / 1000}</text>`,
      );
    }
  }

  const redlineStart = angleForRpm(GAUGE_REDLINE_RPM);

  svg.innerHTML = `
    <defs>
      <linearGradient id="needleGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffd166" />
        <stop offset="55%" stop-color="#ff8a3d" />
        <stop offset="100%" stop-color="#ff4d2e" />
      </linearGradient>
      <radialGradient id="hubGrad">
        <stop offset="0%" stop-color="#2a3442" />
        <stop offset="100%" stop-color="#0b0e13" />
      </radialGradient>
      <filter id="needleGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    <path d="${arcPath(RADIUS, START_ANGLE, END_ANGLE)}" fill="none" stroke="#161d27" stroke-width="11" stroke-linecap="round" />
    <path d="${arcPath(RADIUS, redlineStart, END_ANGLE)}" fill="none" stroke="#ff3b30" stroke-width="6" stroke-linecap="round" opacity="0.8" />

    ${ticks.join('')}

    <g id="needle" transform="rotate(${START_ANGLE} ${CX} ${CY})">
      <line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - RADIUS + 18}" stroke="url(#needleGrad)" stroke-width="5" stroke-linecap="round" filter="url(#needleGlow)" />
      <line x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY + 22}" stroke="#ff6b2c" stroke-width="9" stroke-linecap="round" opacity="0.45" />
    </g>

    <circle cx="${CX}" cy="${CY}" r="14" fill="url(#hubGrad)" stroke="#2a3442" stroke-width="2" />
    <circle cx="${CX}" cy="${CY}" r="5" fill="#ff6b2c" />

    <text id="gauge-unit" x="${CX}" y="307" fill="#8a96a8" font-size="10" font-family="ui-monospace, 'Cascadia Mono', monospace" text-anchor="middle" letter-spacing="2">×1000 RPM</text>
  `;

  updateGauge(svg, 0);
}

export function updateGauge(svg: SVGSVGElement, rpm: number): void {
  const needle = svg.querySelector<SVGGElement>('#needle');

  if (!needle) {
    return;
  }

  const angle = angleForRpm(rpm);
  needle.setAttribute('transform', `rotate(${angle.toFixed(2)} ${CX} ${CY})`);
}
