/**
 * 도넛 조각 묶기. 앱 통계의 분류 도넛 · 앱 today 와 웹 today 의 이번 주 수입 도넛이 같은 분류를 같은 조각으로 나눈다.
 */
import { SLICE_LIMIT } from '../../lib/stats/slice-steps'
import type { CategoryTotal } from './aggregate'

/** 도넛 조각 하나 */
export interface CategorySlice {
  key: string
  name: string
  meso: number
  /** 큰 순서. 조각 색의 명도 단계다 */
  step: number
  /** `그 외 n` 으로 묶은 조각인가. 묶은 조각은 거의 회색이다 */
  rest: boolean
  /** 누르면 보이는 줄. 묶은 조각은 묶인 분류, 아니면 그 분류의 하위 분류다 */
  details: readonly CategoryTotal[]
}

/**
 * 큰 순서의 분류를 조각으로 나눈다. 넷 뒤는 `그 외 n` 한 조각이고, 하나만 넘치면 묶지 않는다. 묶어도 조각 수가 같아 이름 하나만
 * 가리기 때문이다.
 *
 * @param items 큰 순서의 분류
 */
export function categorySlices(items: readonly CategoryTotal[]): CategorySlice[] {
  const cut = items.length === SLICE_LIMIT + 1 ? items.length : SLICE_LIMIT
  const rest = items.slice(cut)
  const slices: CategorySlice[] = items.slice(0, cut).map((item, index) => ({
    key: item.key,
    name: item.name,
    meso: item.meso,
    step: index,
    rest: false,
    details: item.parts ?? [],
  }))
  if (rest.length > 0) {
    slices.push({
      key: 'rest',
      name: `그 외 ${rest.length}`,
      meso: rest.reduce((sum, item) => sum + item.meso, 0),
      step: slices.length,
      rest: true,
      details: rest,
    })
  }
  return slices
}
