// 하루 목록에서 손으로 적은 기록을 같은 주인 · 같은 분류마다 한 줄로 합친다.
//
// 기록 원장은 그대로 기록마다 하나다. today · 통계가 같은 원장을 읽으므로, 합치는 일은 하루 목록이 받은 줄에서만 한다.
import { imageOfPath } from '../../../../../apps/mobile/src/assets/__tests__/asset-uri'
import type { IncomeRecord } from '../../../storage/income'
import type { SpendRecord } from '../../../storage/spend'
import { mergeDayRows, mergedRowCardOf, mergedRowIconOf, type DayRow, type MergedDayRow } from '../merged-rows'
import type { DayRecord } from '../records'

/** 주인에 맞는 줄 앞 이름. 메이플 ID 기록은 그 ID 의 이름이고, 주인을 모르는 옛 기록은 비어 있다. */
function nameOf(record: { ocid: string | null; accountId?: string }): string {
  if (record.ocid !== null) return '루디'
  return record.accountId === undefined ? '' : '메이플ID-da9b2f21'
}

const spend = (over: Partial<SpendRecord> & Pick<SpendRecord, 'id' | 'recordedAt'>): DayRecord => {
  const record: SpendRecord = {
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
    mesoAmount: 0,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    ...over,
  }
  return { kind: 'spend', characterName: nameOf(record), record }
}

const income = (over: Partial<IncomeRecord> & Pick<IncomeRecord, 'id' | 'recordedAt'>): DayRecord => {
  const record: IncomeRecord = {
    ocid: 'ocid-1',
    earnedOn: '2026-11-13',
    category: 'hunting',
    item: null,
    itemKey: null,
    mesoAmount: 0,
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
  }
  return { kind: 'income', characterName: nameOf(record), record }
}

const 헥사 = { fragmentCount: 100, untradableFragmentCount: 0, fragmentPrice: 1, useStorage: false, storageAsSpend: false, storageUses: [] }
const 헥사스킬 = (id: string, recordedAt: string, mesoAmount = 0): DayRecord =>
  spend({ id, recordedAt, mesoAmount, category: 'hexa_matrix', itemKey: '창룡파천검 : 만참', levelFrom: 25, levelTo: 28, hexa: { ...헥사, activation: null } })
const 헥사스탯 = (id: string, recordedAt: string): DayRecord =>
  spend({ id, recordedAt, category: 'hexa_matrix', itemKey: 'hexa_stat_1', hexa: { ...헥사, activation: false } })
const 심볼 = (id: string, recordedAt: string): DayRecord =>
  spend({ id, recordedAt, category: 'symbol', itemKey: 'cernium', levelFrom: 7, levelTo: 10, mesoAmount: 100_000_000 })
const 버프 = (id: string, recordedAt: string): DayRecord =>
  spend({ id, recordedAt, category: 'buff', itemKey: 'boss_killer_potion', quantity: 5, mesoAmount: 10_000_000 })
const 사냥 = (id: string, recordedAt: string): DayRecord =>
  income({ id, recordedAt, itemKey: 'tallahart_road_of_night_3', mesoAmount: 300_000_000 })

const 결정석 = { kind: 'bossCrystal', ocid: 'ocid-1', characterName: '루디', payoutMeso: 1, count: 1, bosses: [] } as unknown as DayRecord

/** 줄의 모양을 글자로. 합친 줄은 기록 종류 · 분류와 묶인 기록의 차례다. */
function shapeOf(rows: readonly DayRow[]): string[] {
  return rows.map((row) => {
    if (row.kind === 'merged') return `${row.recordKind}:${row.category}[${row.records.map((entry) => entry.record.id).join(',')}]`
    return row.kind === 'spend' || row.kind === 'income' ? row.record.id : row.kind
  })
}

function idsOf(records: readonly DayRecord[]): string[] {
  return records.map((entry) => (entry as { record: { id: string } }).record.id)
}

function mergedOf(records: readonly DayRecord[]): MergedDayRow {
  const merged = mergeDayRows(records).find((row): row is MergedDayRow => row.kind === 'merged')
  if (merged === undefined) throw new Error('합친 줄이 없다')
  return merged
}

