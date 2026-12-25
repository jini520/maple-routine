/**
 * 앱 화면 캔버스의 `App/통계` 페이지. 값은 데모 장부이고, 이번 주(11월 26일 주)와 이번 달(11월)을 그린다
 */
import type { ReactNode } from 'react'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { bossTotalsBetween, characterTotalsBetween, huntTotalsBetween, totalsBetween } from '@maple-routine/core/features/stats/aggregate'
import { characterBarsOf, STATS_VALUE_MODES } from '@maple-routine/core/features/stats/character-bars'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoCompact, formatMesoNet } from '@maple-routine/core/lib/cashbook/meso-compact'
import { CARET_HEIGHT, CARET_OVERLAP, CARET_WIDTH } from '@maple-routine/core/lib/popover-anchor'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'

import { TABULAR_NUMS } from '../../src/constants/style/text-styles'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { DEMO_CHARACTERS } from '../demo'
import { View } from '../native'
import { Text } from '../parts/atoms/Text'
import { Segment } from '../parts/molecules/Segment'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { StatsBossTile } from '../screens/stats/BossSection'
import { CharacterBarRow, PodiumBlock } from '../screens/stats/CharacterSection'
import { HuntRow, ItemIcon } from '../screens/stats/HuntSection'
import { StatsScreen, type StatsScene } from '../screens/stats/StatsScreen'
import { StatsSectionHead, useBoxSize } from '../screens/stats/StatsSection'
import { ChartBubble } from '../screens/stats/TrendSection'
import { ScrollAt, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene } from './layout'
import { FRAGMENT_MOVES, HANDS_LEDGER_DAYS, LEDGER_DAYS, LEDGER_NOW, TODAY } from './ledger'

/** 머리 아래 `기준` 줄의 시각 */
const FETCHED_AT = '2026-11-26T12:34:56'

function noop(): void {}

/** 캐릭터 줄의 전신 그림. 데모 캐릭터 전부다 */
const IMAGES: ReadonlyMap<string, string> = new Map(DEMO_CHARACTERS.map((character) => [`ocid:${character.ocid}`, character.imageUrl]))

const WEEKLY: StatsScene = { cycle: 'weekly', periodKey: TODAY, days: LEDGER_DAYS, moves: FRAGMENT_MOVES, images: IMAGES, cumulativeStart: null }
const MONTHLY: StatsScene = { ...WEEKLY, cycle: 'monthly', periodKey: TODAY.slice(0, 7) }
/** 이번 주 기록이 없는 장부. 지난 기록은 그대로라 추이와 누적이 선다 */
const EMPTY_WEEK: StatsScene = { ...WEEKLY, days: Object.fromEntries(Object.entries(LEDGER_DAYS).filter(([dateKey]) => dateKey < TODAY)) }
/** 오늘 핸즈 사냥이 하나 더 있는 장부. 사냥 수입 카드의 소재 줄 오른쪽에 `핸즈 n시간` 이 선다 */
const HANDS_WEEK: StatsScene = { ...WEEKLY, days: HANDS_LEDGER_DAYS }

/** 장면의 시각 상자. 오늘 · 기간 이름이 화면의 지금으로 선다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={LEDGER_NOW}>{children}</SceneClockContext.Provider>
}

/** 통계 탭 화면 한 장 */
function statsScene(name: string, scene: StatsScene, position: ScrollPosition = 'top'): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Stats">
          <ScrollAt position={position}>
            <StatsScreen scene={scene} fetchedAt={FETCHED_AT} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** 수입 내역 칸을 머리 바로 아래에 세우는 스크롤. Figma 가운데 장면에서 그 칸이 화면 위에서 떨어진 거리다 */
function middleOf(offset: number): ScrollPosition {
  return { testID: 'stats-category-income', offset }
}

