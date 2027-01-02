/**
 * Figma `App/today` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 부품 · 화면 · 상태 · 모달 섹션마다 캔버스 화면 하나다.
 * 값은 Figma 화면에 그려 둔 그대로이고, 이름은 게임 데이터 fixture 에서 읽는다
 */
import { dataStartChoiceRange, historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import type { MvpAsk } from '@maple-routine/core/features/mvp-grade/ask'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import {
  buildTodayViewModel,
  type CrystalMapleIdView,
  type NextPartyView,
  type ScheduleRowView,
  type SharedContentGroupView,
  type TodayViewModel,
  type UndecidedPartyView,
} from '@maple-routine/core/features/today/view-model'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import type { FaqSheetKey } from '@maple-routine/core/lib/faq/faqs'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { contentCategoryNameOf } from '@maple-routine/core/lib/scheduler/content-categories'
import { contentShortNameOf } from '@maple-routine/core/lib/scheduler/contents'
import type { MaspiResponse } from '@maple-routine/core/server/market'
import type { QuickLinksConfig } from '@maple-routine/core/types/quick-links'
import type { ReactNode } from 'react'

import type { UpdatePromptActions, UpdatePromptState } from '../../src/app/UpdatePromptModal'
import type { ThemeName } from '../../src/types/theme'
import { SceneClockContext } from '../clock'
import { ADELE, CHEONGMYO, DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID, JINGYEOK_CANNON, KANG_EUNHO, SENA, TAYO, type DemoCharacter } from '../demo'
import { Card } from '../parts/atoms/Card'
import { FaqSheet } from '../parts/organisms/FaqSheet'
import { NexonLinkSheet } from '../screens/auth/NexonLinkSheet'
import { DataStartDateAskModal } from '../screens/data-start-date/DataStartDateAskModal'
import { MvpGradeModal } from '../screens/mvp-grade/MvpGradeModal'
import { CharacterManageButton } from '../screens/today/CharacterManageButton'
import { FigureMotionSheet } from '../screens/today/FigureMotionSheet'
import { QuickLinksSheet } from '../screens/today/QuickLinksSheet'
import { TodayLoadingModal } from '../screens/today/TodayLoadingModal'
import { TodayScreen } from '../screens/today/TodayScreen'
import { CrystalLimitWidget } from '../screens/today/widgets/CrystalLimitWidget'
import { MaspiWidget } from '../screens/today/widgets/MaspiWidget'
import { NextPartyScheduleWidget } from '../screens/today/widgets/NextPartyScheduleWidget'
import { QuickLinksWidget } from '../screens/today/widgets/QuickLinksWidget'
import { RemainingScheduleWidget } from '../screens/today/widgets/RemainingScheduleWidget'
import { RepresentativeCharacterWidget } from '../screens/today/widgets/RepresentativeCharacterWidget'
import { ResetCountdownWidget } from '../screens/today/widgets/ResetCountdownWidget'
import { SharedContentsWidget } from '../screens/today/widgets/SharedContentsWidget'
import { TopValuableItemWidget } from '../screens/today/widgets/TopValuableItemWidget'
import { UnpricedDropsWidget } from '../screens/today/widgets/UnpricedDropsWidget'
import { WeeklyIncomeWidget } from '../screens/today/widgets/WeeklyIncomeWidget'
import { UpdatePromptModal } from '../screens/UpdatePromptModal'
import { WorldLeapNoticeModal } from '../screens/WorldLeapNoticeModal'
import { ScrollAt, TabScreen, type ScrollPosition } from './frame'
import type { CanvasPage, PartItem, Scene, TabletScene } from './layout'

/** 화면의 지금. 목요일 18:30 이라 일일 초기화까지 5시간 30분, 주간 초기화까지 6일 5시간이 남는다 */
export const TODAY_NOW = Date.parse('2026-11-26T18:30:00+09:00')

const EOK = 100_000_000

/** 빠른 이동. 새 기능을 앞에 둔 데모 데이터의 차례다 */
const QUICK_LINKS: QuickLinksConfig = { rows: 1, ids: ['maspi', 'trade-history', 'inventory', 'profit', 'accounts'] }

/** MASPI. Figma 곡선의 여덟 점을 종가 9,119.00 · 전일 대비 +36.70 에 맞춘 값이다 */
const MASPI: MaspiResponse = {
  date: '2026-11-26',
  close: 9119,
  change: 36.7,
  series: [9021.13, 9045.6, 9033.37, 9070.07, 9057.83, 9094.53, 9082.3, 9119].map((value, index) => ({
    date: `2026-11-${String(19 + index).padStart(2, '0')}`,
    value,
  })),
}

/** 아무 기록도 없는 뷰 모델. 초기화 시각은 화면의 지금으로 이것이 센다 */
export const EMPTY_TODAY: TodayViewModel = buildTodayViewModel({
  now: new Date(TODAY_NOW),
  orderedOcids: [],
  representativeOcid: null,
  profilesByOcid: {},
  contentCharacters: [],
  bossCharacters: [],
  trackingMode: 'auto',
  manualContentByOcid: null,
  manualBossByOcid: null,
  manualCompletedByOcid: {},
  characterIssues: {},
  profitRows: [],
  profitDropsByRowKey: {},
  dropGroups: [],
  statsDays: {},
  partyAppointments: [],
  parties: [],
  quickLinks: QUICK_LINKS,
  figureMotions: {},
  maspi: MASPI,
  mapleIds: null,
  selectedSharedMapleId: null,
  nexonMaintenance: false,
})

/** 남은 일일 퀘스트. 레벨이 높은 지역부터 남았다 */
const DAILY_LEFT: readonly string[] = ['daily_quest_arteria', 'daily_quest_carcion', 'daily_quest_tallahart', 'daily_quest_geardrak']

function quest(contentKey: string, done: boolean, score: number | null = null): ChecklistQuest {
  return { contentKey, name: contentShortNameOf(contentKey, contentKey), done, score }
}

/** 세나의 주간. Figma `ScheduleRowCell` 의 펼친 변형(status=count)이 그린 일곱 개다. 지하 수로는 점수 0 이라 남았다 */
const WEEKLY_LEFT: readonly ChecklistQuest[] = [
  quest('midnight_chaser', false),
  quest('weekly_quest_faithful_investigation_reward', false),
  quest('guild_flag_race', false),
  quest('guild_underground_waterway', false, 0),
  quest('erda_spectrum', true),
  quest('hungry_muto', true),
  quest('guild_weekly_mission_points', true),
]

/** 강은호의 주간. Figma 의 펼친 변형(status=clear)이 그린 세 개다 */
const WEEKLY_CLEAR: readonly ChecklistQuest[] = [quest('erda_spectrum', true), quest('hungry_muto', true), quest('guild_underground_waterway', true, 52480)]

function scheduleRow(
  character: DemoCharacter,
  dailyLeft: number,
  syncIssue: ScheduleRowView['syncIssue'] = null,
  weekly: readonly ChecklistQuest[] = [],
): ScheduleRowView {
  const left = DAILY_LEFT.slice(DAILY_LEFT.length - dailyLeft)
  const daily = DAILY_LEFT.map((contentKey) => quest(contentKey, !left.includes(contentKey)))
  return {
    ocid: character.ocid,
    characterName: character.name,
    imageUrl: character.imageUrl,
    worldKey: character.worldKey,
    checklist: { daily, weekly: [...weekly], weeklyBosses: [], weeklyBossTally: { remaining: 0, total: 0 }, monthlyBosses: [] },
    dailyNames: daily.filter((item) => !item.done).map((item) => item.name),
    weeklyNames: weekly.filter((item) => !item.done).map((item) => item.name),
    weeklyBosses: [],
    weeklyBossRemainingCount: 0,
    monthlyBosses: [],
    syncIssue,
  }
}

const CRYSTAL_LIMITS: CrystalMapleIdView[] = [
  {
    accountId: DEMO_SECOND_MAPLE_ID,
    name: '부계정',
    lines: [
      { key: 'general', name: '일반 월드', cleared: 3, limit: 90 },
      { key: 'challengers', name: '챌린저스', cleared: 2, limit: 90 },
    ],
  },
  { accountId: DEMO_MAPLE_ID, name: '주계정', lines: [{ key: 'general', name: '일반 월드', cleared: 9, limit: 90 }] },
]

function occurrence(
  id: string,
  start: string,
  end: string,
  minutes: number,
  groups: readonly [DemoCharacter, string, string][],
  memo?: string,
): NextPartyView {
  const startsAtMs = Date.parse(`${start}+09:00`)
  return {
    appointmentId: id,
    dateKey: start.slice(0, 10),
    timeKst: start.slice(11, 16),
    endClock: end,
    startsAtMs,
    endsAtMs: startsAtMs + minutes * 60_000,
    groups: groups.map(([character, bossKey, difficulty]) => ({
      ocid: character.ocid,
      name: character.name,
      imageUrl: character.imageUrl,
      worldKey: character.worldKey,
      bosses: [{ bossKey, difficulty, ocid: character.ocid }],
    })),
    leadMinutes: 10,
    repeats: true,
    ...(memo === undefined ? {} : { memo }),
  }
}

/** 다음 파티 스케줄. 내일 14:00 유피테르 하드 한 회차다 */
const NEXT_PARTY: NextPartyView[] = [occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a02', '2026-11-27T14:00:00', '16:00', 120, [[KANG_EUNHO, 'jupiter', 'hard']])]

/** 오늘 남은 회차 둘. 앞 회차에 메모가 있다 */
const TODAY_PARTIES: NextPartyView[] = [
  occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a07', '2026-11-26T20:00:00', '22:30', 150, [[TAYO, 'chosen_seren', 'extreme']], '세렌 연습'),
  occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a08', '2026-11-26T23:00:00', '00:30', 90, [
    [JINGYEOK_CANNON, 'first_adversary', 'extreme'],
    [SENA, 'limbo', 'extreme'],
  ]),
]