describe('mergeDayRows', () => {
  // 헥사 스킬과 헥사 스탯은 같은 `hexa_matrix` 분류라 한 줄에 든다. 자동 줄과 한 건뿐인 분류는 제자리다.
  it('같은 날 같은 캐릭터의 손입력 기록이 같은 분류로 둘 이상이면 수입 · 지출 가리지 않고 분류마다 한 줄로 합친다', () => {
    const rows = mergeDayRows([
      결정석,
      헥사스킬('hexa-1', '2026-11-13T09:00:00Z'),
      심볼('symbol-1', '2026-11-13T09:10:00Z'),
      사냥('hunt-1', '2026-11-13T09:20:00Z'),
      spend({ id: 'etc-1', recordedAt: '2026-11-13T09:30:00Z', category: 'etc' }),
      spend({ id: 'buy-1', recordedAt: '2026-11-13T10:00:00Z' }),
      헥사스탯('hexa-2', '2026-11-13T11:00:00Z'),
      심볼('symbol-2', '2026-11-13T11:10:00Z'),
      사냥('hunt-2', '2026-11-13T11:20:00Z'),
      spend({ id: 'buy-2', recordedAt: '2026-11-13T12:00:00Z' }),
    ])

    expect(shapeOf(rows)).toEqual([
      'bossCrystal',
      'spend:hexa_matrix[hexa-1,hexa-2]',
      'spend:symbol[symbol-1,symbol-2]',
      'income:hunting[hunt-1,hunt-2]',
      'etc-1',
      'spend:item_purchase[buy-1,buy-2]',
    ])
  })

  // 같은 분류인지는 기록 종류와 분류 key 를 함께 본다. key 만 보면 기타 수입과 기타 지출이 한 줄에 들어 금액이 서로 상쇄된다.
  it('수입과 지출은 분류 key 가 같아도(`기타`) 따로 합친다', () => {
    const rows = mergeDayRows([
      income({ id: 'etc-in-1', recordedAt: '2026-11-13T09:00:00Z', category: 'etc' }),
      spend({ id: 'etc-out-1', recordedAt: '2026-11-13T09:10:00Z', category: 'etc' }),
      income({ id: 'etc-in-2', recordedAt: '2026-11-13T09:20:00Z', category: 'etc' }),
      spend({ id: 'etc-out-2', recordedAt: '2026-11-13T09:30:00Z', category: 'etc' }),
    ])

    expect(shapeOf(rows)).toEqual(['income:etc[etc-in-1,etc-in-2]', 'spend:etc[etc-out-1,etc-out-2]'])
  })

  // 메이플 ID 기록의 주인은 그 메이플 ID 다. 같은 계정의 캐릭터 기록과 섞으면 줄 앞 이름이 하나라 한쪽 기록이 다른 주인 이름 아래 선다.
  it('메이플 ID 로 적은 기록은 같은 메이플 ID 끼리 합치고, 캐릭터로 적은 기록과 섞지 않는다', () => {
    const rows = mergeDayRows([
      spend({ id: 'account-1', recordedAt: '2026-11-13T09:00:00Z', category: 'etc', ocid: null, accountId: 'maple-a' }),
      spend({ id: 'character-1', recordedAt: '2026-11-13T09:10:00Z', category: 'etc' }),
      spend({ id: 'other-account', recordedAt: '2026-11-13T09:20:00Z', category: 'etc', ocid: null, accountId: 'maple-b' }),
      spend({ id: 'account-2', recordedAt: '2026-11-13T09:30:00Z', category: 'etc', ocid: null, accountId: 'maple-a' }),
      spend({ id: 'character-2', recordedAt: '2026-11-13T09:40:00Z', category: 'etc' }),
    ])

    expect(shapeOf(rows)).toEqual(['spend:etc[account-1,account-2]', 'spend:etc[character-1,character-2]', 'other-account'])
    expect(rows[0]).toMatchObject({ characterName: '메이플ID-da9b2f21' })
  })

  // 한 건이면 지금 줄 그대로다(누르면 바로 시트). 캐릭터도 메이플 ID 도 없는 옛 기록은 누구 것인지 몰라 묶지 않는다.
  it('한 건 · 주인 없는 옛 기록 · 다른 캐릭터의 기록은 합치지 않는다', () => {
    const records = [
      헥사스킬('hexa-1', '2026-11-13T09:00:00Z'),
      spend({ id: 'buy-none-1', recordedAt: '2026-11-13T09:10:00Z', ocid: null }),
      spend({ id: 'buy-none-2', recordedAt: '2026-11-13T09:20:00Z', ocid: null }),
      spend({ id: 'buy-1', recordedAt: '2026-11-13T09:30:00Z' }),
      spend({ id: 'buy-other', recordedAt: '2026-11-13T09:40:00Z', ocid: 'ocid-2' }),
      사냥('hunt-1', '2026-11-13T09:50:00Z'),
      income({ id: 'hunt-other', recordedAt: '2026-11-13T10:00:00Z', ocid: 'ocid-2' }),
    ]

    expect(shapeOf(mergeDayRows(records))).toEqual(idsOf(records))
  })

  // 캐시는 메소로 바꾸지 않아 메소 기록과 금액을 더할 수 없다. 캐시 기록끼리 합쳐도 원과 메소가 한 금액 칸에 설 자리가 없다.
  it('캐시로 내거나 받은 기록은 합치지 않는다', () => {
    const rows = mergeDayRows([
      spend({ id: 'cash-1', recordedAt: '2026-11-13T09:00:00Z', category: 'etc', cashAmount: 33_000 }),
      spend({ id: 'etc-1', recordedAt: '2026-11-13T09:10:00Z', category: 'etc', mesoAmount: 1 }),
      spend({ id: 'cash-2', recordedAt: '2026-11-13T09:20:00Z', category: 'etc', cashAmount: 0 }),
      spend({ id: 'etc-2', recordedAt: '2026-11-13T09:30:00Z', category: 'etc', mesoAmount: 2 }),
      income({ id: 'cash-in-1', recordedAt: '2026-11-13T09:40:00Z', category: 'etc', mesoAmount: null, cashAmount: 5_000 }),
      income({ id: 'cash-in-2', recordedAt: '2026-11-13T09:50:00Z', category: 'etc', mesoAmount: null, cashAmount: 5_000 }),
    ])

    expect(shapeOf(rows)).toEqual(['cash-1', 'spend:etc[etc-1,etc-2]', 'cash-2', 'cash-in-1', 'cash-in-2'])
  })

  // 키가 없는 부계정의 기록은 흐린 줄 하나로 서야 누르면 모달이 뜨고, 합친 줄의 금액에 섞이지 않는다.
  it('키가 없는 부계정의 기록은 합치지 않는다', () => {
    const 흐린구매 = (id: string, recordedAt: string): DayRecord => ({ ...spend({ id, recordedAt }), keyLostMapleId: 'maple-sub' })

    const rows = mergeDayRows([
      spend({ id: 'buy-1', recordedAt: '2026-11-13T09:00:00Z' }),
      흐린구매('buy-lost-1', '2026-11-13T10:00:00Z'),
      흐린구매('buy-lost-2', '2026-11-13T11:00:00Z'),
    ])

    expect(shapeOf(rows)).toEqual(['buy-1', 'buy-lost-1', 'buy-lost-2'])
  })

  // 받은 차례가 아니라 적은 시각으로 정한다. 그래야 펼친 칸의 차례와 대표 그림의 같은 금액 순서가 받은 배열에 기대지 않는다.
  it('묶인 기록은 적은 순이고, 합친 줄은 가장 먼저 적은 기록의 자리에 선다', () => {
    const rows = mergeDayRows([
      spend({ id: 'buy-late', recordedAt: '2026-11-13T12:00:00Z' }),
      spend({ id: 'etc-1', recordedAt: '2026-11-13T10:00:00Z', category: 'etc' }),
      spend({ id: 'buy-early', recordedAt: '2026-11-13T09:00:00Z' }),
    ])

    expect(shapeOf(rows)).toEqual(['etc-1', 'spend:item_purchase[buy-early,buy-late]'])
  })
})

