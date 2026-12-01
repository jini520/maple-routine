/**
 * 이번 주 수입 위젯의 세그먼트 · 순위 · 순수익 글자. 앱 today 와 웹 today 가 같은 순위를 세운다.
 */
import type { StatsTotals } from '../stats/aggregate'
import { formatMesoSigned } from '../../lib/cashbook/meso-compact'
import type { WeeklyIncomeCharacterView } from './view-model'

/** 세그먼트. 처음은 순수익이다 */
export const WEEKLY_INCOME_MODES = ['순수익', '수입', '지출'] as const
export type WeeklyIncomeMode = (typeof WEEKLY_INCOME_MODES)[number]

/** 순위 글자. 셋까지 세운다 */
export const WEEKLY_INCOME_RANK_LABELS = ['1st', '2nd', '3rd'] as const

/** 고른 세그먼트의 값 */
export function weeklyIncomeValue(totals: StatsTotals, mode: WeeklyIncomeMode): number {
  if (mode === '순수익') return totals.netMeso
  return mode === '수입' ? totals.incomeMeso : totals.expenseMeso
}

/**
 * 고른 세그먼트의 캐릭터 순위. 값이 큰 순으로 셋까지이고, 그 값이 0 인 캐릭터는 세우지 않는다. 0 을 세우면 기록 없는 캐릭터가 자리를
 * 채운다.
 */
export function weeklyIncomeRanks(
  characters: readonly WeeklyIncomeCharacterView[],
  mode: WeeklyIncomeMode,
): WeeklyIncomeCharacterView[] {
  return characters
    .filter((character) => weeklyIncomeValue(character, mode) !== 0)
    .sort((left, right) => weeklyIncomeValue(right, mode) - weeklyIncomeValue(left, mode))
    .slice(0, WEEKLY_INCOME_RANK_LABELS.length)
}

/** 순수익 글자. 0 은 부호 없이 `0` 이다. 번 것도 잃은 것도 아닌 값에 부호를 붙이면 한쪽으로 읽힌다 */
export function netMesoText(meso: number): string {
  if (meso === 0) return '0'
  return formatMesoSigned(Math.abs(meso), meso > 0 ? '+' : '−')
}