function incomeOf(character: DemoCharacter, crystalEok: number, dropEok: number, expenseEok: number) {
  const income = [
    { key: 'boss_crystal', name: '보스 결정석', meso: Math.round(crystalEok * EOK) },
    ...(dropEok > 0 ? [{ key: 'boss_drop', name: '보스 드롭', meso: Math.round(dropEok * EOK) }] : []),
  ]
  const expense = expenseEok > 0 ? [{ key: 'buff', name: '버프', meso: Math.round(expenseEok * EOK) }] : []
  const incomeMeso = income.reduce((sum, row) => sum + row.meso, 0)
  const expenseMeso = expense.reduce((sum, row) => sum + row.meso, 0)
  return { key: `ocid:${character.ocid}`, name: character.name, imageUrl: character.imageUrl, income, expense, incomeMeso, expenseMeso, netMeso: incomeMeso - expenseMeso }
}

/** 이번 주 수입. 캐릭터마다의 순수익이 Figma 순위의 +320.6억 · +54.09억 · +43.18억이고, 합이 +440.4억 · −5.07억이다 */
const WEEKLY_CHARACTERS = [
  incomeOf(KANG_EUNHO, 291.4, 31.6, 2.4),
  incomeOf(JINGYEOK_CANNON, 55.5, 0, 1.41),
  incomeOf(CHEONGMYO, 43.18, 0, 0),
  incomeOf(ADELE, 10.38, 0, 1.2626),
  incomeOf(SENA, 5.33, 0, 0),
  incomeOf(TAYO, 3.05, 0, 0),
]

