// 하루 목록 줄의 겉모습과 웹의 수입 | 지출 두 열.
//
// 앱 화면과 웹 페이지가 같은 함수로 줄을 그린다. 여기서 보는 것은 셋이다. 줄이 어느 열에 서는지, 열의 건수가 그날 합계와 같은 줄을
// 세는지, 캐시 · 키 없는 계정 줄 · 합친 줄의 금액과 펼침이다.
import { formatMesoSigned } from '../../../lib/cashbook/meso-compact'
import type { IncomeRecord } from '../../../storage/income'
import type { SpendRecord } from '../../../storage/spend'
import { dayColumnsOf, dayRowFacts } from '../day-rows'
import { mergeDayRows, type DayRow } from '../merged-rows'
import type { DayRecord } from '../records'

const spend = (over: Partial<SpendRecord> & Pick<SpendRecord, 'id' | 'recordedAt'>, keyLostMapleId?: string): DayRecord => ({
  kind: 'spend',
  characterName: '루디',
  ...(keyLostMapleId === undefined ? {} : { keyLostMapleId }),
  record: {
    ocid: 'ocid-1',
    spentOn: '2026-11-13',
    category: 'item_purchase',
    item: null,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: 100_000_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    ...over,
  },
})

const income = (over: Partial<IncomeRecord> & Pick<IncomeRecord, 'id' | 'recordedAt'>): DayRecord => ({
  kind: 'income',
  characterName: '루디',
  record: {
    ocid: 'ocid-1',
    earnedOn: '2026-11-13',
    category: 'hunting',
    item: null,
    itemKey: null,
    mesoAmount: 300_000_000,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
    ...over,
  },
})

const 결정석 = (keyLostMapleId?: string): DayRecord =>
  ({
    kind: 'bossCrystal',
    ocid: 'ocid-1',
    characterName: '루디',
    payoutMeso: 2_000_000_000,
    count: 1,
    bosses: [],
    ...(keyLostMapleId === undefined ? {} : { keyLostMapleId }),
  }) as unknown as DayRecord
const 강화 = { kind: 'enhancement', category: 'cube', ocid: 'ocid-1', characterName: '루디', payoutMeso: 5_000_000, count: 3, items: [] } as unknown as DayRecord

/** 열의 줄을 글자로. 합친 줄은 기록 종류와 분류다. */
function shapeOf(rows: readonly DayRow[]): string[] {
  return rows.map((row) => {
    if (row.kind === 'merged') return `${row.recordKind}:${row.category}`
    return row.kind === 'spend' || row.kind === 'income' ? row.record.id : row.kind
  })
}

