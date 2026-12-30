// 웹 거래 내역 페이지. 줄 · 필터 · 상세의 값은 앱과 같은 core `trade-history` 가 내고(그쪽 시험은 core `rows.spec` · `detail.spec`), 여기서는
// 웹이 정한 배치를 본다. 제목 줄의 세그먼트, 왼쪽 필터 카드, 날짜 제목 아래의 줄, 불러오는 중과 빈 목록, 480 상세 창이다.
import type { ManualDayRecord } from '@maple-routine/core/features/cashbook/records'
import { tradeRowsOf, tradeSectionsOf, type TradeRow } from '@maple-routine/core/features/trade-history/rows'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { TradeHistoryBody } from '../../templates/TradeHistoryBody'
import { TradeDetailModal } from '../TradeDetailModal'
import { TradeFilterCard, type TradeFilterPlace } from '../TradeFilterCard'

const noop = () => {}
const html = (element: ReactElement) => renderToStaticMarkup(element)
const TODAY = '2026-11-14'

const income = (over: Partial<IncomeRecord> & Pick<IncomeRecord, 'id' | 'category'>): ManualDayRecord => ({
  kind: 'income',
  characterName: '단풍잎',
  record: {
    ocid: 'ocid-maple',
    earnedOn: TODAY,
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
    recordedAt: '2026-11-14T03:00:00Z',
    ...over,
  },
})

const spend = (over: Partial<SpendRecord> & Pick<SpendRecord, 'id' | 'category'>): ManualDayRecord => ({
  kind: 'spend',
  characterName: '단풍잎',
  record: {
    ocid: 'ocid-maple',
    spentOn: TODAY,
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
    recordedAt: '2026-11-14T02:00:00Z',
    ...over,
  },
})

const 판매 = income({
  id: 'sale',
  category: 'item_sale',
  itemKey: 'spell_trace',
  itemKind: 'etc',
  quantity: 3000,
  mesoAmount: 99_750_000,
  saleFeeMeso: 5_250_000,
  saleFeePercent: 5,
  memo: '작업장 남은 흔적 정리',
})
const 구매 = spend({ id: 'buy', category: 'item_purchase', itemKey: 'dreamy_belt', itemKind: 'equipment', mesoAmount: 3_200_000_000, spentOn: '2026-11-13' })

const rows = tradeRowsOf([판매, 구매], [])
const row = (key: string): TradeRow => rows.find((each) => each.key === key)!

const filters = (place: TradeFilterPlace) => (
  <TradeFilterCard
    place={place}
    from="2026-08-14"
    to={TODAY}
    todayDateKey={TODAY}
    floorDateKey="2025-04-24"
    onChangeFrom={noop}
    onChangeTo={noop}
    ownerOptions={[{ value: 'all', label: '전체' }]}
    owner="all"
    onSelectOwner={noop}
    query=""
    onChangeQuery={noop}
  />
)

function body(sections: ReturnType<typeof tradeSectionsOf> | null): string {
  return html(<TradeHistoryBody faq={null} caption="12:34:56 기준" side="all" onSelectSide={noop} filters={filters} sections={sections} onOpenRow={noop} />)
}

describe('거래 내역 페이지', () => {
  it('기록을 받지 못하면 불러오는 중 대신 실패 안내가 선다', () => {
    const markup = html(
      <TradeHistoryBody faq={null} caption="" side="all" onSelectSide={noop} filters={filters} failed={<p>실패 안내</p>} sections={null} onOpenRow={noop} />,
    )
    expect(markup).toContain('실패 안내')
    expect(markup).not.toContain('불러오고 있어요')
  })

  // 앱과 같은 네 필터다. 기간 알약은 요일 없이, 캐릭터는 `전체` 로 연다.
  it('제목 줄 오른쪽에 판매 · 구매 세그먼트가 서고, 필터 카드에 요일 없는 기간 알약 · 캐릭터 · 검색 칸이 선다', () => {
    const markup = body(tradeSectionsOf(rows, TODAY))
    expect(markup).toContain('>거래 내역<')
    expect(markup).toMatch(/role="radiogroup" aria-label="판매 · 구매"[\s\S]*?aria-checked="true"[^>]*>전체</)
    expect(markup).toMatch(/aria-label="시작일 고르기"[\s\S]*?>8월 14일</)
    expect(markup).toMatch(/aria-label="끝일 고르기"[\s\S]*?>11월 14일</)
    expect(markup).toMatch(/aria-label="캐릭터 고르기"[\s\S]*?>전체</)
    expect(markup).toMatch(/<input[^>]*placeholder="아이템 검색"/)
  })

  // 날짜 제목 아래에 그날 줄이 모인다. 줄의 판매 · 구매는 수입 · 지출 색이고, 메모는 줄 안 칸에 본문 전체가 선다.
  it('날짜 제목 아래에 판매 · 구매 줄이 서고, 줄은 이름 · 개수 · 경로와 캐릭터 · 금액 · 메모를 든다', () => {
    const markup = body(tradeSectionsOf(rows, TODAY))
    expect(markup).toMatch(/>11월 14일 \(토\)<[\s\S]*?aria-label="판매 주문의 흔적 3,000개 아이템 판매 · 단풍잎 \+9,975만 메모 있음"/)
    expect(markup).toMatch(/>11월 13일 \(금\)<[\s\S]*?aria-label="구매 몽환의 벨트 아이템 구매 · 단풍잎 −32억"/)
    expect(markup).toMatch(/text-rise[^"]*">판매</)
    expect(markup).toMatch(/text-fall[^"]*">구매</)
    expect(markup).toContain('>작업장 남은 흔적 정리<')
    expect(markup).not.toContain('아직 기록이 없어요')
  })

  // 읽기 전에 빈 문구를 보이면 기록이 없는 것으로 읽힌다. 필터 카드는 그대로 선다.
  it('읽기 전에는 빈 문구 없이 도는 원이 서고, 읽고 나서 줄이 없으면 빈 문구가 선다', () => {
    const loading = body(null)
    expect(loading).toContain('불러오고 있어요')
    expect(loading).not.toContain('아직 기록이 없어요')
    expect(loading).toContain('placeholder="아이템 검색"')
    expect(body([])).toContain('아직 기록이 없어요')
  })

  // 읽기 전용이라 날짜를 바꿀 수 없다. 알약은 누를 수 없고 화살표가 없으며 요일이 붙는다.
  it('상세 창은 기록 이름 · 누를 수 없는 날짜 알약 · 아이템 블록 · 금액 칸 · 큰 숫자 · 메모 · 거래로 이동을 앱 시트와 같은 차례로 세운다', () => {
    const markup = html(<TradeDetailModal row={row('sale')} todayDateKey={TODAY} onGoToTrade={noop} onClose={noop} />)
    expect(markup).toMatch(/>아이템 판매<[\s\S]*?aria-label="거래한 날 11월 14일 \(토\)"/)
    expect(markup).not.toMatch(/<button[^>]*aria-label="거래한 날/)
    expect(markup).toMatch(/>주문의 흔적<[\s\S]*?>3,000개<[\s\S]*?>캐릭터<[\s\S]*?>단풍잎</)
    expect(markup).toMatch(/>단가<[\s\S]*?>35,000<[\s\S]*?>메소<[\s\S]*?>수수료<[\s\S]*?>5%</)
    expect(markup).toMatch(/9975<span class="text-lg">만<\/span>[\s\S]*?>작업장 남은 흔적 정리<[\s\S]*?>거래로 이동</)
    expect(markup).toMatch(/aria-label="닫기"/)
  })
})
