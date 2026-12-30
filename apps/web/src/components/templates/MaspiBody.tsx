import { TOOL_CARDS } from '@maple-routine/core/constants/tool-cards'
import { formatBasisDate, MARKET_EMPTY_TITLE, MARKET_PERIODS, sliceSeries, type MarketPeriod } from '@maple-routine/core/features/market/format'
import { MARKET_KINDS, type MarketBoard } from '@maple-routine/core/features/market/use-market-board'
import type { MarketEntry, MarketItemResponse, MaspiResponse } from '@maple-routine/core/server/market'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { ChartLine } from 'lucide-react'

import { useFrame } from '../../frame/use-frame'
import { useElementWidth } from '../../lib/use-element-width'
import { EmptyState } from '../molecules/EmptyState'
import { LoadingState } from '../molecules/LoadingState'
import { Segment } from '../molecules/Segment'
import { MarketChart } from '../organisms/MarketChart'
import { MarketFactsCard, MarketItemHead, MarketRow, MaspiIndexCard } from '../organisms/MaspiCards'
import { PageTitleRow } from '../organisms/PageTitleRow'

const LOADING_MESSAGE = '불러오고 있어요'

/**
 * 두 열이 서는 가장 좁은 본문 폭. 목록 열 320 · 사이 16 · 상세 열 315 이고, 본문 양옆 24 를 더하면 창 폭 699 다. 상세 열이 더 좁으면 기간
 * 세그먼트가 그래프 카드에 들지 않는다
 */
const TWO_COLUMN_MIN_BODY = 651
/** 본문 폭을 재기 전의 폭. 넓은 폭 본문이다 */
const WIDE_BODY = 1200

/**
 * 오른쪽 상세에 띄울 아이템. 고른 아이템이 목록에 있으면 그것이고, 고르기 전이거나 장비 · 소비를 바꿔 목록에 없으면 첫 줄이다.
 * 목록을 받기 전이거나 비었으면 `null` 이다.
 *
 * @example const selectedKey = shownItemKey(board.entries, picked)
 */
export function shownItemKey(entries: readonly MarketEntry[] | undefined, picked: string | null): string | null {
  if (entries === undefined || entries.length === 0) return null
  return entries.some((entry) => entry.itemKey === picked) ? picked : entries[0].itemKey
}

/**
 * MASPI 의 본문. 제목 줄 아래 왼쪽 400 목록 열(지수 카드 · 장비와 소비 · 아이템 줄)과 오른쪽 상세 열이다. 앱은 줄을 누르면 상세 화면을
 * 밀지만, 웹은 목록을 옆에 둔 채 상세를 바꾼다. 중간 폭은 목록 열이 320 이다.
 *
 * 좁은 폭과, 상세 열이 315 보다 좁아지는 중간 폭은 목록만 둔다. 줄을 누르면 `onOpenDetail` 을 부르고, `detailOpen` 이면 목록 대신 고른
 * 아이템의 상세 페이지를 그린다. 제목 줄 앞의 ← 가 `onBackToList` 를 부른다. 앱처럼 상세가 한 화면을 쓴다.
 *
 * @example <MaspiBody faq={faq} maspi={maspi} board={board} selectedKey={key} onSelect={select} onOpenDetail={open} detailOpen={opened} onBackToList={back} detail={detail} period={period} onPeriod={setPeriod} />
 */
export function MaspiBody({
  faq,
  maspi,
  board,
  selectedKey,
  onSelect,
  onOpenDetail,
  detailOpen,
  onBackToList,
  detail,
  period,
  onPeriod,
}: {
  readonly faq: FaqSheetContent | null
  readonly maspi: MaspiResponse | undefined
  readonly board: MarketBoard
  /** 오른쪽 상세의 아이템. `shownItemKey` 가 낸다 */
  readonly selectedKey: string | null
  /** 두 열일 때 줄을 누르면 */
  readonly onSelect: (itemKey: string) => void
  /** 목록만 둘 때 줄을 누르면 */
  readonly onOpenDetail: (itemKey: string) => void
  /** 상세 페이지를 열었는가. 두 열이면 보지 않는다 */
  readonly detailOpen: boolean
  readonly onBackToList: () => void
  /** 고른 아이템의 시세. `undefined` 는 받는 중, `null` 은 신뢰 시세가 없다 */
  readonly detail: MarketItemResponse | null | undefined
  readonly period: MarketPeriod
  readonly onPeriod: (period: MarketPeriod) => void
}) {
  const frame = useFrame()
  const [body, bodyWidth] = useElementWidth<HTMLDivElement>(WIDE_BODY)
  const listOnly = frame === 'phone' || (frame === 'mid' && bodyWidth < TWO_COLUMN_MIN_BODY)
  const detailPage = listOnly && detailOpen
  const { entries } = board
  const detailContent =
    entries === undefined ? (
      <LoadingState message={LOADING_MESSAGE} size="page" />
    ) : selectedKey === null ? null : (
      <>
        <MarketItemHead itemKey={selectedKey} market={detail ?? null} />
        {detail === undefined ? (
          <LoadingState message={LOADING_MESSAGE} size="page" />
        ) : detail === null ? (
          <EmptyState icon={ChartLine} title={MARKET_EMPTY_TITLE} radius={14} />
        ) : (
          <>
            <section aria-label="시세 그래프" className="flex flex-col gap-2.5 rounded-[14px] bg-panel p-3.5">
              <Segment label="기간" size="card" fill options={MARKET_PERIODS} selected={period} onSelect={onPeriod} />
              <MarketChart series={sliceSeries(detail.series, period)} />
            </section>
            <MarketFactsCard market={detail} />
          </>
        )}
      </>
    )

  return (
    <div ref={body} className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow
        title={TOOL_CARDS.maspi.name}
        faq={faq}
        onBack={detailPage ? onBackToList : undefined}
        badge={<span className="shrink-0 rounded-full bg-accent-soft px-2 py-[3px] text-chip-sm font-semibold text-accent-ink">beta</span>}
        caption={formatBasisDate(board.date ?? maspi?.date ?? null)}
      />
      {detailPage ? (
        <div className="flex flex-col gap-3.5">{detailContent}</div>
      ) : (
        <div className="flex items-start gap-4">
          <div className={`flex shrink-0 flex-col gap-3 phone:w-full ${listOnly ? 'w-full' : 'w-[400px] mid:w-[320px]'}`}>
            <MaspiIndexCard maspi={maspi} />
            <div className="flex h-[25px] items-center px-0.5">
              <Segment label="시세 종류" size="card" options={MARKET_KINDS} selected={board.kind} onSelect={board.selectKind} />
            </div>
            {entries === undefined ? (
              <LoadingState message={LOADING_MESSAGE} />
            ) : entries.length === 0 ? (
              <EmptyState icon={ChartLine} title={MARKET_EMPTY_TITLE} radius={14} />
            ) : (
              <div className="flex flex-col gap-1.5">
                {entries.map((entry) => (
                  <MarketRow key={entry.itemKey} entry={entry} selected={entry.itemKey === selectedKey} onSelect={listOnly ? onOpenDetail : onSelect} />
                ))}
              </div>
            )}
          </div>
          {listOnly ? null : <div className="flex min-w-0 flex-1 flex-col gap-3.5 phone:hidden">{detailContent}</div>}
        </div>
      )}
    </div>
  )
}