describe('mergedRowCardOf', () => {
  // 버프는 묶음마다 카드 제목(`버프(보스)` · `버프(사냥)`)이 다르다. 묶음이 다른 기록이 한 줄에 들어 분류 카드 제목을 쓴다.
  it('첫 줄은 주인 이름과 분류 카드 제목이고, 둘째 줄은 묶인 기록 수다', () => {
    expect(mergedRowCardOf(mergedOf([버프('buff-1', '2026-11-13T09:00:00Z'), 버프('buff-2', '2026-11-13T09:10:00Z')]))).toEqual({
      title: '루디 · 버프',
      detail: '2건',
    })
    expect(
      mergedRowCardOf(
        mergedOf([
          income({ id: 'etc-1', recordedAt: '2026-11-13T09:00:00Z', category: 'etc', ocid: null, accountId: 'maple-a' }),
          income({ id: 'etc-2', recordedAt: '2026-11-13T09:10:00Z', category: 'etc', ocid: null, accountId: 'maple-a' }),
          income({ id: 'etc-3', recordedAt: '2026-11-13T09:20:00Z', category: 'etc', ocid: null, accountId: 'maple-a' }),
        ]),
      ),
    ).toEqual({ title: '메이플ID-da9b2f21 · 기타', detail: '3건' })
  })
})

