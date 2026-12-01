/** 링 크기마다의 치수. 한도 줄이 하나인 칸은 60, 둘 이상이면 46 이다 */
const RINGS = {
  60: { radius: 25, stroke: 5, count: 'text-sm', limit: 'text-11' },
  46: { radius: 19, stroke: 4, count: 'text-xs', limit: 'text-10 leading-[11px]' },
} as const

/**
 * 결정석 판매 링. 판 몫만큼 12시에서 반시계로 `accent` 호를 긋고, 가운데에 판 수와 한도를 적는다.
 *
 * @example <CrystalRing size={60} cleared={9} limit={90} />
 */
export function CrystalRing({ size, cleared, limit }: { readonly size: keyof typeof RINGS; readonly cleared: number; readonly limit: number }) {
  const ring = RINGS[size]
  const center = size / 2
  const circumference = 2 * Math.PI * ring.radius
  const share = limit > 0 ? Math.min(1, cleared / limit) : 0
  return (
    <span
      role="img"
      aria-label={`${limit}개 가운데 ${cleared}개 판매`}
      className="relative flex shrink-0 items-center justify-center rounded-full bg-panel"
      style={{ width: size, height: size }}
    >
      <svg aria-hidden="true" width={size} height={size} className="absolute inset-0 -scale-x-100">
        <circle cx={center} cy={center} r={ring.radius} fill="none" strokeWidth={ring.stroke} className="stroke-control-track" />
        {share === 0 ? null : (
          <circle
            cx={center}
            cy={center}
            r={ring.radius}
            fill="none"
            strokeWidth={ring.stroke}
            strokeLinecap={share === 1 ? 'butt' : 'round'}
            strokeDasharray={`${share * circumference} ${circumference}`}
            transform={`rotate(-90 ${center} ${center})`}
            className="stroke-accent"
          />
        )}
      </svg>
      <span aria-hidden="true" className="relative flex flex-col items-center tabular-nums">
        <span className={`font-bold text-text ${ring.count}`}>{cleared}</span>
        <span className={`text-text-muted ${ring.limit}`}>/{limit}</span>
      </span>
    </span>
  )
}