function summed(key: 'income' | 'expense') {
  const totals = new Map<string, { key: string; name: string; meso: number }>()
  for (const row of WEEKLY_CHARACTERS.flatMap((character) => character[key])) {
    const total = totals.get(row.key) ?? { key: row.key, name: row.name, meso: 0 }
    totals.set(row.key, { ...total, meso: total.meso + row.meso })
  }
  return [...totals.values()].sort((a, b) => b.meso - a.meso)
}

const INCOME_MESO = WEEKLY_CHARACTERS.reduce((sum, character) => sum + character.incomeMeso, 0)
const EXPENSE_MESO = WEEKLY_CHARACTERS.reduce((sum, character) => sum + character.expenseMeso, 0)

/** 주계정의 공유 컨텐츠. 몬스터파크 일일만 마쳤다 */
const MAIN_SHARED: SharedContentGroupView[] = [
  {
    category: 'monster_park',
    label: contentCategoryNameOf('monster_park'),
    items: [
      { contentKey: 'monster_park', shortName: contentShortNameOf('monster_park', 'monster_park'), count: null, isComplete: true, isWeeklyLimitClosed: false },
      { contentKey: 'monster_park_extreme', shortName: contentShortNameOf('monster_park_extreme', 'monster_park_extreme'), count: null, isComplete: false, isWeeklyLimitClosed: false },
    ],
    weeklyLimit: null,
  },
  {
    category: 'epic_dungeon',
    label: contentCategoryNameOf('epic_dungeon'),
    items: ['epic_dungeon_high_mountain', 'epic_dungeon_angler_company', 'epic_dungeon_nightmare_paradise', 'epic_dungeon_aurum_regis'].map((contentKey) => ({
      contentKey,
      shortName: contentShortNameOf(contentKey, contentKey),
      count: null,
      isComplete: false,
      isWeeklyLimitClosed: false,
    })),
    weeklyLimit: { now: 0, max: 3 },
  },
]

/** 부계정의 공유 컨텐츠. 몬스터파크 둘 다 마쳤다 */
const SECOND_SHARED: SharedContentGroupView[] = MAIN_SHARED.map((group) =>
  group.category === 'monster_park' ? { ...group, items: group.items.map((item) => ({ ...item, isComplete: true })) } : group,
)

