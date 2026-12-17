'use client'

import { levelCellsOf, pickLevel, type LevelRange, type RangeEnd } from '@maple-routine/core/lib/cashbook/level-range'

/** 칸 높이(36)보다 6 작은 원 지름. 줄 사이가 붙어 보이지 않는다 */
const DOT_CLASS = 'size-[30px]'

/**
 * 강화 전 · 강화 후 레벨을 고르는 격자. 앱의 `LevelRangeGrid` 이고, 심볼 강화와 헥사 스킬이 같이 쓴다. 칸의 띠 · 끝 원 · 누를 수 있는지는
 * core `levelCellsOf` 가 낸다.
 *
 * 위의 탭 둘이 지금 고르는 쪽을 보이고, 칸을 누르면 그 쪽 값이 바뀐다. 강화 전을 고르면 탭이 강화 후로 넘어간다. 한 번에 한 값만 바뀌어야
 * 어느 쪽이 바뀌는지 헷갈리지 않는다. 고른 탭 뒤에는 주색 그림자가 숨쉰다. 지금 어느 쪽을 고르는지 눈에 띄게 하는 몫이다.
 *
 * @example <LevelRangeGrid min={1} max={found?.group.maxLevel ?? 20} range={form.range} editing={form.editingEnd} disabled={found === null} onChange={form.changeRange} />
 */
export function LevelRangeGrid({
  min,
  max,
  range,
  editing,
  disabled = false,
  onChange,
}: {
  /** 가장 낮은 레벨. 헥사 0 · 심볼 1 */
  readonly min: number
  /** 만렙. 헥사 30 · 아케인 20 · 어센틱 11 */
  readonly max: number
  readonly range: LevelRange
  readonly editing: RangeEnd
  /** 대상을 안 골랐다. 탭과 칸이 흐리게 서고 안 눌린다 */
  readonly disabled?: boolean
  readonly onChange: (next: { readonly range: LevelRange; readonly editing: RangeEnd }) => void
}) {
  const { columns, cells } = levelCellsOf({ min, max, range, editing, disabled })

  function tab(end: RangeEnd, caption: string, level: number) {
    const on = !disabled && editing === end
    return (
      <button
        type="button"
        role="tab"
        aria-selected={on}
        aria-label={`${caption} ${disabled ? '-' : `Lv.${level}`}`}
        disabled={disabled}
        onClick={() => onChange({ range, editing: end })}
        className={`relative flex flex-1 items-baseline justify-center gap-1.5 rounded-[9px] px-2.5 py-1.5 ${
          on ? 'bg-control-thumb shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'enabled:hover:bg-hover'
        }`}
      >
        {on ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[9px] shadow-[0_0_12px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] motion-safe:animate-tab-breath"
          />
        ) : null}
        <span className={`text-11 ${on ? 'font-semibold text-accent-ink' : 'text-text-muted'}`}>{caption}</span>
        <span className="text-sm font-bold text-text tabular-nums">{disabled ? '-' : `Lv.${level}`}</span>
      </button>
    )
  }

  return (
    <div className={`flex flex-col gap-2.5 ${disabled ? 'opacity-40' : ''}`}>
      <div role="tablist" aria-label="레벨" className="flex items-center gap-0.5 rounded-xl bg-control-track p-[3px]">
        {tab('from', '강화 전', range.from)}
        <span aria-hidden="true" className="mx-2 text-sm text-text-subtle">
          →
        </span>
        {tab('to', '강화 후', range.to)}
      </div>

      <div className="flex flex-wrap">
        {cells.map(({ level, inside, end, pickable, band }) => (
          <button
            key={level}
            type="button"
            aria-label={`Lv.${level}`}
            disabled={!pickable}
            onClick={() => onChange(pickLevel(range, editing, level))}
            className="group relative flex h-9 items-center justify-center"
            style={{ width: `${100 / columns}%` }}
          >
            {/* 칸 사이를 틈 없이 잇는 띠. 줄 끝 · 범위 끝에서만 둥글다 */}
            {band === null ? null : (
              <span
                aria-hidden="true"
                className={`absolute inset-y-[3px] bg-accent-soft ${band.roundStart ? 'rounded-l-full' : ''} ${band.roundEnd ? 'rounded-r-full' : ''}`}
                style={{ left: band.halfStart ? '50%' : 0, right: band.halfEnd ? '50%' : 0 }}
              />
            )}
            <span
              className={`relative flex ${DOT_CLASS} items-center justify-center rounded-full text-xs tabular-nums ${
                end
                  ? 'bg-accent font-bold text-on-accent'
                  : inside
                    ? 'font-bold text-accent-ink'
                    : pickable
                      ? 'text-text group-hover:bg-hover'
                      : 'text-text-subtle'
              }`}
            >
              {level}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
