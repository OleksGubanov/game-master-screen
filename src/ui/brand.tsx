// Cartographic ornaments use the same polar construction at icon and atlas scale.
export function Rose() {
  return (
    <svg className="rose" viewBox="-120 -120 240 240" fill="none" stroke="currentColor" aria-hidden>
      <circle r="86" opacity=".48" strokeDasharray="1 3" />
      <circle r="73" opacity=".6" />
      <circle r="69" opacity=".24" />
      {Array.from({ length: 48 }, (_, i) => (
        <path
          key={i}
          d={i % 6 ? 'M0 -80v4' : 'M0 -84v12'}
          transform={'rotate(' + i * 7.5 + ')'}
          opacity={i % 6 ? 0.5 : 1}
        />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={'rotate(' + i * 45 + ') scale(' + (i % 2 ? 0.57 : 1) + ')'}>
          <path d="M-12 -12L0 -103 12 -12 0 0Z" fill="#152026" />
          <path d="M0 -103L12 -12 0 0Z" fill="currentColor" />
        </g>
      ))}
      <circle r="12" fill="#101a20" />
      <circle r="5" fill="currentColor" />
    </svg>
  )
}
export function Brand() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden
    >
      <circle cx="20" cy="20" r="14" />
      <path d="M4 20H0M36 20H40M20 0V4M20 36V40M8 32L16 16 32 8 24 24Z" fill="#152026" />
      <path d="M8 32 16 16 24 24Z" fill="currentColor" />
      <circle cx="20" cy="20" r="2" fill="#152026" />
    </svg>
  )
}
// Contours of a small procedural height field, sampled once on a regular grid.
function contours() {
  const lines: string[] = [],
    step = 6
  function h(x: number, y: number) {
    const f = Math.sin(x * 0.014 + y * 0.008) + 0.7 * Math.cos(y * 0.021 - x * 0.006)
    return (
      f +
      1.4 * Math.cos(y * 0.009 + 0.4 * Math.sin(x * 0.013)) +
      0.45 * Math.sin(x * 0.035 + y * 0.019 + f) +
      0.16 * Math.sin(x * 0.057 - y * 0.051) +
      0.085 * Math.sin(x * 0.12 + y * 0.076) +
      0.05 * Math.cos(x * 0.15 - y * 0.116)
    )
  }
  const data = Array.from({ length: 172 }, (_, y) =>
    Array.from({ length: 172 }, (_, x) => h(x * step, y * step)),
  )
  for (let k = -24; k < 25; k++) {
    const level = k * 0.15
    let d = ''
    for (let j = 0; j < 171; j++)
      for (let i = 0; i < 171; i++) {
        const v = [data[j][i], data[j][i + 1], data[j + 1][i + 1], data[j + 1][i]]
        if (Math.min(...v) > level || Math.max(...v) < level) continue
        const x = [0, 1, 1, 0],
          y = [0, 0, 1, 1]
        let start = true
        for (let a = 0; a < 4; a++) {
          const b = (a + 1) % 4
          if (v[a] > level === v[b] > level) continue
          const t = (level - v[a]) / (v[b] - v[a])
          d +=
            (start ? 'M' : 'L') +
            ((i + x[a] + t * (x[b] - x[a])) * step).toFixed(1) +
            ' ' +
            ((j + y[a] + t * (y[b] - y[a])) * step).toFixed(1)
          start = !start
        }
      }
    lines.push(d)
  }
  return lines
}
let paths: string[] | undefined
export function Atlas() {
  paths ??= contours()
  return (
    <div className="atlas" aria-hidden>
      <svg viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid slice" fill="none">
        <defs>
          <radialGradient id="sea">
            <stop stopColor="#1f4848" />
            <stop offset="1" stopColor="#122028" />
          </radialGradient>
        </defs>
        <rect width="1024" height="1024" fill="url(#sea)" />
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            stroke="#8ec4ac"
            opacity={i % 5 ? 0.27 : 0.52}
            strokeWidth={i % 5 ? 0.9 : 1.4}
          />
        ))}
        <g opacity=".32" stroke="#d0d2b2">
          {[240, 264, 380].map((r) => (
            <circle key={r} cx={512} cy={512} r={r} strokeDasharray={r === 264 ? '2 7' : ''} />
          ))}
          <path d="M0 512H1024M512 0V1024M0 0L1024 1024M0 1024L1024 0" strokeDasharray="6 10" />
        </g>
        <path
          stroke="#efcc8d"
          strokeWidth="2.5"
          strokeDasharray="7 7"
          d="M144 952Q413 798 276 701T342 491Q466 440 551 240T918 105"
        />
        {[
          [144, 952],
          [276, 701],
          [342, 491],
          [551, 240],
          [918, 105],
        ].map(([x, y]) => (
          <g key={x}>
            <circle cx={x} cy={y} r="13" fill="#1b3639" stroke="#efcc8d" strokeWidth="2" />
            <circle cx={x} cy={y} r="6" fill="#efcc8d" />
          </g>
        ))}
      </svg>
      <Rose />
    </div>
  )
}
