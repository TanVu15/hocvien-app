/** Đường xu hướng nhỏ, không trục */
export default function Sparkline({ values, width, height }: { values: number[]; width: number; height: number }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pad = 5
  const pts = values.map((v, i) => [pad + (i * (width - pad * 2)) / (values.length - 1), pad + ((max - v) / span) * (height - pad * 2)])
  const last = pts[pts.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} stroke="var(--color-lime)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={4} fill="var(--color-lime)" />
    </svg>
  )
}