/** 부품 하나의 칸. 장면의 시각 상자 안에 그린다 */
function part(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

const WEEK_RANGE = statsRanges('weekly', TODAY)
const WEEK_CHARACTERS = characterBarsOf(characterTotalsBetween(LEDGER_DAYS, WEEK_RANGE.current), '순수익')
const WEEK_HUNT = huntTotalsBetween(LEDGER_DAYS, WEEK_RANGE.current, FRAGMENT_MOVES)
/** 말풍선이 그리는 막대. Figma 부품과 같은 11월 2주차다 */
const BUBBLE_WEEK = WEEK_RANGE.trend[WEEK_RANGE.trend.length - 3]
const BUBBLE_TOTALS = totalsBetween(LEDGER_DAYS, BUBBLE_WEEK)
/** 추이 머리의 평균. 추이 칸이 내는 값과 같은 식이다 */
const TREND_AVERAGE = WEEK_RANGE.trend.reduce((sum, range) => sum + totalsBetween(LEDGER_DAYS, range).netMeso, 0) / WEEK_RANGE.trend.length
/** 단상 금액의 글자 배수. 세 금액 가운데 가장 긴 `+319.4억` 이 블록 폭에 드는 값이다 */
const PODIUM_AMOUNT_SCALE = 0.87

/** 부품 칸의 말풍선. 글자 폭대로 선 말풍선의 가운데에 꼬리를 단다 */
function BubblePart(): React.JSX.Element {
  const [measureRef, size] = useBoxSize()
  return (
    <View className="flex-1">
      <ChartBubble
        testID="stats-part-bubble"
        measureRef={measureRef}
        hidden={size === null}
        left={0}
        top={0}
        caret={{ edge: 'bottom', left: ((size?.width ?? 0) - CARET_WIDTH) / 2 }}
        title={statsPeriodTitle('weekly', BUBBLE_WEEK.periodKey)}
        value={`순수익 ${formatMesoNet(BUBBLE_TOTALS.netMeso)}`}
        fall={BUBBLE_TOTALS.netMeso < 0}
        sub={`수입 ${formatMesoCompact(BUBBLE_TOTALS.incomeMeso)} · 지출 ${formatMesoCompact(BUBBLE_TOTALS.expenseMeso)}`}
      />
    </View>
  )
}

const PARTS_ITEMS: readonly PartItem[] = [
  part('StatsSectionHead', 326, 24, () => (
    <StatsSectionHead title="캐릭터별" trailing={<Segment size="sm" options={STATS_VALUE_MODES} selected="순수익" onSelect={noop} />} />
  )),
  part('StatsSectionHead · 평균', 326, 24, () => (
    <StatsSectionHead
      title="추이"
      aside={<Text className="text-11 text-text-muted" style={TABULAR_NUMS}>{`8주 평균 순수익 ${formatMesoNet(TREND_AVERAGE)}`}</Text>}
      trailing={<Segment size="sm" options={STATS_VALUE_MODES} selected="순수익" onSelect={noop} />}
    />
  )),
  part('CharacterBarRow', 186, 26, () => <CharacterBarRow bar={WEEK_CHARACTERS.bars[0]} tab="순수익" zero={WEEK_CHARACTERS.zero} />),
  ...WEEK_CHARACTERS.podium.slice(0, 3).map((row, rank) =>
    part(`PodiumBlock · ${rank + 1}위`, 42.67, 53, () => (
      <PodiumBlock rank={rank} name={row.name} amount={formatMesoNet(row.netMeso)} fall={row.netMeso < 0} paddingBottom={0} amountScale={PODIUM_AMOUNT_SCALE} />
    )),
  ),
  part('StatsBossTile · 난이도별', 88, 142, () => <StatsBossTile row={bossTotalsBetween(LEDGER_DAYS, WEEK_RANGE.current, 'difficulty')[0]} />),
  part('StatsBossTile · 보스별', 88, 142, () => <StatsBossTile row={bossTotalsBetween(LEDGER_DAYS, WEEK_RANGE.current, 'boss')[0]} />),
  part('ChartBubble', 128, 53 + CARET_HEIGHT - CARET_OVERLAP, () => <BubblePart />),
  part('HuntRow', 326, 42, () => (
    <HuntRow
      icon={<ItemIcon testID="stats-part-fragment" icon={solErdaFragmentIcon()} />}
      valueTestID="stats-part-fragments"
      value={
        <>
          <Text className="text-xs font-normal text-text-muted">조각</Text>
          {` ${WEEK_HUNT.fragments.toLocaleString()}`}
          <Text className="text-xs font-normal text-text-muted">개</Text>
        </>
      }
      noteTestID="stats-part-held"
      note={`보유 조각 ${WEEK_HUNT.heldFragments.toLocaleString()}개`}
      noteHidden={false}
    />
  )),
]

function FaqOf(): React.JSX.Element | null {
  const faq = useFaqSheet('stats')
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 시트 칸의 높이는 브라우저에 그린 시트 높이에 아래 여백 10 을 더한 값이다 */
const LAYER_ITEMS: readonly PartItem[] = [{ name: 'StatsScreen · FaqSheet', width: 390, height: 493, render: () => <AtNow><FaqOf /></AtNow> }]

/** App/Modal 에 놓는 창 칸. 이 페이지의 창 · 시트 칸 그대로다 */
export const MODAL_ITEMS: readonly PartItem[] = LAYER_ITEMS

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태를 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** 추이에서 고르는 막대. 10월 3주차와, 가장 높은 11월 1주차다 */
const PICKED_WEEK = WEEK_RANGE.trend[1].periodKey
const HIGHEST_WEEK = WEEK_RANGE.trend[4].periodKey

export const page: CanvasPage = {
  name: 'App/통계',
  rows: [
    [
      { kind: 'parts', id: 'stats-parts', title: '통계 · 부품', width: 1240, items: PARTS_ITEMS },
      { kind: 'parts', id: 'stats-layers', title: '통계 · 창 · 시트', width: 470, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'stats-screen',
        title: '통계 · 화면',
        themes: ALL_THEMES,
        scenes: [
          statsScene('주간 · 맨 위', WEEKLY),
          statsScene('주간 · 가운데', WEEKLY, middleOf(139)),
          statsScene('주간 · 맨 아래', WEEKLY, 'bottom'),
          statsScene('월간 · 맨 위', MONTHLY),
          statsScene('월간 · 가운데', MONTHLY, middleOf(156)),
          statsScene('월간 · 맨 아래', MONTHLY, 'bottom'),
        ],
      },
      {
        kind: 'screens',
        id: 'stats-state',
        title: '통계 · 상태',
        themes: TWO_THEMES,
        scenes: [
          statsScene('불러오는 중', { ...WEEKLY, days: null, moves: null }),
          statsScene('불러오지 못함', { ...WEEKLY, days: null, moves: null, failed: true }),
          statsScene('추이 막대 고름', { ...WEEKLY, trendPick: PICKED_WEEK }),
          statsScene('추이 가장 높은 막대 고름', { ...WEEKLY, trendPick: HIGHEST_WEEK }),
          statsScene('수입 내역 세부', { ...WEEKLY, incomeDetail: 'boss_drop' }, middleOf(139)),
          statsScene('누적 고름', { ...WEEKLY, cumulativePick: TODAY }, 'bottom'),
          statsScene('기록 없는 주 · 맨 위', EMPTY_WEEK),
          statsScene('기록 없는 주 · 맨 아래', EMPTY_WEEK, 'bottom'),
          statsScene('핸즈 기록이 있는 주 · 맨 아래', HANDS_WEEK, 'bottom'),
        ],
      },
    ],
    [
      {
        kind: 'screens',
        id: 'stats-tablet',
        title: '통계 · 태블릿',
        themes: ALL_THEMES,
        scenes: [
          { ...statsScene('세로 주간 · 맨 위', WEEKLY), device: 'tablet-port' },
          { ...statsScene('세로 주간 · 맨 아래', WEEKLY, 'bottom'), device: 'tablet-port' },
          { ...statsScene('가로 주간 · 맨 위', WEEKLY), device: 'tablet-land' },
          { ...statsScene('가로 주간 · 맨 아래', WEEKLY, 'bottom'), device: 'tablet-land' },
        ],
      },
    ],
  ],
}
