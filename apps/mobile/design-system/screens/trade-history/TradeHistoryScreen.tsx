/**
 * 거래 내역의 브라우저 판. 머리의 전체 · 판매 · 구매 세그먼트, 기간 · 캐릭터 · 아이템 검색 필터 카드, 날짜 제목 아래 거래 줄을 그린 멈춘 장면
 *
 * 앱은 줄을 쿼리 캐시에서 읽고 고른 필터를 상태에 든다. 브라우저 판은 읽은 값을 장면 값(`TradeHistoryScene`)으로 받고, 페이지를 처음 연
 * 필터(오늘까지 3개월 · 전체)로 그린다. 줄을 거르고 날짜로 묶는 것은 앱과 같은 core 함수다. 기간 알약은 달력이 닫힌 모양이고, 상세 시트가 열린
 * 장면은 장면 값이 고른 줄로 시트를 띄운다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { TradeHistoryData } from '@maple-routine/core/features/trade-history/load'
import {
  defaultTradePeriod,
  filterTradeRows,
  tradeDateLabel,
  tradeOwnerLineOf,
  tradeSectionsOf,
  type TradeFilter,
  type TradeOwnerOption,
  type TradeRow,
} from '@maple-routine/core/features/trade-history/rows'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

import { characterDecorOf } from '../../../src/app/cashbook/character-options'
import { FILTER_TOP_GAP_PX, sideFilterWidthPx } from '../../../src/app/trade-history/filter-column'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { DESIGN_TOP_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { CalendarIcon, ChevronRightIcon, ProfitIcon, ShoppingCartIcon, StickyNoteIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { ErrorState } from '../../parts/molecules/ErrorState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { SearchField } from '../../parts/molecules/SearchField'
import { Segment } from '../../parts/molecules/Segment'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SelectRow } from '../cashbook/sheet-fields'
import { TradeDetailSheet } from './TradeDetailSheet'

type Side = TradeFilter['side']

const SIDES: readonly Side[] = ['all', 'sale', 'purchase']
const SIDE_LABELS: Record<Side, string> = { all: '전체', sale: '판매', purchase: '구매' }

/** 캐릭터 칸의 `전체` 값. 보기 값은 `ownerKeyOf` 의 모양이라 겹치지 않는다 */
const ALL_OWNERS = 'all'

/** 캐릭터 칸의 월드 엠블럼을 찾을 캐릭터 */
type DecorCharacters = ReadonlyArray<{ readonly ocid: string; readonly worldKey: string | null }>

/** 거래 내역 한 장면의 값 */
export interface TradeHistoryScene {
  /** 읽은 줄 · 캐릭터 보기 · 고를 수 있는 첫날. `null` 이면 아직 못 읽은 장면 */
  readonly data: TradeHistoryData | null
  /** 기록을 받지 못한 장면. 목록 대신 실패를 보인다 */
  readonly failed?: boolean
  /** 가계부 시트와 같은 캐릭터 목록 */
  readonly characters: DecorCharacters
  /** 상세 시트를 연 줄의 key. 없으면 시트가 닫힌 장면 */
  readonly openedKey?: string
}

function noop(): void {}

/** 페이지를 처음 연 필터. 오늘까지 3개월 · 판매와 구매 · 모든 주인 · 빈 검색어 */
function initialFilter(todayDateKey: string): TradeFilter {
  return { ...defaultTradePeriod(todayDateKey), side: 'all', owner: null, query: '' }
}

/**
 * 목록의 한 줄. 판매 · 구매 글자가 맨 왼쪽, 그림은 이름 바로 앞, 캐릭터와 금액은 둘째 줄, 메모는 그 아래 칸. 앱은 이 줄을 화면 안에 그려서,
 * 부품 섹션이 그리게 따로 내보낸다
 * @example <TradeRowCard row={row} onPress={noop} />
 */
