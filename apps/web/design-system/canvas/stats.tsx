/**
 * 화면 캔버스의 `Web/통계` 페이지. 카드 값은 배선처럼 core `features/stats` 가 데모 장부의 기록에서 센다. 앱 캔버스의 통계와 같은 기록이다.
 * 추이 막대 · 누적 점의 말풍선은 카드에 붙어 페이지 장면에 그리고, 수입 내역 조각의 팝오버와 FAQ 는 화면 한 장으로 자른다. 누적 시작 날짜
 * 달력은 페이지를 끝까지 민 화면 한 장에 그린다. 모두 단추를 눌러 연다(`Pressed`). 좁음 · 중간 폭의 페이지는 끝에 둔다. `통계 · 부품` 섹션은
 * 옮기지 않는다
 */
import { floorMonthKey, floorWeekStartKey, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { categoryTotalsBetween, characterTotalsBetween, huntTotalsBetween, totalsBetween, type DaysByDate } from '@maple-routine/core/features/stats/aggregate'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { formatBossProfitPeriodLabel, getCurrentBossProfitPeriod, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { monthKeyOf } from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { statsPeriodTitle } from '@maple-routine/core/lib/stats/period-labels'
import type { StoredFragmentMove } from '@maple-routine/core/storage/fragment-ledger'
import type { BossCycle } from '@maple-routine/core/types'

import { FailedNotice } from '../../src/components/molecules/NoticeRow'
import { StatsBossCard } from '../../src/components/organisms/StatsBossCard'
import { StatsCategoryCard } from '../../src/components/organisms/StatsCategoryCard'
import { StatsCharacterCard } from '../../src/components/organisms/StatsCharacterCard'
import { StatsCumulativeCard } from '../../src/components/organisms/StatsCumulativeCard'
import { StatsHuntCard } from '../../src/components/organisms/StatsHuntCard'
import { StatsNetCard } from '../../src/components/organisms/StatsNetCard'
import { StatsTrendCard } from '../../src/components/organisms/StatsTrendCard'
import { StatsBody } from '../../src/components/templates/StatsBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import { DEMO_CHARACTERS } from '../demo'
import { FaqWindow, noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { FRAGMENT_MOVES, HANDS_LEDGER_DAYS, LEDGER_DAYS, TODAY } from './ledger'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 실시간 값을 받은 시각. 가계부 페이지와 같다 */
const FETCHED_AT = '2026-11-26T12:34:56'
const NOW = new Date(SCENE_NOW)
const FLOOR = historyFloorDateKey(TODAY)

/** 통계 한 장의 값. `days` · `moves` 가 `null` 이면 아직 못 읽은 것이다 */
interface StatsView {
  readonly cycle: BossCycle
  readonly days: DaysByDate | null
  readonly moves: readonly StoredFragmentMove[] | null
  /** 기록을 받지 못했다. 카드 대신 실패를 보인다 */
  readonly failed?: boolean
}

const WEEKLY: StatsView = { cycle: 'weekly', days: LEDGER_DAYS, moves: FRAGMENT_MOVES }
const MONTHLY: StatsView = { ...WEEKLY, cycle: 'monthly' }
/** 이번 주(11월 26일부터)에 기록이 없는 주. 지난 주까지의 기록은 추이 · 누적에 그대로 선다 */
const EMPTY_WEEK: StatsView = { ...WEEKLY, days: Object.fromEntries(Object.entries(LEDGER_DAYS).filter(([dateKey]) => dateKey < TODAY)) }
/** 오늘 핸즈 사냥이 하나 더 있는 주. 사냥 수입 카드의 소재 줄 오른쪽에 `핸즈 n시간` 이 선다 */
const HANDS_WEEK: StatsView = { ...WEEKLY, days: HANDS_LEDGER_DAYS }

/** 이번 주의 범위. 고르는 막대 · 점의 단추 이름을 낸다 */
const WEEK_RANGES = statsRanges('weekly', getCurrentBossProfitPeriod('weekly', NOW).periodKey)
/** Figma 가 고른 추이 막대. 이번 주에서 두 주 앞인 11월 2주차다 */
const PICKED_BAR = `${statsPeriodTitle('weekly', WEEK_RANGES.trend[WEEK_RANGES.trend.length - 3].periodKey)} 보기`
/** Figma 가 고른 누적 점. 이번 주까지의 마지막 점이다 */
const PICKED_POINT = `${statsPeriodTitle('weekly', WEEK_RANGES.trend[WEEK_RANGES.trend.length - 1].periodKey)}까지 보기`

/** 캐릭터 줄의 그림. 배선의 `loadStatsImages` 처럼 줄의 ocid 로 캐릭터 그림을 찾는다 */
function imagesOf(rows: readonly { key: string; ocid: string | null }[]): ReadonlyMap<string, string> {
  return new Map(
    rows.flatMap((row) => {
      const character = DEMO_CHARACTERS.find((one) => one.ocid === row.ocid)
      return character === undefined ? [] : [[row.key, character.imageUrl] as const]
    }),
  )
}

/** 통계 한 장. 제목 줄과 카드는 배선(`stats-host.tsx`)과 같은 함수로 센다 */
function StatsPage({ theme, view }: { readonly theme: WebTheme; readonly view: StatsView }): React.JSX.Element {
  const faq = useFaqSheet('stats')
  const { cycle } = view
  const periodKey = getCurrentBossProfitPeriod(cycle, NOW).periodKey
  const { current, trend } = statsRanges(cycle, periodKey)
  const label = formatBossProfitPeriodLabel(cycle, periodKey, NOW)
  const latest = isLatestPeriod(cycle, periodKey, NOW)
  const earliest = cycle === 'weekly' ? periodKey <= floorWeekStartKey(monthKeyOf(TODAY)) : periodKey <= floorMonthKey(monthKeyOf(TODAY))
  const unit = cycle === 'weekly' ? '주' : '달'
  const days = view.days
  const characters = days === null ? [] : characterTotalsBetween(days, current)
  return (
    <WebPage pathname="/stats" theme={theme}>
      <StatsBody
        faq={faq}
        caption={formatFetchedAt(FETCHED_AT)}
        head={{
          cycle,
          onSelectCycle: noop,
          period: {
            primary: label.primary,
            secondary: label.secondary,
            year: null,
            prev: { label: `이전 ${unit}`, disabled: earliest, onClick: noop },
            next: { label: `다음 ${unit}`, disabled: latest, onClick: noop },
            jumpForward: { label: cycle === 'weekly' ? '이번 주로 이동' : '이번 달로 이동', disabled: latest, onClick: noop },
          },
        }}
        failed={view.failed === true ? <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={noop} /> : undefined}
        cards={
          days === null || view.moves === null
            ? null
            : {
                net: <StatsNetCard totals={totalsBetween(days, current)} />,
                trend: <StatsTrendCard days={days} cycle={cycle} trend={trend} />,
                characters: <StatsCharacterCard rows={characters} images={imagesOf(characters)} />,
                income: <StatsCategoryCard title="수입 내역" side="income" items={categoryTotalsBetween(days, current, 'income')} />,
                bosses: <StatsBossCard days={days} range={current} />,
                expense: <StatsCategoryCard title="지출 내역" side="expense" items={categoryTotalsBetween(days, current, 'expense')} />,
                hunt: <StatsHuntCard totals={huntTotalsBetween(days, current, view.moves)} />,
                cumulative: (
                  <StatsCumulativeCard
                    days={days}
                    cycle={cycle}
                    periodKey={periodKey}
                    startDateKey={null}
                    earliest={FLOOR}
                    latest={TODAY}
                    onChangeStart={noop}
                  />
                ),
              }
        }
      />
    </WebPage>
  )
}

/** 페이지 한 장. 높이는 브라우저에 그린 페이지의 높이이고, `names` 는 그린 뒤 누를 단추다 */
function pageScene(name: string, height: number, view: StatsView, names?: readonly string[]): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height,
    render: (theme) => (
      <Pressed names={names}>
        <StatsPage theme={theme} view={view} />
      </Pressed>
    ),
  }
}

/** 페이지 끝이 칸 아래끝에 오도록 페이지를 위로 민다. 맨 아래 줄의 누적 순수익 카드가 연 달력이 화면 안에 서게 한다 */
function pushToBottom(root: HTMLElement): void {
  const cell = root.closest<HTMLElement>('.canvas-theme')
  const page = root.querySelector<HTMLElement>('.canvas-page')
  if (cell === null || page === null) return
  page.style.marginTop = `${-(page.offsetHeight - cell.offsetHeight)}px`
}

/** 화면에 붙는 팝오버 · 창이 뜬 화면 한 장. `bottom` 이면 페이지를 끝까지 민다 */
function screenScene(name: string, names: readonly string[], bottom = false): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names} before={bottom ? pushToBottom : undefined}>
        <StatsPage theme={theme} view={WEEKLY} />
      </Pressed>
    ),
  }
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

