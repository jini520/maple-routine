/**
 * 통계 카드의 보기(`순수익` · `수입` · `지출`)와 캐릭터별 카드의 막대 · 단상. 앱 카드와 웹 카드가 같은 차례 · 같은 길이로 그린다.
 */
import type { CharacterTotals, StatsTotals } from './aggregate'

/** 추이 · 캐릭터별 카드의 보기. 처음은 순수익이다 */
export const STATS_VALUE_MODES = ['순수익', '수입', '지출'] as const
export type StatsValueMode = (typeof STATS_VALUE_MODES)[number]

/** 합계에서 그 보기의 값 */
export function statsValueOf(totals: StatsTotals, mode: StatsValueMode): number {
  return mode === '순수익' ? totals.netMeso : mode === '수입' ? totals.incomeMeso : totals.expenseMeso
}

/** 캐릭터 막대 하나. 길이와 자리는 막대 칸 폭에 대한 % 다 */
export interface CharacterBar {
  readonly row: CharacterTotals
  readonly value: number
  /** 0 축에서 오른쪽으로 뻗는가. 음수 순수익만 왼쪽이다 */
  readonly positive: boolean
  readonly left: number
  readonly width: number
  /** 수입 · 지출 보기에서 합계에 대한 몫(반올림한 %). 순수익은 몫을 적지 않아 `null` 이다 */
  readonly percent: number | null
}

/**
 * 그 보기의 막대와 단상. 값이 0 인 캐릭터는 빼고 큰 순서다. 순수익은 양 · 음을 한 축에 놓아 0 축이 음수 몫만큼 오른쪽에 선다.
 * 단상은 전신 그림이 서는 자리라 그림이 없는 메이플 ID 줄은 막대에만 선다.
 */
export function characterBarsOf(
  rows: readonly CharacterTotals[],
  mode: StatsValueMode,
): { bars: CharacterBar[]; total: number; zero: number; podium: CharacterTotals[] } {
  const shown = rows.filter((row) => statsValueOf(row, mode) !== 0).sort((left, right) => statsValueOf(right, mode) - statsValueOf(left, mode))
  const values = shown.map((row) => statsValueOf(row, mode))
  const total = values.reduce((sum, value) => sum + value, 0)
  const maxPositive = Math.max(0, ...values)
  const maxNegative = Math.max(0, ...values.map((value) => -value))
  const span = maxPositive + maxNegative || 1
  const zero = (maxNegative / span) * 100
  const bars = shown.map((row, index) => {
    const value = values[index]
    const width = (Math.abs(value) / span) * 100
    const positive = value >= 0
    return {
      row,
      value,
      positive,
      left: positive ? zero : zero - width,
      width,
      percent: mode === '순수익' ? null : Math.round((value / total) * 100),
    }
  })
  return { bars, total, zero, podium: shown.filter((row) => row.accountId === undefined).slice(0, 3) }
}
