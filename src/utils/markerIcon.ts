const BLUE = '#2979ff'
const RED  = '#facc15'

function helicopterSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24" height="24">
    <!-- Fuselage: top-down view, nose pointing UP -->
    <path d="M24,11 C29,11 32,15.5 32,21 C32,27.5 28.5,32.5 25.5,35 L24.5,44 L23.5,44 L22.5,35 C19.5,32.5 16,27.5 16,21 C16,15.5 19,11 24,11 Z"
          fill="${color}"/>
    <!-- Tail horizontal fin -->
    <path d="M23,42 L18,46.5 L30,46.5 L25,42 Z" fill="${color}" opacity="0.6"/>
    <!-- Cockpit glazing -->
    <ellipse cx="24" cy="19" rx="4.5" ry="5.5"
             fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>
    <!-- Landing skids (top-down: two parallel lines beside fuselage) -->
    <rect x="9"  y="21" width="2" height="14" rx="1" fill="${color}" opacity="0.45"/>
    <rect x="37" y="21" width="2" height="14" rx="1" fill="${color}" opacity="0.45"/>
    <rect x="9"  y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="32" y="22" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="9"  y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <rect x="32" y="31" width="7" height="1.5" rx="0.75" fill="${color}" opacity="0.35"/>
    <!-- Main rotor — 4 blades, spinning -->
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
    <!-- Rotor hub -->
    <circle cx="24" cy="21" r="3" fill="rgba(255,255,255,0.92)" stroke="${color}" stroke-width="1.5"/>
    <!-- Tail rotor -->
    <g>
      <animateTransform attributeName="transform" type="rotate"
        from="0 24 44" to="360 24 44" dur="0.18s" repeatCount="indefinite"/>
      <rect x="20" y="43" width="8" height="2" rx="1" fill="${color}" opacity="0.7"/>
    </g>
  </svg>`
}

export function makeHelicopterHtml(tracked: boolean, track: number = 0): string {
  const color = tracked ? BLUE : RED
  const size  = 24

  const ring = tracked
    ? `<div style="position:absolute;inset:-6px;border:2px dashed ${BLUE};border-radius:50%;animation:spin-ring 6s linear infinite;opacity:0.8;"></div>`
    : ''

  return `
    <style>@keyframes spin-ring { to { transform: rotate(360deg); } }</style>
    <div class="ac-body" style="
      position:relative; width:${size}px; height:${size}px;
      display:flex; align-items:center; justify-content:center;
      transform:rotate(${track}deg); transform-origin:center;
    ">
      ${ring}
      <div style="
        position:absolute; inset:8px;
        background:${color}; border-radius:50%;
        opacity:0.18; filter:blur(8px);
      "></div>
      <div>${helicopterSvg(color)}</div>
    </div>`
}

export function makeHelicopterElement(tracked: boolean, track: number = 0): HTMLElement {
  const wrapper = document.createElement('div')
  wrapper.style.cssText = 'width:42px;height:42px;'
  wrapper.innerHTML = makeHelicopterHtml(tracked, track)
  return wrapper
}
