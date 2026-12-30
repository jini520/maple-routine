'use client'

import { marketItemFace } from '@maple-routine/core/features/market/catalog'
import {
  formatChangePct,
  formatIndex,
  formatIndexSigned,
  formatMarketRange,
  MARKET_GRADE_LABELS,
  toneOf,
  trendOf,
} from '@maple-routine/core/features/market/format'
import { getAssetImage } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import type { MarketEntry, MarketItemResponse, MaspiResponse } from '@maple-routine/core/server/market'

import { imageSrc } from '../../lib/image-ref'
import { TONE_CHIP, TONE_TEXT } from '../../lib/market-tone'
import { useElementWidth } from '../../lib/use-element-width'
import { SparkLine } from '../atoms/SparkLine'
import { InsetRow } from '../molecules/InsetRow'

/** MASPI 카드 꺾은선의 처음 폭. 넓은 폭 목록 열 400 에서 카드 안쪽 14 씩을 뺀 값이고, 붙은 뒤에는 카드 안쪽 폭을 재서 그린다 */
const INDEX_SPARK_WIDTH = 372

/**
 * 아이템 그림 32. 그림이 없으면 자리만 지켜 이름의 시작점이 줄마다 갈리지 않게 한다. 원본 비율 그대로 담는다.
 *
 * @example <MarketItemIcon iconAssetId={face.iconAssetId} />
 */
export function MarketItemIcon({ iconAssetId }: { readonly iconAssetId: string | null }) {
  const icon = getAssetImage(iconAssetId)
  return icon === null ? (
    <span aria-hidden="true" className="size-8 shrink-0" />
  ) : (
    <img src={imageSrc(icon)} alt="" className="size-8 shrink-0 object-contain" />
  )
}

/**
 * 목록 열 맨 위의 지수 카드. 앱의 MASPI 카드와 같이 `MASPI` 라벨, 큰 종가와 전일 대비, 폭 전체의 최근 30일 꺾은선 · 옅은 채움 · 끝 점이다.
 * 꺾은선 색은 30일 흐름, 전일 대비 색은 그날 등락이라 두 색이 엇갈리는 날이 있다. 값이 없으면 `0.00` 과 평평한 회색 선이다.
 * 꺾은선은 카드 안쪽 폭으로 그린다. 목록 열은 좁음 · 중간 폭에서 400 보다 좁다. 구운 HTML 은 처음 폭으로 그려 좁은 카드를 넘으므로, 재기
 * 전까지 넘는 끝을 자른다.
 *
 * @example <MaspiIndexCard maspi={useMaspi()} />
 */
export function MaspiIndexCard({ maspi }: { readonly maspi: MaspiResponse | undefined }) {
  const values = maspi?.series.map((point) => point.value) ?? []
  const change = maspi?.change ?? null
  const [sparkRef, sparkWidth] = useElementWidth<HTMLSpanElement>(INDEX_SPARK_WIDTH)
  return (
    <section aria-label="MASPI 지수" className="flex flex-col rounded-[14px] bg-panel px-3.5 pt-3 pb-3.5">
      <span className="text-11 font-bold text-text-muted">MASPI</span>
      <span className="flex items-baseline gap-2 tabular-nums">
        <span className="text-2xl font-bold text-text">{formatIndex(maspi?.close ?? null)}</span>
        <span className={`text-sm font-bold ${TONE_TEXT[toneOf(change)]}`}>{formatIndexSigned(change)}</span>
      </span>
      <span ref={sparkRef} className="overflow-hidden pt-2.5">
        <SparkLine
          values={values}
          width={sparkWidth}
          height={48}
          strokeWidth={2}
          inset={5}
          fillOpacity={0.12}
          endDotRadius={3}
          className={TONE_TEXT[trendOf(values)]}
        />
      </span>
    </section>
  )
}

/**
 * 목록의 아이템 줄. 그림 · 이름 · 기준가와 전일 대비 · 범위, 오른쪽에 최근 30일 작은 꺾은선이다. 누르면 오른쪽 상세가 이 아이템으로 바뀌고,
 * 고른 줄은 `accent-soft` 판이다.
 *
 * @example <MarketRow entry={entry} selected={entry.itemKey === selectedKey} onSelect={onSelect} />
 */
export function MarketRow({
  entry,
  selected,
  onSelect,
}: {
  readonly entry: MarketEntry
  readonly selected: boolean
  readonly onSelect: (itemKey: string) => void
}) {
  const face = marketItemFace(entry.itemKey)
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(entry.itemKey)}
      className={`flex h-[81px] w-full items-center gap-2.5 rounded-[14px] py-3 pr-2.5 pl-3 text-left ${selected ? 'bg-accent-soft' : 'bg-panel hover:bg-field'}`}
    >
      <MarketItemIcon iconAssetId={face.iconAssetId} />
      <span className="flex min-w-0 flex-1 flex-col tabular-nums">
        <span className="truncate text-sm font-bold text-text">{face.name}</span>
        <span className="flex items-baseline gap-1.5">
          <span className="text-sm font-bold text-text">{formatMesoUnits(entry.price)}</span>
          <span className={`text-xs font-bold ${TONE_TEXT[toneOf(entry.changePct)]}`}>{formatChangePct(entry.changePct)}</span>
        </span>
        <span className="text-xs text-text-muted">{`범위 ${formatMarketRange(entry.low, entry.high)}`}</span>
      </span>
      <SparkLine values={entry.spark} width={64} height={32} inset={3} className={TONE_TEXT[trendOf(entry.spark)]} />
    </button>
  )
}

/**
 * 상세 열 맨 위의 아이템 머리. 그림 · 이름, 큰 기준가, `전일 대비` 칩이다. 시세를 받기 전이나 없으면 그림 · 이름만 선다.
 *
 * @example <MarketItemHead itemKey={selectedKey} market={detail ?? null} />
 */
export function MarketItemHead({ itemKey, market }: { readonly itemKey: string; readonly market: MarketItemResponse | null }) {
  const face = marketItemFace(itemKey)
  return (
    <div className="flex flex-col gap-1.5 px-0.5 pt-1">
      <div className="flex items-center gap-2">
        <MarketItemIcon iconAssetId={face.iconAssetId} />
        <h2 className="min-w-0 flex-1 truncate text-base font-bold text-text">{face.name}</h2>
      </div>
      {market === null ? null : (
        <>
          <p className="text-2xl font-bold text-text tabular-nums">{formatMesoUnits(market.price)}</p>
          <span className={`self-start rounded-full px-2 py-[3px] text-chip font-semibold tabular-nums ${TONE_CHIP[toneOf(market.changePct)]}`}>
            {`전일 대비 ${formatChangePct(market.changePct)}`}
          </span>
        </>
      )}
    </div>
  )
}

/**
 * 상세 열 맨 아래의 `범위` · `거래` 칸. 범위는 마지막 날의 범위이고 거래는 `많음` · `보통` · `적음` 이다.
 *
 * @example <MarketFactsCard market={detail} />
 */
export function MarketFactsCard({ market }: { readonly market: MarketItemResponse }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] bg-panel p-1.5">
      <InsetRow label="범위" value={formatMarketRange(market.low, market.high)} valueClassName="font-bold text-text tabular-nums" />
      <InsetRow label="거래" value={MARKET_GRADE_LABELS[market.grade]} valueClassName="font-bold text-text" />
    </div>
  )
}
