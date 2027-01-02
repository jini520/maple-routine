/** 링의 지름과 호의 굵기. 앱 위젯의 링과 같다 */
const SIZE = 46
const STROKE = 4
const CENTER = SIZE / 2
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * 결정석 판매 링. 판 몫만큼 12시에서 반시계로 `accent` 호를 긋고, 가운데에 판 수와 한도를 적는다.
 *
 * @example <CrystalRing cleared={9} limit={90} />
 */
export function CrystalRing({ cleared, limit }: { readonly cleared: number; readonly limit: number }) {
  const share = limit > 0 ? Math.min(1, cleared / limit) : 0
  return (
    <span
      role="img"
      aria-label={`${limit}개 가운데 ${cleared}개 판매`}
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: SIZE, height: SIZE }}
    >
      <svg aria-hidden="true" width={SIZE} height={SIZE} className="absolute inset-0 -scale-x-100">
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-control-track" />
        {share === 0 ? null : (
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap={share === 1 ? 'butt' : 'round'}
            strokeDasharray={`${share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            className="stroke-accent"
          />
        )}
      </svg>
      <span aria-hidden="true" className="relative flex flex-col items-center tabular-nums">
        <span className="text-xs leading-[12px] font-bold text-text">{cleared}</span>
        <span className="text-10 leading-[11px] text-text-muted">/{limit}</span>
      </span>
    </span>
  )
}
