import type { CountdownTile } from '../../lib/countdown'

/** 놓이는 곳마다의 타일 모양. 인사 줄은 배경 위의 `panel` 타일이고, 카드는 앱 폰의 낮은 타일이 묶음 폭을 나눠 갖는다 */
const SHAPES = {
  greeting: {
    group: '',
    column: 'gap-[3px]',
    box: 'h-[43px] w-[52px] rounded-xl bg-panel text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.05)]',
    unit: 'text-xs text-text-subtle',
  },
  card: {
    group: 'min-w-0 flex-1',
    column: 'min-w-0 flex-1 gap-0.5',
    box: 'h-8 w-full rounded-[10px] bg-field text-base',
    unit: 'text-11 text-text-muted',
  },
} as const

/**
 * 초기화까지 남은 시간의 숫자 타일 묶음. 위에 묶음 이름, 아래에 단위마다 숫자 타일과 단위 글자다.
 *
 * @example <CountdownTiles shape="card" label="일일 초기화까지" tiles={dailyCountdownTiles(resetAtMs - nowMs)} />
 */
export function CountdownTiles({
  shape,
  label,
  tiles,
}: {
  readonly shape: keyof typeof SHAPES
  readonly label: string
  readonly tiles: readonly CountdownTile[]
}) {
  const { group, column, box, unit } = SHAPES[shape]
  return (
    <div role="timer" aria-label={`${label} ${tiles.map((tile) => `${tile.value}${tile.unit}`).join(' ')}`} className={`flex flex-col gap-1.5 ${group}`}>
      <span aria-hidden="true" className="text-xs font-bold text-text-muted">
        {label}
      </span>
      <span aria-hidden="true" className="flex gap-[3px]">
        {tiles.map((tile) => (
          <span key={tile.unit} className={`flex flex-col items-center ${column}`}>
            <span className={`flex items-center justify-center font-bold text-text tabular-nums ${box}`}>{tile.value}</span>
            <span className={unit}>{tile.unit}</span>
          </span>
        ))}
      </span>
    </div>
  )
}