describe('mergedRowIconOf', () => {
  // 직접 친 이름은 그림이 없어 건너뛴다. 분류 카드의 구매 그림(`고통의 근원`)은 그 아이템을 산 것으로 읽혀 쓰지 않는다.
  it('아이템 구매는 금액이 큰 기록부터 보아 그림이 있는 첫 아이템의 그림이다', () => {
    const merged = mergedOf([
      spend({ id: 'typed', recordedAt: '2026-11-13T09:00:00Z', item: '직접 친 장비', mesoAmount: 5_000_000_000 }),
      spend({ id: 'trace', recordedAt: '2026-11-13T10:00:00Z', itemKey: 'spell_trace', itemKind: 'etc', quantity: 3_000, mesoAmount: 105_000_000 }),
      spend({ id: 'belt', recordedAt: '2026-11-13T11:00:00Z', itemKey: 'dreamy_belt', itemKind: 'equipment', mesoAmount: 3_200_000_000 }),
    ])

    expect(mergedRowIconOf(merged)).toBe(imageOfPath('items/dark_boss_belt.png'))
    expect(imageOfPath('items/dark_boss_belt.png')).not.toBeNull()
  })

  it('금액이 같으면 먼저 적은 기록의 그림이다', () => {
    const merged = mergedOf([
      spend({ id: 'belt', recordedAt: '2026-11-13T11:00:00Z', itemKey: 'dreamy_belt', itemKind: 'equipment', mesoAmount: 1_000_000_000 }),
      spend({ id: 'trace', recordedAt: '2026-11-13T10:00:00Z', itemKey: 'spell_trace', itemKind: 'etc', quantity: 1, mesoAmount: 1_000_000_000 }),
    ])

    expect(mergedRowIconOf(merged)).toBe(imageOfPath('items/spell_trace.webp'))
    expect(imageOfPath('items/spell_trace.webp')).not.toBeNull()
  })

  // 판매 둘도 기록마다 다른 아이템을 판다. 분류 카드 그림(`고통의 근원` · `솔 에르다 조각`)은 그 아이템을 판 것으로 읽힌다.
  it('아이템 판매 · 사냥 전리품 판매도 금액이 큰 기록의 아이템 그림이다', () => {
    const sale = mergedOf([
      income({ id: 'ether', recordedAt: '2026-11-13T09:00:00Z', category: 'item_sale', itemKey: 'soul_ether_1', itemKind: 'consumable', quantity: 2, mesoAmount: 10_000_000 }),
      income({ id: 'belt', recordedAt: '2026-11-13T10:00:00Z', category: 'item_sale', itemKey: 'dreamy_belt', itemKind: 'equipment', mesoAmount: 3_000_000_000 }),
    ])
    const loot = mergedOf([
      income({ id: 'milk', recordedAt: '2026-11-13T09:00:00Z', category: 'hunt_loot_sale', itemKey: 'reindeer_milk', quantity: 300, mesoAmount: 1_000_000 }),
      income({ id: 'dew', recordedAt: '2026-11-13T10:00:00Z', category: 'hunt_loot_sale', itemKey: 'sunset_dew', quantity: 300, mesoAmount: 5_000_000 }),
    ])

    expect(mergedRowIconOf(sale)).toBe(imageOfPath('items/dark_boss_belt.png'))
    expect(mergedRowIconOf(loot)).toBe(imageOfPath('items/sunset_dew.webp'))
    expect(imageOfPath('items/sunset_dew.webp')).not.toBeNull()
  })

  it('그림이 있는 기록이 없으면 비어 있고, 화면은 지금 아이콘을 그린다', () => {
    const merged = mergedOf([
      spend({ id: 'typed-1', recordedAt: '2026-11-13T09:00:00Z', item: '직접 친 장비', mesoAmount: 2 }),
      spend({ id: 'typed-2', recordedAt: '2026-11-13T10:00:00Z', item: '직접 친 소비', mesoAmount: 1 }),
    ])

    expect(mergedRowIconOf(merged)).toBeNull()
  })

  // 가장 비싼 기록이 제 그림(코어 · 심볼 · 버프 항목)을 가져도 그것을 쓰지 않는다. 금액으로 고르는 것은 사고판 세 분류뿐이다.
  it.each([
    ['헥사 매트릭스', [헥사스킬('hexa-1', '2026-11-13T09:00:00Z', 4_830_000_000), 헥사스탯('hexa-2', '2026-11-13T10:00:00Z')], 'items/hexa_matrix.webp'],
    ['심볼 강화', [심볼('symbol-1', '2026-11-13T09:00:00Z'), 심볼('symbol-2', '2026-11-13T10:00:00Z')], 'items/authentic_symbol_selection_coupon.webp'],
    ['버프', [버프('buff-1', '2026-11-13T09:00:00Z'), 버프('buff-2', '2026-11-13T10:00:00Z')], 'items/seiram_elixir.webp'],
    ['사냥', [사냥('hunt-1', '2026-11-13T09:00:00Z'), 사냥('hunt-2', '2026-11-13T10:00:00Z')], 'items/wealth_acquisition_potion_small.webp'],
  ])('%s 합친 줄은 분류 카드의 그림이다', (_name, records, path) => {
    expect(mergedRowIconOf(mergedOf(records))).toBe(imageOfPath(path))
    expect(imageOfPath(path)).not.toBeNull()
  })
})
