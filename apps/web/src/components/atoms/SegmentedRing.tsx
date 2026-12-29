/** 상자 한 변 · 선 두께 · 칸 사이(둘레 위의 길이). 앱 `PORTRAIT_COMPACT` 를 웹 초상 44 에 맞춘 값이다 */
const SIZE = 44
const STROKE = 2.5
const GAP = 2.6

/**
 * 처치 한도만큼 쪼갠 칸 링. 앱의 `SegmentedRing` 과 같이 12시에서 반시계로 찬다. 찬 칸은 `accent`, 남은 칸은 `line` 이다.
 *
 * @param label 주기 이름(`주간` · `월간`). 탭을 따라간다. 고정하면 한쪽 탭에서 거짓이 된다
 * @example <SegmentedRing cleared={7} total={12} label="주간" />
 */
export function SegmentedRing({
  cleared,
  total,
  label,
  ariaLabel,
}: {
  readonly cleared: number
  readonly total: number
  readonly label: string
  /** 처치가 아닌 수를 채우는 링의 읽기 글. 없으면 `{label} 보스 처치 n / m` */
  readonly ariaLabel?: string
}) {
  const radius = (SIZE - STROKE) / 2
  const circumference = 2 * Math.PI * radius
  const segment = circumference / Math.max(total, 1)
  // 칸 길이에서 간격과 둥근 끝 둘의 몫을 뺀다. 빼지 않으면 끝이 이웃 칸에 닿아 한 원처럼 보인다.
  const dash = Math.max(segment - GAP - STROKE, 0.5)
  const single = total === 1
  return (
    <svg
      role="img"
      aria-label={ariaLabel ?? `${label} 보스 처치 ${cleared} / ${total}`}
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      // 원의 경로는 3시에서 시계로 돈다. 좌우를 뒤집어 반시계로 돌게 하고, 시작점을 12시로 옮긴다.
      className="absolute inset-0 rotate-90 -scale-x-100"
    >
      {Array.from({ length: total }, (_, index) => (
        <circle
          key={index}
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={radius}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={single ? undefined : `${dash} ${circumference - dash}`}
          strokeDashoffset={single ? undefined : -(index * segment + STROKE / 2)}
          className={index < cleared ? 'stroke-accent' : 'stroke-line'}
        />
      ))}
    </svg>
  )
}
