// Decorative paper-cut meadow: flat ribbon stems, dot buds and four-lobed blossoms.
// Generated from a fixed seed so server and browser render the same drawing.
function rng(seed: number) {
  let a = seed;
  return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };
}

export function Meadow({ seed = 7, height = 200, stems = 16 }: { seed?: number; height?: number; stems?: number }) {
  const r = rng(seed);
  const W = 1200, H = 240;
  const items = Array.from({ length: stems }, (_, i) => {
    const x0 = ((i + 0.5) / stems) * W + (r() - 0.5) * 40;
    const lean = (r() - 0.5) * 220;
    const top = 30 + r() * 120;
    const x1 = x0 + lean, cx = x0 + lean * 0.15, cy = H * 0.45;
    const kind = r() < 0.36 ? 'dots' : r() < 0.5 ? 'bloom' : 'blade';
    const at = (t: number) => ({
      x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
      y: (1 - t) * (1 - t) * H + 2 * (1 - t) * t * cy + t * t * top,
    });
    const dots = kind === 'dots' ? Array.from({ length: 5 + Math.floor(r() * 4) }, (_, k) => {
      const p = at(0.5 + (k / 9) * 0.5);
      return { x: p.x + (k % 2 ? 9 : -9), y: p.y };
    }) : [];
    return { d: `M${x0.toFixed(1)} ${H + 10} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${top.toFixed(1)}`, kind, x1, top, dots, w: 11 + r() * 7 };
  });
  return (
    <svg className="meadow" viewBox={`0 0 ${W} ${H}`} height={height} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {items.map((s, i) => <path key={i} d={s.d} className="stem" strokeWidth={s.w} />)}
      {items.map((s, i) => s.kind === 'dots' && s.dots.map((p, k) => <circle key={`${i}-${k}`} cx={p.x} cy={p.y} r="8" className="bud" />))}
      {items.map((s, i) => s.kind === 'bloom' && (
        <g key={`b${i}`} className="bloom" transform={`translate(${s.x1} ${s.top})`}>
          <circle cx="-11" cy="-11" r="13" /><circle cx="11" cy="-11" r="13" /><circle cx="-11" cy="11" r="13" /><circle cx="11" cy="11" r="13" />
          <rect x="-4" y="-4" width="8" height="8" rx="1.5" transform="rotate(45)" className="bloom-eye" />
        </g>
      ))}
    </svg>
  );
}
