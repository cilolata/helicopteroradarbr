const UNTRACKED = '#1e40af'  // blue-800 — contraste no mapa claro
const TRACKED   = '#b91c1c'  // red-700  — vermelho quando selecionado

function helicopterSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24">
    <path d="M24,11 C29,11 32,15.5 32,21 C32,27.5 28.5,32.5 25.5,35 L24.5,44 L23.5,44 L22.5,35 C19.5,32.5 16,27.5 16,21 C16,15.5 19,11 24,11 Z"
          fill="${color}"/>
    <path d="M23,42 L18,46.5 L30,46.5 L25,42 Z" fill="${color}" opacity="0.6"/>
    <ellipse cx="24" cy="19" rx="4.5" ry="5.5"
             fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.5)" stroke-width="0.8"/>
    <rect x="9"  y="21" width="2" height="14" rx="1" fill="${color}" opacity="0.45"/>
    <rect x="37" y="21" width="2" height="14" rx="1" fill="${color}" opacity="0.45"/>
    <rect x="9"  y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="32" y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="9"  y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="32" y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <g>
      <animateTransform attributeName="transform" type="rotate"
        from="0 24 21" to="360 24 21" dur="0.5s" repeatCount="indefinite"/>
      <rect x="2"    y="19.5" width="44" height="3" rx="1.5" fill="${color}" opacity="0.9"/>
      <rect x="22.5" y="1"    width="3"  height="40" rx="1.5" fill="${color}" opacity="0.9"/>
      <g transform="rotate(45 24 21)">
        <rect x="2"    y="19.5" width="44" height="3" rx="1.5" fill="${color}" opacity="0.55"/>
        <rect x="22.5" y="1"    width="3"  height="40" rx="1.5" fill="${color}" opacity="0.55"/>
      </g>
    </g>
    <circle cx="24" cy="21" r="3" fill="rgba(255,255,255,0.95)" stroke="${color}" stroke-width="1.5"/>
    <g>
      <animateTransform attributeName="transform" type="rotate"
        from="0 24 44" to="360 24 44" dur="0.18s" repeatCount="indefinite"/>
      <rect x="20" y="43" width="8" height="2" rx="1" fill="${color}" opacity="0.7"/>
    </g>
  </svg>`
}

// Noise rings centered at icon center (12,12) inside a 24×24 wrapper.
// left: 12-50 = -38px, top: 12-50 = -38px
function noiseRingsHtml(): string {
  return [0, 0.8, 1.6]
    .map(delay =>
      `<div style="position:absolute;left:-38px;top:-38px;
                   width:100px;height:100px;border-radius:50%;
                   border:2.5px solid #ea580c;pointer-events:none;
                   animation:noise-wave 2.4s ease-out infinite;
                   animation-delay:${delay}s;"></div>`
    )
    .join('')
}

export function makeHelicopterHtml(tracked: boolean, track: number = 0, showNoise = false): string {
  const color = tracked ? TRACKED : UNTRACKED

  const spinRing = tracked
    ? `<div style="position:absolute;inset:-6px;border:2px dashed ${TRACKED};border-radius:50%;animation:spin-ring 6s linear infinite;opacity:0.8;"></div>`
    : ''

  return `
    <style>@keyframes spin-ring { to { transform: rotate(360deg); } }</style>
    ${showNoise ? noiseRingsHtml() : ''}
    <div class="ac-body" style="
      position:relative; width:24px; height:24px;
      display:flex; align-items:center; justify-content:center;
      transform:rotate(${track}deg); transform-origin:center;
    ">
      ${spinRing}
      <div style="
        position:absolute; inset:6px;
        background:${color}; border-radius:50%;
        opacity:0.22; filter:blur(6px);
      "></div>
      <div>${helicopterSvg(color)}</div>
    </div>`
}