/** Figma today 화면의 뷰 모델 */
export const TODAY: TodayViewModel = {
  ...EMPTY_TODAY,
  representative: {
    ocid: ADELE.ocid,
    name: ADELE.name,
    level: ADELE.level,
    imageUrl: ADELE.imageUrl,
    worldKey: ADELE.worldKey,
    jobClass: ADELE.jobClass,
    expRate: 37.265,
    unavailable: false,
    motion: DEFAULT_FIGURE_MOTION,
  },
  sharedContents: MAIN_SHARED,
  sharedContentsByMapleId: [
    { accountId: DEMO_MAPLE_ID, name: '주계정', groups: MAIN_SHARED },
    { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정', groups: SECOND_SHARED },
  ],
  sharedMapleIds: [
    { accountId: DEMO_MAPLE_ID, name: '주계정' },
    { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정' },
  ],
  selectedSharedMapleId: DEMO_MAPLE_ID,
  schedule: [
    scheduleRow(ADELE, 2),
    scheduleRow(KANG_EUNHO, 0, null, WEEKLY_CLEAR),
    scheduleRow(JINGYEOK_CANNON, 2),
    scheduleRow(SENA, 4, null, WEEKLY_LEFT),
    scheduleRow(CHEONGMYO, 4),
    scheduleRow(TAYO, 3),
  ],
  weeklyIncome: {
    loading: false,
    totals: { incomeMeso: INCOME_MESO, expenseMeso: EXPENSE_MESO, netMeso: INCOME_MESO - EXPENSE_MESO },
    income: summed('income'),
    expense: summed('expense'),
    characters: WEEKLY_CHARACTERS,
  },
  topItem: {
    ocid: KANG_EUNHO.ocid,
    characterName: KANG_EUNHO.name,
    boss: bossNameOf('kaling', 'kaling'),
    difficulty: 'hard',
    itemName: dropItemNameOf('faith_whetstone', 'faith_whetstone'),
    itemKey: 'faith_whetstone',
    quantity: 1,
    category: 'consumable',
    payoutMeso: 3_160_000_000,
  },
  unpricedCount: 0,
  crystalLimits: CRYSTAL_LIMITS,
  nextParty: NEXT_PARTY,
}

/** 메이플 ID 가 하나라 결정석 칸이 위젯 폭을 다 쓰는 뷰 모델 */
const TODAY_ONE_MAPLE_ID: TodayViewModel = { ...TODAY, crystalLimits: CRYSTAL_LIMITS.slice(0, 1) }

/** 동기화에 실패한 캐릭터와 조회할 수 없게 된 캐릭터가 있는 뷰 모델 */
export const TODAY_WITH_ISSUES: TodayViewModel = {
  ...TODAY,
  schedule: TODAY.schedule.map((row) =>
    row.ocid === CHEONGMYO.ocid ? { ...row, syncIssue: 'failed' } : row.ocid === TAYO.ocid ? { ...row, syncIssue: 'unavailable' } : row,
  ),
}

/** 넥슨이 점검 중이라 대표 캐릭터의 EXP 와 길드를 받지 못한 뷰 모델. 나머지는 기기에 적어 둔 값이다 */
const TODAY_IN_MAINTENANCE: TodayViewModel = {
  ...TODAY,
  representative: TODAY.representative && { ...TODAY.representative, expRate: undefined, guildName: undefined },
  awaitsRepresentativeInfo: true,
}

/** 점검 중에 처음 쓰는 기기의 뷰 모델. 캐릭터 목록이 주는 이름 · 레벨 · 직업 · 월드만 안다 */
const TODAY_NEW_DEVICE_IN_MAINTENANCE: TodayViewModel = {
  ...TODAY_IN_MAINTENANCE,
  representative: TODAY_IN_MAINTENANCE.representative && { ...TODAY_IN_MAINTENANCE.representative, imageUrl: null },
}

/** 다음 파티 스케줄이 없는 뷰 모델 */
export const TODAY_WITHOUT_PARTY: TodayViewModel = { ...TODAY, nextParty: [] }

/** 오늘 남은 회차가 둘인 뷰 모델 */
export const TODAY_TWO_PARTIES: TodayViewModel = { ...TODAY, nextParty: TODAY_PARTIES }

/** 이번 주 시간을 정하지 않은 파티 둘. 파티 스케줄 캔버스의 시간 미정인 파티와 같다 */
const UNDECIDED_PARTIES: UndecidedPartyView[] = [
  {
    party: { id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf01', bosses: [{ bossKey: 'chosen_seren', difficulty: 'extreme', ocid: TAYO.ocid }], leadMinutes: 10 },
    characterNames: TAYO.name,
    weekStart: '2026-11-26',
  },
  {
    party: {
      id: '7a1d2c3e-5f60-4b71-8c82-9d93ae04bf02',
      bosses: [
        { bossKey: 'kaling', difficulty: 'extreme', ocid: CHEONGMYO.ocid },
        { bossKey: 'bellona', difficulty: 'hard', ocid: CHEONGMYO.ocid },
      ],
      leadMinutes: 30,
    },
    characterNames: CHEONGMYO.name,
    weekStart: '2026-11-26',
  },
]

/** 다음 회차 아래에 이번 주 시간 미정인 파티가 둘 있는 뷰 모델 */
export const TODAY_UNDECIDED: TodayViewModel = { ...TODAY, undecidedParties: UNDECIDED_PARTIES }

const noop = (): void => undefined

/** 머리 아래 갱신 시각 줄의 받은 시각. 보는 기기의 시간대와 상관없이 `18:30:00 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T18:30:00'

/** 장면의 시각 상자. 남은 시간 · D-day 가 화면의 지금으로 서게 한다 */
function AtNow({ children }: { readonly children: ReactNode }): React.JSX.Element {
  return <SceneClockContext.Provider value={TODAY_NOW}>{children}</SceneClockContext.Provider>
}

/** today 탭 화면 한 장. `overlay` 는 하단 바까지 덮는 창이다 */
function todayScene(name: string, data: TodayViewModel, position: ScrollPosition, overlay?: ReactNode): Scene {
  return {
    name,
    render: () => (
      <AtNow>
        <TabScreen page="Today" overlay={overlay}>
          <ScrollAt position={position}>
            <TodayScreen data={data} fetchedAt={FETCHED_AT} />
          </ScrollAt>
        </TabScreen>
      </AtNow>
    ),
  }
}

/** today 화면 위에 창 하나가 뜬 장면 */
function modalScene(name: string, overlay: ReactNode): Scene {
  return todayScene(name, TODAY, 'top', overlay)
}

/** `App/튜토리얼` 이 단계를 얹는 장면 */
export const TUTORIAL_SCENES = { today: todayScene('today', TODAY, 'top') } as const

/** 위젯 하나를 격자의 칸처럼 카드에 담은 부품 칸 */
function widget(name: string, width: number, height: number, render: () => ReactNode): PartItem {
  return {
    name,
    width,
    height,
    render: () => (
      <AtNow>
        <Card style={{ width }}>{render()}</Card>
      </AtNow>
    ),
  }
}

/** 화면 위에 뜨는 창 · 시트 하나의 부품 칸. 기기 폭에 창 높이와 위아래 여백을 더한 장면 상자에 그린다 */
function layer(name: string, height: number, render: () => ReactNode): PartItem {
  return { name, width: 390, height, render: () => <AtNow>{render()}</AtNow> }
}

const UPDATE_STATE: UpdatePromptState = {
  status: 'update-available',
  currentVersion: '1.1.0',
  availableVersion: '1.1.0',
  availableSize: 3.2 * 1024 * 1024,
  availableHighlights: [],
  minNativeVersion: '1.1.0',
  downloadProgress: 47,
  channel: 'production',
  justUpdated: false,
}

const UPDATE_ACTIONS: UpdatePromptActions = {
  startDownload: async () => undefined,
  confirmCellularDownload: async () => undefined,
  apply: async () => undefined,
  openStore: async () => undefined,
  dismiss: noop,
  dismissUpdated: noop,
}

function updatePrompt(state: Partial<UpdatePromptState>): ReactNode {
  return <UpdatePromptModal state={{ ...UPDATE_STATE, ...state }} actions={UPDATE_ACTIONS} onOpenReleaseNotes={noop} />
}

/** 업데이트 창의 상태. 이름은 Figma 프레임 이름이다 */
const UPDATE_STATES: readonly [string, Partial<UpdatePromptState>, number][] = [
  ['새 업데이트', { status: 'update-available' }, 288],
  ['모바일 데이터', { status: 'confirm-cellular' }, 219],
  ['다운로드 중', { status: 'downloading' }, 133],
  ['적용 중', { status: 'applying' }, 90],
  ['준비 완료', { status: 'ready-to-apply' }, 202],
  ['마쳤어요', { status: 'up-to-date', justUpdated: true }, 235],
  ['받지 못함', { status: 'download-error' }, 149],
  ['적용 못함', { status: 'apply-error' }, 166],
]

function mvpAccount(character: DemoCharacter, characterCount: number, currentGrade: MvpGradeKey | null): MvpAskAccount {
  return {
    accountId: character.mapleId,
    summary: { accountId: character.mapleId, representative: character, characterCount },
    portraitUrl: character.imageUrl,
    currentGrade,
  }
}

function mvpGrade(ask: MvpAsk, accounts: MvpAskAccount[], extra: { initialScreen?: 'pick' | 'confirm'; initialGrades?: Record<string, MvpGradeKey> } = {}): ReactNode {
  return <MvpGradeModal ask={ask} accounts={accounts} weeklyOff={false} todayDateKey="2026-11-26" busy={false} onDone={noop} {...extra} />
}

const MAIN_BLACK = mvpAccount(KANG_EUNHO, 4, 'black')
const SECOND_NORMAL = mvpAccount(JINGYEOK_CANNON, 2, 'normal')
const WEEKLY_ASK: MvpAsk = { kind: 'weekly', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID] }

/** 챌린저스에서 지금 월드로 옮긴 장면 */
const worldLeapOf = (who: DemoCharacter): WorldLeapNotice => ({
  kind: 'confirmed',
  from: { ...who, ocid: `challengers-${who.ocid}`, world: '챌린저스', worldKey: 'challengers' },
  to: who,
})
const WORLD_LEAP_ONE: readonly WorldLeapNotice[] = [worldLeapOf(KANG_EUNHO)]
/** 사전 리프 한 번에 옮길 수 있는 가장 많은 수 */
const WORLD_LEAP_FIVE: readonly WorldLeapNotice[] = [KANG_EUNHO, ADELE, SENA, TAYO, CHEONGMYO].map(worldLeapOf)

function figureMotion(initialTab: 'action' | 'emotion'): ReactNode {
  return <FigureMotionSheet ocid={ADELE.ocid} name={ADELE.name} imageUrl={ADELE.imageUrl} motion={DEFAULT_FIGURE_MOTION} onClose={noop} initialTab={initialTab} />
}

function FaqOf({ sheet }: { readonly sheet: FaqSheetKey }): React.JSX.Element | null {
  const faq = useFaqSheet(sheet)
  return faq === null ? null : <FaqSheet title={faq.title} items={faq.items} onClose={noop} />
}

/** 이름 · 테마 둘. Figma 가 다크 변형(`mode=dark`)을 혼테일로 그렸다 */
const DARK: ThemeName = '혼테일'

const PARTS_ITEMS: readonly PartItem[] = [
  { name: 'CharacterManageButton · 대표 있음', width: 48, height: 48, render: () => <CharacterManageButton portrait={ADELE} /> },
  { name: 'CharacterManageButton · 대표 있음 · 다크', width: 48, height: 48, theme: DARK, render: () => <CharacterManageButton portrait={ADELE} /> },
  { name: 'CharacterManageButton · 대표 없음', width: 48, height: 48, render: () => <CharacterManageButton portrait={null} /> },
  { name: 'CharacterManageButton · 대표 없음 · 다크', width: 48, height: 48, theme: DARK, render: () => <CharacterManageButton portrait={null} /> },
  widget('RepresentativeCharacterWidget · 기본', 358, 100, () => <RepresentativeCharacterWidget data={TODAY} />),
  widget('RepresentativeCharacterWidget · 빈', 358, 40, () => <RepresentativeCharacterWidget data={EMPTY_TODAY} />),
  widget('RepresentativeCharacterWidget · 넥슨 점검 중 · EXP 를 모름', 358, 100, () => <RepresentativeCharacterWidget data={TODAY_IN_MAINTENANCE} />),
  widget('RepresentativeCharacterWidget · 넥슨 점검 중 · 새 기기라 얼굴도 모름', 358, 100, () => <RepresentativeCharacterWidget data={TODAY_NEW_DEVICE_IN_MAINTENANCE} />),
  widget('QuickLinksWidget', 358, 117, () => <QuickLinksWidget data={TODAY} />),
  widget('MaspiWidget', 358, 44, () => <MaspiWidget data={TODAY} />),
  widget('ResetCountdownWidget', 358, 98, () => <ResetCountdownWidget data={TODAY} />),
  widget('CrystalLimitWidget · 기본', 358, 230, () => <CrystalLimitWidget data={TODAY} />),
  widget('CrystalLimitWidget · 메이플 ID 하나', 358, 112, () => <CrystalLimitWidget data={TODAY_ONE_MAPLE_ID} />),
  widget('CrystalLimitWidget · 빈', 358, 60, () => <CrystalLimitWidget data={EMPTY_TODAY} />),
  widget('NextPartyScheduleWidget · 기본', 358, 184, () => <NextPartyScheduleWidget data={TODAY} />),
  widget('NextPartyScheduleWidget · 빈', 358, 101, () => <NextPartyScheduleWidget data={TODAY_WITHOUT_PARTY} />),
  widget('NextPartyScheduleWidget · 오늘', 358, 361, () => <NextPartyScheduleWidget data={TODAY_TWO_PARTIES} />),
  widget('NextPartyScheduleWidget · 시간 미정', 358, 360, () => <NextPartyScheduleWidget data={TODAY_UNDECIDED} />),
  widget('NextPartyScheduleWidget · 빈 · 시간 미정', 358, 277, () => <NextPartyScheduleWidget data={{ ...TODAY_UNDECIDED, nextParty: [] }} />),
  widget('SharedContentsWidget · 기본', 358, 178, () => <SharedContentsWidget data={TODAY} />),
  widget('SharedContentsWidget · 빈', 358, 40, () => <SharedContentsWidget data={{ ...EMPTY_TODAY, sharedContents: [] }} />),
  widget('RemainingScheduleWidget · 기본', 358, 350, () => <RemainingScheduleWidget data={TODAY} />),
  widget('RemainingScheduleWidget · 주간 · 남음 펼침', 358, 483, () => <RemainingScheduleWidget data={TODAY} initialCycle="주간" initialExpandedOcid={SENA.ocid} />),
  widget('RemainingScheduleWidget · 주간 · CLEAR 펼침', 358, 413, () => (
    <RemainingScheduleWidget data={TODAY} initialCycle="주간" initialExpandedOcid={KANG_EUNHO.ocid} />
  )),
  widget('RemainingScheduleWidget · 오류', 358, 350, () => <RemainingScheduleWidget data={TODAY_WITH_ISSUES} />),
  widget('RemainingScheduleWidget · 빈', 358, 74, () => <RemainingScheduleWidget data={EMPTY_TODAY} />),
  widget('WeeklyIncomeWidget · 기본', 358, 322, () => <WeeklyIncomeWidget data={TODAY} />),
  widget('WeeklyIncomeWidget · 빈', 358, 154, () => <WeeklyIncomeWidget data={EMPTY_TODAY} />),
  widget('TopValuableItemWidget · 기본', 173, 65, () => <TopValuableItemWidget data={TODAY} />),
  widget('TopValuableItemWidget · 빈', 173, 64, () => <TopValuableItemWidget data={EMPTY_TODAY} />),
  widget('UnpricedDropsWidget', 173, 87, () => <UnpricedDropsWidget data={TODAY} />),
]

const LAYER_ITEMS: readonly PartItem[] = [
  ...UPDATE_STATES.map(([name, state, height]) => layer(`UpdatePromptModal · ${name}`, height + 80, () => updatePrompt(state))),
  layer('UpdatePromptModal · 스토어 업데이트 필요', 299, () => updatePrompt({ status: 'store-required' })),
  layer('WorldLeapNoticeModal · 1캐릭터', 302, () => <WorldLeapNoticeModal notices={WORLD_LEAP_ONE} />),
  layer('WorldLeapNoticeModal · 5캐릭터', 581, () => <WorldLeapNoticeModal notices={WORLD_LEAP_FIVE} />),
  layer('MvpGradeModal · 이번 주 확인', 623, () => mvpGrade(WEEKLY_ASK, [MAIN_BLACK, SECOND_NORMAL])),
  layer('MvpGradeModal · 새 메이플 ID', 461, () =>
    mvpGrade({ kind: 'newId', accountIds: [DEMO_SECOND_MAPLE_ID], bulk: false }, [mvpAccount(JINGYEOK_CANNON, 2, null)]),
  ),
  layer('MvpGradeModal · 등급 고르기', 668, () =>
    mvpGrade({ kind: 'select', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID], bulk: true }, [mvpAccount(KANG_EUNHO, 4, null), mvpAccount(JINGYEOK_CANNON, 2, null)]),
  ),
  layer('MvpGradeModal · 바뀐 등급 고르기', 444, () =>
    mvpGrade({ kind: 'weekly', accountIds: [DEMO_SECOND_MAPLE_ID] }, [mvpAccount(JINGYEOK_CANNON, 2, 'bronze')], {
      initialScreen: 'pick',
      initialGrades: { [DEMO_SECOND_MAPLE_ID]: 'normal' },
    }),
  ),
  layer('MvpGradeModal · 확인', 759, () =>
    mvpGrade({ kind: 'select', accountIds: [DEMO_MAPLE_ID, DEMO_SECOND_MAPLE_ID], bulk: true }, [mvpAccount(KANG_EUNHO, 4, null), mvpAccount(JINGYEOK_CANNON, 2, null)], {
      initialScreen: 'confirm',
      initialGrades: { [DEMO_MAPLE_ID]: 'black' },
    }),
  ),
  layer('DataStartDateAskModal', 324, () => (
    <DataStartDateAskModal
      scene={{ selected: historyFloorDateKey('2026-11-26'), range: dataStartChoiceRange('2026-11-26', { cashbookDateKey: null, bossDateKey: null }) }}
    />
  )),
  layer('QuickLinksSheet', 749, () => <QuickLinksSheet config={QUICK_LINKS} onClose={noop} />),
  layer('FigureMotionSheet · 행동', 749, () => figureMotion('action')),
  layer('FigureMotionSheet · 표정', 749, () => figureMotion('emotion')),
  layer('NexonLinkSheet', 223, () => <NexonLinkSheet onClose={noop} onSignIn={noop} />),
  layer('TodayScreen · FaqSheet', 469, () => <FaqOf sheet="today" />),
  layer('SettlementBanner · FaqSheet', 524, () => <FaqOf sheet="settlement" />),
  layer('NexonMaintenanceBanner · FaqSheet', 449, () => <FaqOf sheet="nexon-maintenance" />),
  layer('MvpGradeOnboarding · FaqSheet', 200, () => <FaqOf sheet="mvp-grade-confirm" />),
]

/** 첫 회차를 불러오는 장면의 진행. 로딩 장면과 창 목록의 칸이 함께 쓴다 */
const FIRST_LOADING = { done: 2, total: 6 }

/** App/Modal 에 놓는 창 칸. 창 · 시트 칸에 로딩 장면에만 그린 불러오기 창을 더한다 */
export const MODAL_ITEMS: readonly PartItem[] = [...LAYER_ITEMS, layer('TodayLoadingModal', 213, () => <TodayLoadingModal loading={FIRST_LOADING} />)]

/** 탭 화면의 기본 장면을 그리는 테마. 앱의 테마 전부다 */
const ALL_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일', '레테', '렌', '엔젤릭버스터', '검은마법사']
/** 상태와 창을 그리는 테마. 라이트 하나 · 다크 하나다 */
const TWO_THEMES: readonly ThemeName[] = ['머쉬맘', '혼테일']

/** Figma 프레임에서 잰 굴린 거리. 다음 파티 스케줄이 화면 가운데에 서는 자리다 */
const MIDDLE_SCROLL = 474
/** 남은 스케줄의 실패한 줄이 보이는 자리 */
const ISSUE_SCROLL = 1026

/** 태블릿의 장면. `App/태블릿` 페이지가 이 페이지의 줄에 놓는다 */
export const TABLET_SCENES: readonly TabletScene[] = [
  { ...todayScene('세로 맨 위', TODAY, 'top'), device: 'tablet-port' },
  { ...todayScene('세로 맨 아래', TODAY, 'bottom'), device: 'tablet-port' },
  { ...todayScene('가로 맨 위', TODAY, 'top'), device: 'tablet-land' },
  { ...todayScene('가로 맨 아래', TODAY, 'bottom'), device: 'tablet-land' },
]

export const page: CanvasPage = {
  name: 'App/today',
  rows: [
    [
      { kind: 'parts', id: 'today-parts', title: 'today · 부품', width: 1640, items: PARTS_ITEMS },
      { kind: 'parts', id: 'today-layers', title: 'today · 창 · 시트', width: 3520, items: LAYER_ITEMS },
    ],
    [
      {
        kind: 'screens',
        id: 'today-screen',
        title: 'today · 화면',
        themes: ALL_THEMES,
        scenes: [todayScene('맨 위', TODAY, 'top'), todayScene('맨 아래', TODAY, 'bottom'), todayScene('가운데 (다음 파티 스케줄)', TODAY, MIDDLE_SCROLL)],
      },
      {
        kind: 'screens',
        id: 'today-state',
        title: 'today · 상태',
        themes: TWO_THEMES,
        scenes: [
          todayScene('빈 화면 (추적 중인 캐릭터 없음)', EMPTY_TODAY, 'top'),
          todayScene('로딩 (첫 회차 불러오는 중)', TODAY, 'top', <TodayLoadingModal loading={FIRST_LOADING} />),
          todayScene('오류 (동기화 실패 · 조회 불가)', TODAY_WITH_ISSUES, ISSUE_SCROLL),
          todayScene('다음 파티 스케줄 없음 (맨 아래 줄 등록 칸)', TODAY_WITHOUT_PARTY, 'bottom'),
          todayScene('오늘 회차 둘 · 메모 (다음 파티 스케줄)', TODAY_TWO_PARTIES, MIDDLE_SCROLL),
        ],
      },
      {
        kind: 'screens',
        id: 'today-modal',
        title: 'today · 모달',
        themes: TWO_THEMES,
        scenes: [
          modalScene('MVP 등급 · 이번 주 확인', mvpGrade(WEEKLY_ASK, [MAIN_BLACK, SECOND_NORMAL])),
          modalScene('MVP 등급 · 새 메이플 ID', mvpGrade({ kind: 'newId', accountIds: [DEMO_SECOND_MAPLE_ID], bulk: false }, [mvpAccount(JINGYEOK_CANNON, 2, null)])),
          ...UPDATE_STATES.map(([name, state]) => modalScene(`업데이트 · ${name}`, updatePrompt(state))),
          modalScene('월드 이전 안내 · 1캐릭터', <WorldLeapNoticeModal notices={WORLD_LEAP_ONE} />),
          modalScene('월드 이전 안내 · 5캐릭터', <WorldLeapNoticeModal notices={WORLD_LEAP_FIVE} />),
          modalScene('빠른 이동 편집', <QuickLinksSheet config={QUICK_LINKS} onClose={noop} />),
          modalScene('대표 캐릭터 동작 · 행동', figureMotion('action')),
          modalScene('대표 캐릭터 동작 · 표정', figureMotion('emotion')),
        ],
      },
    ],
  ],
}