describe('dayColumnsOf', () => {
  // 강화 사용 내역은 자동 줄인데 지출이다. 합친 줄은 묶인 기록의 종류를 따른다. 열을 줄 종류로 가르면 둘이 엉뚱한 열에 선다.
  it('결정석 · 손입력 수입 · 수입을 합친 줄은 수입 열, 강화 · 손입력 지출 · 지출을 합친 줄은 지출 열에 앱 목록의 차례대로 선다', () => {
    const columns = dayColumnsOf([
      결정석(),
      spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' }),
      income({ id: 'hunt-1', recordedAt: '2026-11-13T09:10:00Z' }),
      강화,
      spend({ id: 'buy-2', recordedAt: '2026-11-13T10:00:00Z' }),
      spend({ id: 'etc-1', recordedAt: '2026-11-13T11:00:00Z', category: 'etc' }),
      income({ id: 'hunt-2', recordedAt: '2026-11-13T11:10:00Z' }),
      income({ id: 'etc-in', recordedAt: '2026-11-13T11:20:00Z', category: 'etc' }),
    ])

    expect(shapeOf(columns.income.rows)).toEqual(['bossCrystal', 'income:hunting', 'etc-in'])
    expect(shapeOf(columns.spend.rows)).toEqual(['spend:item_purchase', 'enhancement', 'etc-1'])
  })

  // 열 머리의 `n건` 은 그 옆 금액과 같은 기록을 센다. 합친 줄을 한 줄로 세면 머리 `1건` 아래 `3건` 줄이 서서 두 수가 어긋난다.
  it('열 머리의 건수는 기록 수라 합친 줄은 묶인 기록 수만큼 센다', () => {
    const columns = dayColumnsOf([
      spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' }),
      spend({ id: 'buy-2', recordedAt: '2026-11-13T10:00:00Z' }),
      spend({ id: 'buy-3', recordedAt: '2026-11-13T11:00:00Z' }),
      income({ id: 'hunt-1', recordedAt: '2026-11-13T09:00:00Z' }),
      income({ id: 'hunt-2', recordedAt: '2026-11-13T10:00:00Z' }),
    ])

    expect(columns.spend.rows).toHaveLength(1)
    expect(columns.spend.counted).toBe(3)
    expect(columns.income.rows).toHaveLength(1)
    expect(columns.income.counted).toBe(2)
  })

  // 키 없는 계정의 줄은 흐리게 서지만 합계에서 빠진다.
  it('키 없는 계정의 줄은 열에 서지만 건수에 들지 않는다', () => {
    const columns = dayColumnsOf([결정석('메이플ID-1'), 결정석(), spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' }, '메이플ID-1')])

    expect(columns.income.rows).toHaveLength(2)
    expect(columns.income.counted).toBe(1)
    expect(columns.spend.rows).toHaveLength(1)
    expect(columns.spend.counted).toBe(0)
  })
})

describe('dayRowFacts', () => {
  // 캐시는 환산을 안 해 메소 축에 얹을 값이 없다. 0 원이면 부호를 붙이지 않는다.
  it('캐시로 낸 지출은 원으로, 0 원은 부호 없이 적는다', () => {
    expect(dayRowFacts(spend({ id: 'cash-1', recordedAt: '2026-11-13T09:00:00Z', category: 'etc', cashAmount: 33_000 })).amountText).toBe('−33,000원')
    expect(dayRowFacts(spend({ id: 'cash-0', recordedAt: '2026-11-13T09:00:00Z', category: 'etc', cashAmount: 0 })).amountText).toBe('0원')
  })

  // 자동 줄은 그 자리에서 펼치고 손입력 줄은 고치는 창을 연다. 키 없는 계정의 줄은 어느 쪽도 하지 않고 키 없는 기록 창을 연다.
  it('자동 줄만 펼치고, 키 없는 계정의 줄은 펼치지 않는다', () => {
    expect(dayRowFacts(결정석())).toMatchObject({ expandable: true, income: true, keyLostMapleId: null })
    expect(dayRowFacts(결정석('메이플ID-1'))).toMatchObject({ expandable: false, keyLostMapleId: '메이플ID-1' })
    expect(dayRowFacts(spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' })).expandable).toBe(false)
  })

  // 수입 분류를 합친 줄을 지출로 그리면 번 돈이 나간 돈처럼 `−` 지출 색으로 선다.
  it('합친 줄은 펼치고, 수입을 합친 줄은 `+` 수입 · 지출을 합친 줄은 `−` 지출이다', () => {
    const [hunts] = mergeDayRows([income({ id: 'hunt-1', recordedAt: '2026-11-13T09:00:00Z' }), income({ id: 'hunt-2', recordedAt: '2026-11-13T10:00:00Z' })])
    const [buys] = mergeDayRows([spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' }), spend({ id: 'buy-2', recordedAt: '2026-11-13T10:00:00Z' })])

    expect(dayRowFacts(hunts)).toMatchObject({ income: true, amountText: formatMesoSigned(600_000_000, '+'), expandable: true })
    expect(dayRowFacts(buys)).toMatchObject({ income: false, amountText: formatMesoSigned(200_000_000, '−'), expandable: true })
  })
})
