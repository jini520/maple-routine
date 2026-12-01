/**
 * 가계부 하루 목록의 줄 겉모습. 앱 화면과 웹 페이지가 같은 함수로 금액 글자 · 수입 지출 · 그림 · 펼침을 정한다.
 *
 * 줄을 그리는 쪽은 어떤 종류의 줄인지 묻지 않고 이 값만 그린다. 종류마다의 규칙이 화면 둘에 나뉘어 있으면 한쪽만 고쳐져 같은 기록이 앱과
 * 웹에서 다른 금액 · 다른 그림으로 선다.
 */
import { formatMesoSigned } from '../../lib/cashbook/meso-compact'
import type { ImageAssetRef } from '../../types/image-asset'
import { mergeDayRows, mergedRowCardOf, mergedRowIconOf, mergedRowKeyOf, mergedRowMesoOf, type DayRow } from './merged-rows'
import { isManualRecord, recordCardOf, recordCashOf, recordMesoOf, rowKeyOf, type DayRecord, type RecordCard } from './records'
import { recordIconOf } from './row-icon'

export interface DayRowFacts {
  /** 목록의 key 이자 펼침의 신원 */
  readonly key: string
  readonly card: RecordCard
  /** 오른쪽 금액. 캐시로 낸 기록은 `원` 이고 나머지는 줄인 메소에 부호를 붙인다 */
  readonly amountText: string
  /** 들어오는 돈인가. 손으로 적은 지출 · 강화 사용 내역 · 합친 줄만 나가는 돈이다 */
  readonly income: boolean
  /** 게임 그림. 없으면 수입 · 지출 표식이 선다 */
  readonly icon: ImageAssetRef | null
  /**
   * 그 자리에서 펼치는 줄인가. 결정석 · 판매 · 강화 줄과 합친 줄이다. 손으로 적은 줄은 펼치지 않고 그 기록을 고치는 창을 연다. 키 없는
   * 계정의 줄은 펼치지 않는다
   */
  readonly expandable: boolean
  /** 키가 없는 부계정의 기록이면 그 메이플 ID. 줄은 흐리게 서고 누르면 키 없는 기록 창이 뜬다 */
  readonly keyLostMapleId: string | null
  /** 메모가 있는 손입력 줄. 제목 뒤에 메모 표식이 선다. 합친 줄은 펼친 칸이 알려 접힌 줄에는 세우지 않는다 */
  readonly memo: boolean
}

/** 들어오는 돈인가. 결정석 · 판매 줄과 손으로 적은 수입이다 */
export function isIncomeRecord(entry: DayRecord): boolean {
  return entry.kind !== 'spend' && entry.kind !== 'enhancement'
}

/**
 * 줄 하나의 겉모습.
 *
 * @example const facts = dayRowFacts(row)
 */
export function dayRowFacts(row: DayRow): DayRowFacts {
  if (row.kind === 'merged') {
    return {
      key: mergedRowKeyOf(row),
      card: mergedRowCardOf(row),
      amountText: formatMesoSigned(mergedRowMesoOf(row), '−'),
      income: false,
      icon: mergedRowIconOf(row),
      expandable: true,
      keyLostMapleId: null,
      memo: false,
    }
  }
  const income = isIncomeRecord(row)
  const cash = recordCashOf(row)
  const keyLostMapleId = row.keyLostMapleId ?? null
  return {
    key: rowKeyOf(row),
    card: recordCardOf(row),
    // 캐시는 환산을 안 하므로 메소로 적을 값이 없다. 0 원이면 부호를 붙이지 않는다.
    amountText: cash === null ? formatMesoSigned(recordMesoOf(row), income ? '+' : '−') : `${cash === 0 ? '' : income ? '+' : '−'}${cash.toLocaleString()}원`,
    income,
    // 화면 글자가 아니라 줄의 신원으로 찾는다. 손입력 줄은 이름을 적으면 그것이 뜨므로 보이는 글자로 찾으면 이름을 적은 줄에서만 그림이 사라진다.
    icon: recordIconOf(row),
    expandable: keyLostMapleId === null && !isManualRecord(row),
    keyLostMapleId,
    memo: isManualRecord(row) && row.record.memo !== undefined,
  }
}

export interface DayColumn {
  readonly rows: readonly DayRow[]
  /** 그날 합계에 드는 줄 수. 키 없는 계정의 줄은 흐리게 서지만 합계에서 빠지므로 세지 않는다 */
  readonly counted: number
}

/**
 * 웹의 수입 | 지출 두 열. 하루 목록을 합친 뒤 줄마다 들어오는 돈인지로 가른다. 열 안의 차례는 앱 목록의 차례 그대로다.
 *
 * @example const { income, spend } = dayColumnsOf(dayRecords)
 */
export function dayColumnsOf(records: readonly DayRecord[]): { readonly income: DayColumn; readonly spend: DayColumn } {
  const income: DayRow[] = []
  const spend: DayRow[] = []
  for (const row of mergeDayRows(records)) {
    if (row.kind !== 'merged' && isIncomeRecord(row)) income.push(row)
    else spend.push(row)
  }
  const counted = (rows: readonly DayRow[]) => rows.filter((row) => row.kind === 'merged' || row.keyLostMapleId === undefined).length
  return { income: { rows: income, counted: counted(income) }, spend: { rows: spend, counted: counted(spend) } }
}