export function TradeRowCard(props: { readonly row: TradeRow; readonly onPress: () => void }): React.JSX.Element {
  const { row } = props
  const sale = row.side === 'sale'
  const ink = sale ? 'text-rise-ink' : 'text-fall-ink'
  const Fallback = sale ? ProfitIcon : ShoppingCartIcon
  return (
    <Pressable
      testID={`trade-row-${row.key}`}
      role="button"
      aria-label={`${SIDE_LABELS[row.side]} ${row.name}${row.quantity === null ? '' : ` ${row.quantity}`} ${tradeOwnerLineOf(row)} ${row.amountText}${row.memo === null ? '' : ' 메모 있음'}`}
      onPress={props.onPress}
      className="flex-row items-start gap-2.5 rounded-[14px] bg-surface py-3 pl-3 pr-2.5"
    >
      <Text testID={`trade-row-side-${row.key}`} className={`mt-[3.5px] shrink-0 text-xs font-semibold ${ink}`}>
        {SIDE_LABELS[row.side]}
      </Text>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center">
          {row.icon === null ? (
            <View className={`mr-1.5 h-6 w-6 items-center justify-center rounded-full ${sale ? 'bg-rise-tint' : 'bg-fall-tint'}`}>
              <Fallback className={`h-3.5 w-3.5 ${ink}`} strokeWidth={2} aria-hidden />
            </View>
          ) : (
            <img src={imageUri(row.icon)} alt="" aria-hidden className="mr-1.5 h-6 w-6" style={{ flexShrink: 0, objectFit: 'contain' }} />
          )}
          <Text numberOfLines={1} testID={`trade-row-name-${row.key}`} className="shrink text-sm font-semibold text-text">
            {row.name}
          </Text>
          {row.quantity !== null && (
            <Text testID={`trade-row-quantity-${row.key}`} className="ml-1 shrink-0 text-sm font-semibold text-text" style={TABULAR_NUMS}>
              {row.quantity}
            </Text>
          )}
        </View>
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} testID={`trade-row-owner-${row.key}`} className="flex-1 text-xs text-text-muted">
            {tradeOwnerLineOf(row)}
          </Text>
          <Text className={`shrink-0 text-sm font-bold ${ink}`} style={TABULAR_NUMS}>
            {row.amountText}
          </Text>
        </View>
        {row.memo !== null && (
          <View testID={`trade-row-memo-${row.key}`} className="mt-2 flex-row items-start gap-2 rounded-[10px] bg-card-inset px-2.5 py-2">
            <StickyNoteIcon className="mt-[3px] h-[11px] w-[11px] text-text-muted" strokeWidth={2} aria-hidden />
            <Text className="flex-1 text-xs text-text">{row.memo}</Text>
          </View>
        )}
      </View>
      <ChevronRightIcon className="mt-1 h-4 w-4 text-text-disabled" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

/** 기간 칸의 날짜 알약 하나. 달력이 닫힌 모양 */
function PeriodDate(props: { dateKey: string; todayDateKey: string; label: string; testID: string }): React.JSX.Element {
  return (
    <DateSelect
      dateKey={props.dateKey}
      label={props.label}
      text={tradeDateLabel(props.dateKey, props.todayDateKey, false)}
      testID={props.testID}
      onPress={noop}
    />
  )
}

/**
 * 기간 · 캐릭터 · 아이템 검색 필터 카드. 앱은 이 카드를 화면 안에 그려서, 부품 섹션이 그리게 따로 내보낸다
 * @example <TradeFilterCard filter={filter} todayDateKey="2026-11-26" owners={data.owners} characters={characters} />
 */
export function TradeFilterCard(props: {
  readonly filter: TradeFilter
  readonly todayDateKey: string
  readonly owners: readonly TradeOwnerOption[]
  readonly characters: DecorCharacters
}): React.JSX.Element {
  const { filter, todayDateKey } = props
  const layout = useDesignLayout()
  const decorOfCharacter = characterDecorOf(props.characters)
  return (
    <View testID="trade-history-filters" className="gap-1 rounded-[14px] bg-surface p-1.5">
      <View className="min-h-11 flex-row items-center gap-3 rounded-[10px] bg-card-inset px-3 py-2">
        <Text className="shrink-0 text-xs text-text-muted">기간</Text>
        <View className={`flex-1 flex-row items-center justify-end gap-1.5${layout.kind === 'mid' && sideFilterWidthPx(layout) !== null ? ' flex-wrap' : ''}`}>
          <PeriodDate dateKey={filter.from} todayDateKey={todayDateKey} label="시작일" testID="trade-history-from" />
          <Text className="text-xs text-text-muted">~</Text>
          <PeriodDate dateKey={filter.to} todayDateKey={todayDateKey} label="끝일" testID="trade-history-to" />
        </View>
      </View>
      <SelectRow
        testID="trade-history-owner"
        label="캐릭터"
        placeholder="전체"
        options={[{ value: ALL_OWNERS, label: '전체' }, ...props.owners]}
        selected={filter.owner ?? ALL_OWNERS}
        onSelect={noop}
        decorOf={(value) => (value.startsWith('character:') ? decorOfCharacter(value.slice('character:'.length)) : null)}
      />
      <SearchField testID="trade-history-search" placeholder="아이템 검색" value={filter.query} onChange={noop} />
    </View>
  )
}

/**
 * 날짜 묶음의 제목. 앱은 이 제목을 화면 안에 그려서, 부품 섹션이 그리게 따로 내보낸다
 * @example <TradeDayHeader title="11월 26일 (목)" />
 */
export function TradeDayHeader(props: { readonly title: string }): React.JSX.Element {
  return <Text className="px-1 text-sm font-bold text-text">{props.title}</Text>
}

export function TradeHistoryScreen(props: { readonly scene: TradeHistoryScene; readonly fetchedAt: string | null }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('trade-history')
  const todayDateKey = getCurrentKstDateKey(new Date(useSceneNow()))
  const filter = initialFilter(todayDateKey)
  const sections = scene.data === null ? [] : tradeSectionsOf(filterTradeRows(scene.data.rows, filter), todayDateKey)
  const sideWidthPx = sideFilterWidthPx(useDesignLayout())
  const opened = scene.data?.rows.find((row) => row.key === scene.openedKey) ?? null

  const filters = (
    <TradeFilterCard filter={filter} todayDateKey={todayDateKey} owners={scene.data?.owners ?? []} characters={scene.characters} />
  )
  const list = (
    <>
      {scene.failed === true && (
        <ErrorState title="거래 내역을 불러오지 못했습니다" description="네트워크 상태를 확인해주세요" action={{ label: '다시 시도', onClick: noop }} />
      )}
      {scene.data === null && scene.failed !== true && <LoadingState size="page" message="불러오고 있어요" />}
      {scene.data !== null && sections.length === 0 && <EmptyState icon={CalendarIcon} title="아직 기록이 없어요" />}

      {sections.map((section) => (
        <View key={section.dateKey} testID={`trade-history-day-${section.dateKey}`} className="gap-2">
          <TradeDayHeader title={section.title} />
          <View className="gap-1.5">
            {section.rows.map((row) => (
              <TradeRowCard key={row.key} row={row} onPress={noop} />
            ))}
          </View>
        </View>
      ))}
    </>
  )

  return (
    <View testID="screen-TradeHistory" className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow
              fetchedAt={props.fetchedAt}
              className="gap-2"
              trailing={
                <Segment
                  size="lg"
                  className="self-start"
                  options={SIDES}
                  selected={filter.side}
                  onSelect={noop}
                  labelOf={(side) => SIDE_LABELS[side]}
                />
              }
            >
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">거래 내역</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        {sideWidthPx === null ? (
          <View className="gap-4 px-4 pb-4">
            {filters}
            {list}
          </View>
        ) : (
          <View className="flex-row items-start gap-2.5 px-4 pb-4">
            {/* 앱은 스크롤 위치를 읽어 필터를 내린다. 브라우저에서는 `sticky` 가 같은 일을 한다 */}
            <View style={{ position: 'sticky', top: DESIGN_TOP_SAFE_AREA_PX + FILTER_TOP_GAP_PX, width: sideWidthPx, flexShrink: 0 }}>{filters}</View>
            <View className="min-w-0 flex-1 gap-4">{list}</View>
          </View>
        )}
      </ScreenScroll>

      {opened !== null && <TradeDetailSheet row={opened} todayDateKey={todayDateKey} onGoToTrade={noop} onClose={noop} />}
    </View>
  )
}
