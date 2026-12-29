/**
 * 계산 기록 줄의 글자와 합계. 앱 계산 기록 화면과 웹 계산 기록 창이 같은 줄을 세운다.
 *
 * 합계는 저장할 때의 값이 아니라 지금 결정석 가격으로 다시 센 값이다. 기록이 금액 없이 보스 · 난이도 · 파티 값만 들기 때문이다.
 */
import { totalPayoutMeso } from '../../lib/boss/boss-profit-calculator'
import { WEEKDAY_LABELS } from '../../lib/calendar'
import type { BossProfitCalculatorRecord } from '../../storage/boss-profit-calculator-records'

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** 기록 제목. 저장한 날짜와 시간(KST)이다(`10월 20일 (화)` · `14:32`) */
export function recordTitle(savedAt: string): { date: string; time: string } {
  const kst = new Date(new Date(savedAt).getTime() + KST_OFFSET_MS)
  const hours = String(kst.getUTCHours()).padStart(2, '0')
  const minutes = String(kst.getUTCMinutes()).padStart(2, '0')
  return {
    date: `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 (${WEEKDAY_LABELS[kst.getUTCDay()]})`,
    time: `${hours}:${minutes}`,
  }
}

/**
 * 기록 줄의 캐릭터 글자. 추적 캐릭터 가운데 기록 차례로 첫 이름이고, 나머지 캐릭터 수를 `외 n` 으로 단다. 아는 이름이 없으면 빈 글자다.
 *
 * @param characters 추적 캐릭터. 이름을 찾는 데만 쓴다
 */
export function recordCharactersLabel(
  record: BossProfitCalculatorRecord,
  characters: readonly { readonly ocid: string; readonly characterName: string }[],
): string {
  const first = record.characters
    .map((one) => characters.find((character) => character.ocid === one.ocid)?.characterName)
    .find((name) => name !== undefined)
  if (first === undefined) return ''
  const others = record.characters.length - 1
  return others === 0 ? first : `${first} 외 ${others}`
}

/**
 * 기록의 합계. 캐릭터마다 그 캐릭터의 오늘 등급 요율로 센다. 계산기와 같이 오늘을 세기 때문이다.
 *
 * @param autoFeePercentOf 캐릭터의 오늘 MVP 등급 요율. 등급 기록을 아직 못 읽었으면 `null`
 */
export function recordTotalMeso(record: BossProfitCalculatorRecord, now: Date, autoFeePercentOf: (ocid: string) => number | null): number {
  return record.characters.reduce((sum, character) => sum + totalPayoutMeso(character.bosses, now, autoFeePercentOf(character.ocid)), 0)
}

/** 기록 줄 하나의 글자와 합계 */
export interface CalculatorRecordRow {
  readonly id: string
  readonly date: string
  readonly time: string
  /** `첫이름 외 n`. 아는 이름이 없으면 빈 글자다 */
  readonly characters: string
  readonly totalMeso: number
}

/** 기록 하나를 줄로 바꾸는 함수. 인자는 `recordCharactersLabel` · `recordTotalMeso` 와 같다 */
export function recordRowOf(
  record: BossProfitCalculatorRecord,
  characters: readonly { readonly ocid: string; readonly characterName: string }[],
  now: Date,
  autoFeePercentOf: (ocid: string) => number | null,
): CalculatorRecordRow {
  return {
    id: record.id,
    ...recordTitle(record.savedAt),
    characters: recordCharactersLabel(record, characters),
    totalMeso: recordTotalMeso(record, now, autoFeePercentOf),
  }
}
