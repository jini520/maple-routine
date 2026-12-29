import type { CountdownTile } from '../../lib/countdown'

/**
 * 초기화까지 남은 시간의 숫자 타일 묶음. 위에 묶음 이름, 아래에 단위마다 숫자 타일과 단위 글자다.
 *
 * 인사 줄은 `panel` 타일을 52 폭으로 세운다. `초기화까지` 카드(`inCard`)는 판과 같은 `panel` 위에 놓여서 `field` 타일이고, 타일이 묶음
 * 폭을 나눠 갖는다.
 *
 * @example <CountdownTiles label="일일 초기화까지" tiles={dailyCountdownTiles(resetAtMs - nowMs)} />
 * @example <CountdownTiles label="일일" tiles={dailyCountdownTiles(resetAtMs - nowMs)} inCard />
 */
export function CountdownTiles({ label, tiles, inCard = false }: { readonly label: string; readonly tiles: readonly CountdownTile[]; readonly inCard?: boolean }) {
  return (
    <div
      role="timer"
      aria-label={`${label} ${tiles.map((tile) => `${tile.value}${tile.unit}`).join(' ')}`}
      className={`flex flex-col gap-1.5 ${inCard ? 'min-w-0 flex-1' : ''}`}
    >
      <span aria-hidden="true" className="text-xs font-bold text-text-muted">
        {label}
      </span>
      <span aria-hidden="true" className="flex gap-[3px]">
        {tiles.map((tile) => (
          <span key={tile.unit} className={`flex flex-col items-center gap-[3px] ${inCard ? 'min-w-0 flex-1' : ''}`}>
            <span
              className={`flex h-[43px] items-center justify-center rounded-xl text-2xl font-bold text-text tabular-nums ${
                inCard ? 'w-full bg-field' : 'w-[52px] bg-panel drop-shadow-[0_2px_4px_rgba(0,0,0,0.05)]'
              }`}
            >
              {tile.value}
            </span>
            <span className="text-xs text-text-subtle">{tile.unit}</span>
          </span>
        ))}
      </span>
    </div>
  )
}
