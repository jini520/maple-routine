/**
 * 화면 캔버스의 `Web/거래 내역` 페이지. 줄은 가계부와 같은 데모 장부의 기록에 Figma 거래 내역의 지난 날 거래를 더해 낸다. 앱 캔버스의 거래
 * 내역과 같은 기록이다. 좁음 · 중간 폭의 페이지는 끝에 두고, 필터 자리가 다른 중간 폭 600 도 함께 그린다
 */
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { TradeHistoryData } from '@maple-routine/core/features/trade-history/load'
import { defaultTradePeriod, filterTradeRows, tradeOwnerOptionsOf, tradeRowsOf, tradeSectionsOf, type TradeFilter, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'

import { FailedNotice } from '../../src/components/molecules/NoticeRow'
import type { SelectRowOption } from '../../src/components/organisms/CashbookFields'
import { TradeDetailModal } from '../../src/components/organisms/TradeDetailModal'
import { TradeFilterCard } from '../../src/components/organisms/TradeFilterCard'
import { TradeHistoryBody } from '../../src/components/templates/TradeHistoryBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { DEMO_CHARACTERS, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON, KANG_EUNHO, SENA } from '../demo'
import { noop, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { FAITH_SOLD, incomeOf, LIFE_SOLD, MANUAL_RECORDS, soldDropOf, spendOf, TODAY } from './ledger'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 실시간 값을 받은 시각. 가계부 페이지와 같다 */
const FETCHED_AT = '2026-11-26T12:34:56'

/** 11월 25일 세나의 사냥. 조각 120개를 판 몫이 Figma 거래 내역의 `+6,840만` 이다 */
const SENA_HUNT = incomeOf(SENA, {
  id: '8c41e7d2-5f39-4a6b-b1d8-3e7f2a9c0b64',
  earnedOn: '2026-11-25',
  category: 'hunting',
  mesoAmount: 68_400_000,
  hunt: { mode: 'manual', typedMeso: 0, sojae: 1, fragments: 120, fragmentPrice: 570_000 },
  recordedAt: '2026-11-25T12:00:00.000Z',
})

/** 11월 25일 강은호가 선택받은 세렌 익스트림의 백옥의 보스 반지 상자에서 얻어 판 리스트레인트 링 Lv.4. 몫이 Figma 거래 내역의 `+4.75억` 이다 */
const RING_SOLD = soldDropOf(KANG_EUNHO, '2026-11-25', {
  dropRecordId: '4b9c2e17-6d58-4a3f-8e91-0f5a7c3d2b86',
  bossKey: 'chosen_seren',
  difficulty: 'extreme',
  periodKey: '2026-11-19',
  itemId: '50d332a0-777c-410e-9ced-38bb99d0716f',
  category: 'equipment',
  itemKey: 'restraint_ring',
  itemName: '리스트레인트 링',
  boxOriginKey: 'white_boss_ring_box',
  boxOrigin: '백옥의 보스 반지 상자',
  ringLevel: 4,
  recordedAt: '2026-11-25T10:00:00.000Z',
  priceMeso: 500_000_000,
  saleFeePercent: 5,
})

/** 11월 25일 진격캐넌이 이름을 직접 쳐서 산 아케인셰이드 아처글러브. 목록으로 고르지 않아 그림이 없다. 26일 지출에 들 자리가 없어 Figma 거래 내역보다 하루 앞이다 */
const GLOVES_BUY = spendOf(JINGYEOK_CANNON, {
  id: 'e5f17a83-2c64-4b9d-a0e3-9d6b8c1f4e27',
  spentOn: '2026-11-25',
  category: 'item_purchase',
  item: '아케인셰이드 아처글러브',
  itemKind: 'equipment',
  mesoAmount: 320_000_000,
  memo: '17성 작 완료',
  recordedAt: '2026-11-25T09:00:00.000Z',
})

/** 11월 22일 진격캐넌이 판 고통의 근원 */
const SOURCE_SALE = incomeOf(JINGYEOK_CANNON, {
  id: '2d8e6b41-7f03-4c95-b6a2-5e1c9f8d3a70',
  earnedOn: '2026-11-22',
  category: 'item_sale',
  itemKey: 'source_of_suffering',
  itemKind: 'equipment',
  mesoAmount: 3_840_000_000,
  memo: '경매장에서 판매',
  recordedAt: '2026-11-22T11:00:00.000Z',
})

/** 거래 내역의 줄. 26일은 가계부 그날 목록의 손입력 기록과 두 연마석이고, 거래가 아닌 기록은 웹처럼 `tradeRowsOf` 가 거른다 */
const TRADE_ROWS = tradeRowsOf([...MANUAL_RECORDS, SENA_HUNT, GLOVES_BUY, SOURCE_SALE], [FAITH_SOLD, LIFE_SOLD, RING_SOLD])

const TRADE_DATA: TradeHistoryData = {
  rows: TRADE_ROWS,
  owners: tradeOwnerOptionsOf(
    TRADE_ROWS,
    DEMO_CHARACTERS.map((character) => character.ocid),
    [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID],
  ),
  floorDateKey: historyFloorDateKey(TODAY),
}

/** 페이지를 처음 연 필터 */
const FILTER: TradeFilter = { ...defaultTradePeriod(TODAY), side: 'all', owner: null, query: '' }

/** 캐릭터 칸의 `전체` 값. 배선과 같다 */
const ALL_OWNERS = 'all'

/** 캐릭터 칸의 보기. 배선처럼 캐릭터에는 월드 엠블럼을 달고 메이플 ID 에는 엠블럼 자리를 두지 않는다 */
function ownerOptionsOf(data: TradeHistoryData | null): SelectRowOption[] {
  return [
    { value: ALL_OWNERS, label: '전체' },
    ...(data?.owners ?? []).map(({ value, label, owner }) => ({
      value,
      label,
      worldKey: owner.kind === 'character' ? (DEMO_CHARACTERS.find((character) => character.ocid === owner.ocid)?.worldKey ?? null) : undefined,
    })),
  ]
}

/** 기록 key 의 줄 */
function tradeRow(key: string): TradeRow {
  const row = TRADE_ROWS.find((one) => one.key === key)
  if (row === undefined) throw new Error(`거래 줄이 없다: ${key}`)
  return row
}

/** 거래 내역 한 장. `data` 가 `null` 이면 불러오는 중이고, `opened` 는 상세 창을 연 줄이다. `failed` 면 목록 대신 실패를 보인다 */
function TradesPage({
  theme,
  data,
  opened,
  failed = false,
}: {
  readonly theme: WebTheme
  readonly data: TradeHistoryData | null
  readonly opened?: TradeRow
  readonly failed?: boolean
}): React.JSX.Element {
  const faq = useFaqSheet('trade-history')
  return (
    <WebPage pathname="/cashbook/trades" theme={theme}>
      <TradeHistoryBody
        faq={faq}
        caption={formatFetchedAt(FETCHED_AT)}
        side={FILTER.side}
        onSelectSide={noop}
        filters={(place) => (
          <TradeFilterCard
            place={place}
            from={FILTER.from}
            to={FILTER.to}
            todayDateKey={TODAY}
            floorDateKey={data?.floorDateKey ?? FILTER.from}
            onChangeFrom={noop}
            onChangeTo={noop}
            ownerOptions={ownerOptionsOf(data)}
            owner={ALL_OWNERS}
            onSelectOwner={noop}
            query={FILTER.query}
            onChangeQuery={noop}
          />
        )}
        sections={data === null ? null : tradeSectionsOf(filterTradeRows(data.rows, FILTER), TODAY)}
        onOpenRow={noop}
        failed={failed ? <FailedNotice title="거래 내역을 불러오지 못했습니다" onRetry={noop} /> : undefined}
      />
      {opened === undefined ? null : <Detail row={opened} />}
    </WebPage>
  )
}

/** 줄을 눌러 연 상세 창 */
function Detail({ row }: { readonly row: TradeRow }): React.JSX.Element {
  return <TradeDetailModal row={row} todayDateKey={TODAY} onGoToTrade={noop} onClose={noop} />
}

/** 상세 창을 여는 줄. 보스 드롭 판매와 아이템 구매다 */
const RING_KEY = `drop:${RING_SOLD.drop.dropRecordId}`
const GLOVES_KEY = GLOVES_BUY.record.id

/** `Web/Modal` 의 거래 내역 섹션 칸. 높이는 그린 창을 잰 값이다 */
const MODALS: readonly Scene[] = [
  windowScene('TradeDetailModal · 웹 · 상세 · 보스 드롭 판매', 480, 505, () => <Detail row={tradeRow(RING_KEY)} />),
  windowScene('TradeDetailModal · 웹 · 상세 · 아이템 구매', 480, 513, () => <Detail row={tradeRow(GLOVES_KEY)} />),
]

/** 페이지 한 장. 높이는 브라우저에 그린 페이지의 높이다 */
function pageScene(name: string, height: number, data: TradeHistoryData | null, failed?: boolean): Scene {
  return { name, width: PAGE_WIDTH, height, render: (theme) => <TradesPage theme={theme} data={data} failed={failed} /> }
}

/** 상세 창이 뜬 장면. 페이지를 화면 한 장으로 자르고 그 위에 창을 띄운다 */
function detailScene(name: string, key: string): Scene {
  return { name, width: PAGE_WIDTH, height: VIEWPORT_HEIGHT, render: (theme) => <TradesPage theme={theme} data={TRADE_DATA} opened={tradeRow(key)} /> }
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

export const page: CanvasPage = {
  name: 'Web/거래 내역',
  rows: [
    [board('web-trades-list', '거래 내역 · 목록', [pageScene('8월 26일 ~ 11월 26일 · 전체', 1430, TRADE_DATA)])],
    [board('web-trades-detail-drop', '거래 내역 · 상세 · 보스 드롭 판매', [detailScene('리스트레인트 링 Lv.4', RING_KEY)])],
    [board('web-trades-detail-buy', '거래 내역 · 상세 · 아이템 구매', [detailScene('아케인셰이드 아처글러브', GLOVES_KEY)])],
    [board('web-trades-loading', '거래 내역 · 불러오는 중', [pageScene('불러오는 중', 810, null)])],
    [board('web-trades-failed', '거래 내역 · 불러오기 실패', [pageScene('불러오지 못했을 때', 810, null, true)])],
    [board('web-trades-empty', '거래 내역 · 기록 없음', [pageScene('기록 없음', 810, { ...TRADE_DATA, rows: [], owners: [] })])],
    [
      board('web-trades-narrow', '거래 내역 · 좁음 · 중간 폭', [
        narrowScene('phone', '좁은 폭 390', (theme) => <TradesPage theme={theme} data={TRADE_DATA} />, { height: 1730 }),
        narrowScene('mid', '중간 폭 820 · 필터가 왼쪽', (theme) => <TradesPage theme={theme} data={TRADE_DATA} />, { height: 1484 }),
        narrowScene('mid', '중간 폭 600 · 필터가 위', (theme) => <TradesPage theme={theme} data={TRADE_DATA} />, { width: 600, height: 1702 }),
      ]),
    ],
  ],
  modals: MODALS,
}
