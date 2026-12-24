const UNTRACKED = '#9D00FF'
const TRACKED   = '#6479fd'

// Legibilidade em 26 px: o nariz precisa vencer a cauda. A fuselagem em gota
// (cabine larga na frente, cauda fina atrás) lê-se invertida em tamanho pequeno
// — o olho interpreta a ponta afilada como seta. Por isso o chevron branco de
// nariz é grande e sólido, o rotor é curto/translúcido para não virar um
// "floco de neve", e a cauda tem opacidade baixa.
function helicopterSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="26" height="26">
    <path d="M24,11 C29,11 32,15.5 32,21 C32,27.5 28.5,32.5 25.5,35 L24.5,44 L23.5,44 L22.5,35 C19.5,32.5 16,27.5 16,21 C16,15.5 19,11 24,11 Z"
          fill="${color}"/>
    <path d="M23,42 L19.5,45.5 L28.5,45.5 L25,42 Z" fill="${color}" opacity="0.35"/>
    <ellipse cx="24" cy="19" rx="4.5" ry="5.5"
             fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.5)" stroke-width="0.8"/>
    <rect x="9"  y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.3"/>
    <rect x="32" y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.3"/>
    <rect x="9"  y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.3"/>
    <rect x="32" y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.3"/>
    <g>
      <animateTransform attributeName="transform" type="rotate"
        from="0 24 21" to="360 24 21" dur="0.5s" repeatCount="indefinite"/>
      <rect x="8"    y="19.75" width="32" height="2.5" rx="1.25" fill="${color}" opacity="0.5"/>
      <rect x="22.75" y="5"    width="2.5"  height="32" rx="1.25" fill="${color}" opacity="0.5"/>
      <g transform="rotate(45 24 21)">
        <rect x="8"    y="19.75" width="32" height="2.5" rx="1.25" fill="${color}" opacity="0.3"/>
        <rect x="22.75" y="5"    width="2.5"  height="32" rx="1.25" fill="${color}" opacity="0.3"/>
      </g>
    </g>
    <circle cx="24" cy="21" r="3" fill="rgba(255,255,255,0.95)" stroke="${color}" stroke-width="1.5"/>
    <polygon points="24,1 17.5,12 24,8.5 30.5,12"
             fill="#ffffff" stroke="${color}" stroke-width="1.2" stroke-linejoin="round"/>
    <g>
      <animateTransform attributeName="transform" type="rotate"
        from="0 24 44" to="360 24 44" dur="0.18s" repeatCount="indefinite"/>
      <rect x="20" y="43" width="8" height="2" rx="1" fill="${color}" opacity="0.5"/>
    </g>
  </svg>`
}

export function makeHelicopterHtml(tracked: boolean, track: number = 0): string {
  const color = tracked ? TRACKED : UNTRACKED

  const spinRing = tracked
    ? `<div style="position:absolute;inset:-6px;border:2px dashed ${TRACKED};border-radius:50%;animation:spin-ring 6s linear infinite;opacity:0.8;"></div>`
    : ''

  return `
    <style>@keyframes spin-ring { to { transform: rotate(360deg); } }</style>
    <div class="ac-body" style="
      position:relative; width:26px; height:26px;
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