export const page: CanvasPage = {
  name: 'Web/통계',
  rows: [
    [board('web-stats-weekly', '통계 · 주간', [pageScene('이번 주', 1511, WEEKLY)])],
    [board('web-stats-monthly', '통계 · 월간', [pageScene('이번 달', 1545, MONTHLY)])],
    [board('web-stats-loading', '통계 · 불러오는 중', [pageScene('불러오는 중', 1499, { ...WEEKLY, days: null, moves: null })])],
    [board('web-stats-failed', '통계 · 불러오기 실패', [pageScene('이 기간을 불러오지 못했을 때', 750, { ...WEEKLY, days: null, moves: null, failed: true })])],
    [board('web-stats-empty-week', '통계 · 기록 없는 주', [pageScene('기록 없는 이번 주', 1422, EMPTY_WEEK)])],
    [board('web-stats-hands-week', '통계 · 핸즈 기록이 있는 주', [pageScene('핸즈 2시간이 있는 이번 주', 1511, HANDS_WEEK)])],
    [board('web-stats-trend-pick', '통계 · 추이 막대 고름', [pageScene('11월 2주차 막대를 누르면', 1511, WEEKLY, [PICKED_BAR])])],
    [board('web-stats-income-slice', '통계 · 수입 내역 조각 고름', [screenScene('보스 드롭 조각을 누르면', ['보스 드롭 세부 항목'])])],
    [board('web-stats-cumulative-pick', '통계 · 누적 고름', [pageScene('마지막 점을 누르면', 1511, WEEKLY, [PICKED_POINT])])],
    [board('web-stats-cumulative-start', '통계 · 누적 시작 날짜 고르기', [screenScene('끝까지 내려 시작 날짜를 누르면', ['누적 시작 날짜 고르기'], true)])],
    [board('web-stats-faq', '통계 · FAQ', [screenScene('FAQ · 제목 옆 물음표를 누르면', ['자주 묻는 질문'])])],
    [
      board('web-stats-phone', '통계 · 좁은 폭', [
        narrowScene('phone', '이번 주', (theme) => <StatsPage theme={theme} view={WEEKLY} />, { height: 2587 }),
        narrowScene('phone', '이번 달', (theme) => <StatsPage theme={theme} view={MONTHLY} />, { height: 2621 }),
      ]),
      board('web-stats-mid', '통계 · 중간 폭', [
        narrowScene('mid', '이번 주', (theme) => <StatsPage theme={theme} view={WEEKLY} />, { height: 2120 }),
        narrowScene('mid', '이번 달', (theme) => <StatsPage theme={theme} view={MONTHLY} />, { height: 2154 }),
      ]),
    ],
  ],
  modals: [windowScene('StatsFaqModal · 웹', 480, 480, () => <FaqWindow sheet="stats" />)],
}
