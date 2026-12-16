/**
 * 계산기 합계 카드의 범례 줄. 앱 합계 카드와 웹 합계 카드가 같은 줄을 세운다.
 *
 * 금액이 큰 캐릭터부터 늘어놓고 금액이 0 인 캐릭터는 예외 없이 뺀다(사용자 지정). 다섯 캐릭터까지는 모두 적고, 그보다 많으면 큰 넷 뒤에
 * 나머지를 `그 외 n캐릭터` 한 줄로 묶는다. 색만으로 캐릭터를 가르지 않도록 이름을 늘 함께 적는다.
 */

/** 도넛 조각 색의 단계 수. 앱 `donutStepColors` 와 웹 `--color-donut-slice-*` 가 이만큼 낸다 */
export const DONUT_STEP_COUNT = 5

/** 제 이름으로 적는 캐릭터 수의 상한. 이보다 많으면 앞의 `NAMED_WHEN_GROUPED` 만 적고 나머지를 묶는다 */
const MAX_NAMED = DONUT_STEP_COUNT
const NAMED_WHEN_GROUPED = DONUT_STEP_COUNT - 1

export interface TotalCharacter {
  readonly ocid: string
  readonly name: string
  readonly meso: number
}

export interface TotalLegendRow {
  /** 캐릭터 ocid. 묶음 줄은 `other` */
  readonly key: string
  readonly name: string
  readonly meso: number
  /** 조각 색 단계. 0 이 가장 큰 조각이고 묶음 줄은 마지막 단계다 */
  readonly step: number
  /** 묶음 줄이 품은 캐릭터. 누르면 팝오버에 늘어놓는다 */
  readonly grouped?: readonly TotalCharacter[]
}

/**
 * 범례 줄. 모두 0 이면 빈 목록이다.
 *
 * @param characters 캐릭터 차례(앱 레일 · 웹 캐릭터 카드)의 캐릭터와 그 금액
 */
export function totalLegendRows(characters: readonly TotalCharacter[]): TotalLegendRow[] {
  const earning = characters.filter((character) => character.meso > 0).sort((a, b) => b.meso - a.meso)
  const namedCount = earning.length <= MAX_NAMED ? earning.length : NAMED_WHEN_GROUPED
  const named: TotalLegendRow[] = earning
    .slice(0, namedCount)
    .map((character, index) => ({ key: character.ocid, name: character.name, meso: character.meso, step: index }))
  const rest = earning.slice(namedCount)
  if (rest.length === 0) return named
  return [
    ...named,
    {
      key: 'other',
      name: `그 외 ${rest.length}캐릭터`,
      meso: rest.reduce((sum, one) => sum + one.meso, 0),
      step: DONUT_STEP_COUNT - 1,
      grouped: rest,
    },
  ]
}

/** 범례의 비율 글자(`22%`) */
export function legendPercent(meso: number, total: number): string {
  return `${Math.round((meso / total) * 100)}%`
}
