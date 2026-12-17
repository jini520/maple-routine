/**
 * 강화 전 · 강화 후 레벨 격자의 계산. 심볼 강화와 헥사 스킬이 쓰고, 앱 시트와 웹 창의 격자가 같은 칸 · 같은 띠를 세운다.
 * 탭이 고른 쪽(강화 전 · 강화 후)에 칸을 누른 값을 넣는다.
 */

export interface LevelRange {
  from: number
  to: number
}

/** 지금 고르는 쪽. 격자 위 탭 둘이다. */
export type RangeEnd = 'from' | 'to'

/**
 * 그 칸을 지금 고를 수 있나. 강화 전은 만렙을 못 고르고(올릴 단계가 없다), 강화 후는 강화 전보다 높아야 한다.
 * 못 고르는 칸은 흐리게 막는다. 강화 후를 고르는 중에 시작이 바뀌면 어느 쪽이 바뀌는지 헷갈리기 때문이다.
 */
export function canPick(range: LevelRange, editing: RangeEnd, level: number, max: number): boolean {
  return editing === 'from' ? level < max : level > range.from
}

/**
 * 칸을 누른 뒤의 범위와 다음에 고를 쪽. 강화 전을 고르면 강화 후 탭으로 넘어간다. 강화 후가 새 강화 전 이하가 되면
 * 그 한 칸 위로 민다.
 */
export function pickLevel(range: LevelRange, editing: RangeEnd, level: number): { range: LevelRange; editing: RangeEnd } {
  if (editing === 'from') return { range: { from: level, to: Math.max(range.to, level + 1) }, editing: 'to' }
  return { range: { from: range.from, to: level }, editing: 'to' }
}

/** 한 줄의 칸 수. 칸이 스물을 넘으면(헥사 0 ~ 30) 여덟, 아니면(심볼) 열이다. 칸 폭이 숫자 두 자리를 담게 한다. */
export function gridColumns(min: number, max: number): number {
  return max - min + 1 > 20 ? 8 : 10
}

/** 격자 칸 하나가 서는 모양 */
export interface LevelCell {
  readonly level: number
  /** 고른 범위 안이다. 글자가 주색으로 굵다 */
  readonly inside: boolean
  /** 범위의 끝(강화 전 · 강화 후)이다. 주색 원 위의 글자다 */
  readonly end: boolean
  /** 지금 누를 수 있다. 못 누르는 칸은 흐리다 */
  readonly pickable: boolean
  /**
   * 범위를 잇는 띠. 범위 밖이거나 범위가 한 칸이면 `null` 이다. 끝 칸은 칸 가운데에서 시작하거나 끝난다(`half…`).
   * 띠는 줄 끝 · 범위 끝에서만 둥글다(`round…`). 칸 사이를 틈 없이 이어야 한 범위로 읽힌다.
   */
  readonly band: { readonly halfStart: boolean; readonly halfEnd: boolean; readonly roundStart: boolean; readonly roundEnd: boolean } | null
}

/**
 * 격자의 칸 전부와 한 줄의 칸 수. 대상을 안 골랐으면(`disabled`) 범위가 없는 것처럼 모든 칸이 꺼져 있다.
 *
 * @example const { columns, cells } = levelCellsOf({ min: 0, max: 30, range, editing, disabled: core === null })
 */
export function levelCellsOf(input: {
  readonly min: number
  readonly max: number
  readonly range: LevelRange
  readonly editing: RangeEnd
  readonly disabled: boolean
}): { readonly columns: number; readonly cells: readonly LevelCell[] } {
  const { min, max, range, editing, disabled } = input
  const columns = gridColumns(min, max)
  const cells = Array.from({ length: max - min + 1 }, (_, index): LevelCell => {
    const level = min + index
    const column = index % columns
    const inside = !disabled && level >= range.from && level <= range.to
    return {
      level,
      inside,
      end: !disabled && (level === range.from || level === range.to),
      pickable: !disabled && canPick(range, editing, level, max),
      band:
        !inside || range.from === range.to
          ? null
          : {
              halfStart: level === range.from,
              halfEnd: level === range.to,
              roundStart: level === range.from || column === 0,
              roundEnd: level === range.to || column === columns - 1 || level === max,
            },
    }
  })
  return { columns, cells }
}
