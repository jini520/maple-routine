/**
 * Figma `Web/today` 페이지의 캔버스 화면과 그 화면이 쓰는 데모 값. 페이지 섹션과 위젯 섹션마다 캔버스 화면 하나이고, 좁음 · 중간 폭의
 * 페이지는 끝에 둔다. Figma 의 `today · 부품` 섹션은 위젯 섹션과 페이지 섹션에 같은 부품이 모두 그려져 있어 옮기지 않는다. 값은 Figma 화면에
 * 그려 둔 그대로이고, 이름은 게임 데이터 fixture 에서 읽는다. Figma 줄 머리에 `지은 값` 이라고 적힌 장면은 Figma 가 지은 값을 그대로 쓴다
 */
import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import type { ChecklistBoss, ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import { SETTLEMENT_BANNER_DETAIL_TODAY } from '@maple-routine/core/features/settlement/banner-text'
import { shownOccurrences } from '@maple-routine/core/features/today/next-party'
import {
  type CrystalMapleIdView,
  type NextPartyView,
  type RepresentativeView,
  type ScheduleRowView,
  type SharedContentGroupView,
  type SharedMapleIdContentsView,
  type TodayViewModel,
  type UndecidedPartyView,
  buildTodayViewModel,
} from '@maple-routine/core/features/today/view-model'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { contentCategoryNameOf } from '@maple-routine/core/lib/scheduler/content-categories'
import { contentShortNameOf } from '@maple-routine/core/lib/scheduler/contents'
import type { FigureMotion } from '@maple-routine/core/types/figure-motion'
import type { ContentCategoryKey } from '@maple-routine/core/types/game-data'
import type { BossDifficulty } from '@maple-routine/core/types/scheduler'

import { pageCountOf, pageItems } from '../../src/lib/paging'
import { CrystalSalesWidget } from '../../src/components/organisms/CrystalSalesWidget'
import { FigureMotionModal } from '../../src/components/organisms/FigureMotionModal'
import { NextPartyWidget } from '../../src/components/organisms/NextPartyWidget'
import { RemainingScheduleWidget } from '../../src/components/organisms/RemainingScheduleWidget'
import { RepresentativeWidget } from '../../src/components/organisms/RepresentativeWidget'
import { SharedContentWidget } from '../../src/components/organisms/SharedContentWidget'
import { StatusStrips } from '../../src/components/organisms/StatusStrips'
import { TodayGreeting } from '../../src/components/organisms/TodayGreeting'
import { TopPriceWidget } from '../../src/components/organisms/TopPriceWidget'
import { UnpricedWidget } from '../../src/components/organisms/UnpricedWidget'
import { WeeklyIncomeWidget } from '../../src/components/organisms/WeeklyIncomeWidget'
import { TodayBody } from '../../src/components/templates/TodayBody'
import type { WebTheme } from '../../src/theme/theme-boot'
import {
  ADELE,
  CHEONGMYO,
  DEMO_MAPLE_ID,
  DEMO_SECOND_MAPLE_ID,
  demoLookTile,
  JINGYEOK_CANNON,
  KANG_EUNHO,
  SENA,
  TAYO,
  type DemoCharacter,
} from '../demo'
import { AtNow, MASPI, noop, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'

const EOK = 100_000_000

/** 인사 줄의 받은 시각. 보는 기기의 시간대와 상관없이 `18:30:00 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T18:30:00'

/** 공유 컨텐츠 · 결정석 판매의 한 쪽에 놓는 메이플 ID 수. `TodayBody` 와 같은 값이다 */
const MAPLE_IDS_PER_PAGE = 3

/** 아무 기록도 없는 뷰 모델. 초기화 시각은 장면의 지금으로 이것이 센다 */
const EMPTY_TODAY: TodayViewModel = buildTodayViewModel({
  now: new Date(SCENE_NOW),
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
  quickLinks: { rows: 1, ids: [] },
  figureMotions: {},
  maspi: null,
  mapleIds: null,
  selectedSharedMapleId: null,
  nexonMaintenance: false,
})

function quest(contentKey: string, done: boolean, score: number | null = null): ChecklistQuest {
  return { contentKey, name: contentShortNameOf(contentKey, contentKey), done, score }
}

function boss(bossKey: string, difficulty: BossDifficulty, done: boolean): ChecklistBoss {
  return { bossKey, name: bossNameOf(bossKey, bossKey), difficulty, done }
}

/** 캐릭터마다 추적하는 일일 퀘스트. Figma 남은 스케줄의 일일 열이 그린 지역이다 */
const DAILY: Readonly<Record<string, readonly string[]>> = {
  [ADELE.ocid]: ['daily_quest_tallahart', 'daily_quest_geardrak'],
  [KANG_EUNHO.ocid]: ['daily_quest_odium', 'daily_quest_dowonkyung', 'daily_quest_arteria', 'daily_quest_carcion'],
  [JINGYEOK_CANNON.ocid]: ['daily_quest_arcs', 'daily_quest_odium', 'daily_quest_dowonkyung', 'daily_quest_arteria', 'daily_quest_carcion'],
  [SENA.ocid]: ['daily_quest_carcion'],
  [CHEONGMYO.ocid]: ['daily_quest_arcs', 'daily_quest_odium', 'daily_quest_dowonkyung', 'daily_quest_arteria', 'daily_quest_carcion'],
  [TAYO.ocid]: [
    'daily_quest_road_of_vanishing',
    'daily_quest_chew_chew',
    'daily_quest_lacheln',
    'daily_quest_arcana',
    'daily_quest_morass',
    'daily_quest_esfera',
    'daily_quest_moon_bridge',
    'daily_quest_labyrinth_of_suffering',
    'daily_quest_limen',
    'daily_quest_cernium',
    'daily_quest_arcs',
  ],
}

/** 게임 내 스케줄러에 등록한 주간 보스 열둘. 주간 장면에서 모두 잡았다 */
const WEEKLY_BOSSES: readonly (readonly [string, BossDifficulty])[] = [
  ['lotus', 'extreme'],
  ['verus_hilla', 'hard'],
  ['darknell', 'hard'],
  ['chosen_seren', 'extreme'],
  ['guardian_kalos', 'extreme'],
  ['first_adversary', 'extreme'],
  ['kaling', 'extreme'],
  ['radiant_malefic_star', 'hard'],
  ['bellona', 'hard'],
  ['limbo', 'extreme'],
  ['bardrix', 'extreme'],
  ['jupiter', 'hard'],
]

/** 한 캐릭터의 남은 것. `left` 는 남은 일일 퀘스트 · 주간 퀘스트 · 주간 보스 · 월간 보스다 */
interface RowPlan {
  readonly dailyLeft?: readonly string[]
  readonly weekly?: readonly ChecklistQuest[]
  /** 남은 주간 보스. 등록한 열둘 가운데 이 key 들은 남은 보스로 바꿔 놓고 나머지는 잡은 것이다 */
  readonly weeklyBossesLeft?: readonly (readonly [string, BossDifficulty])[]
  /** 주간 보스를 추적하지 않는 캐릭터 */
  readonly noWeeklyBosses?: boolean
  readonly monthly?: readonly ChecklistBoss[]
}

function scheduleRow(character: DemoCharacter, plan: RowPlan = {}): ScheduleRowView {
  const dailyLeft = plan.dailyLeft ?? []
  const daily = (DAILY[character.ocid] ?? []).map((contentKey) => quest(contentKey, !dailyLeft.includes(contentKey)))
  const leftKeys = new Set((plan.weeklyBossesLeft ?? []).map(([key]) => key))
  const weeklyBosses = plan.noWeeklyBosses
    ? []
    : [
        ...(plan.weeklyBossesLeft ?? []).map(([key, difficulty]) => boss(key, difficulty, false)),
        ...WEEKLY_BOSSES.filter(([key]) => !leftKeys.has(key)).map(([key, difficulty]) => boss(key, difficulty, true)),
      ]
  const weekly = [...(plan.weekly ?? [])]
  const monthly = [...(plan.monthly ?? [])]
  const remainingBosses = weeklyBosses.filter((one) => !one.done)
  return {
    ocid: character.ocid,
    characterName: character.name,
    imageUrl: character.imageUrl,
    worldKey: character.worldKey,
    checklist: {
      daily,
      weekly,
      weeklyBosses,
      weeklyBossTally: { remaining: remainingBosses.length, total: weeklyBosses.length },
      monthlyBosses: monthly,
    },
    dailyNames: daily.filter((item) => !item.done).map((item) => item.name),
    weeklyNames: weekly.filter((item) => !item.done).map((item) => item.name),
    weeklyBosses: remainingBosses,
    weeklyBossRemainingCount: remainingBosses.length,
    monthlyBosses: monthly.filter((item) => !item.done),
    syncIssue: null,
  }
}

const UNDERGROUND = (score: number, done: boolean): ChecklistQuest => quest('guild_underground_waterway', done, score)
const FAITHFUL = (done: boolean): ChecklistQuest => quest('weekly_quest_faithful_investigation_reward', done)
const BLACK_MAGE = (done: boolean): ChecklistBoss => boss('black_mage', 'hard', done)

/** 데모 값의 남은 스케줄. 일일은 모두 끝냈고, 주간은 보스를 모두 잡았고, 월간은 검은 마법사가 둘 남았다 */
const SCHEDULE: ScheduleRowView[] = [
  scheduleRow(ADELE, { weekly: [UNDERGROUND(52480, true)], monthly: [BLACK_MAGE(true)] }),
  scheduleRow(KANG_EUNHO, { monthly: [BLACK_MAGE(true)] }),
  scheduleRow(JINGYEOK_CANNON, { monthly: [BLACK_MAGE(false)] }),
  scheduleRow(SENA, { monthly: [BLACK_MAGE(true)] }),
  scheduleRow(CHEONGMYO, { monthly: [BLACK_MAGE(false)] }),
  scheduleRow(TAYO, { weekly: [FAITHFUL(true)], noWeeklyBosses: true }),
]

/** 일일이 남은 장면(지은 값). 타요는 여섯, 진격캐넌은 둘, 세나는 하나가 남았다 */
const DAILY_LEFT: ScheduleRowView[] = [
  scheduleRow(ADELE),
  scheduleRow(KANG_EUNHO),
  scheduleRow(JINGYEOK_CANNON, { dailyLeft: ['daily_quest_arteria', 'daily_quest_carcion'] }),
  scheduleRow(SENA, { dailyLeft: ['daily_quest_carcion'] }),
  scheduleRow(CHEONGMYO),
  scheduleRow(TAYO, {
    dailyLeft: ['daily_quest_morass', 'daily_quest_moon_bridge', 'daily_quest_labyrinth_of_suffering', 'daily_quest_limen', 'daily_quest_cernium', 'daily_quest_arcs'],
  }),
]

/** 주간이 남은 장면(지은 값). 강은호 · 세나 · 청묘는 보스가, 아델 · 타요는 퀘스트가 남았다 */
const KANG_EUNHO_WEEKLY_LEFT = scheduleRow(KANG_EUNHO, {
  weeklyBossesLeft: [
    ['guardian_kalos', 'normal'],
    ['first_adversary', 'normal'],
    ['kaling', 'easy'],
    ['radiant_malefic_star', 'normal'],
    ['bellona', 'easy'],
  ],
})
const ADELE_WEEKLY_LEFT = scheduleRow(ADELE, { weekly: [UNDERGROUND(0, false)] })
const WEEKLY_LEFT: ScheduleRowView[] = [
  ADELE_WEEKLY_LEFT,
  KANG_EUNHO_WEEKLY_LEFT,
  scheduleRow(JINGYEOK_CANNON),
  scheduleRow(SENA, {
    weeklyBossesLeft: [
      ['chosen_seren', 'hard'],
      ['guardian_kalos', 'normal'],
      ['first_adversary', 'normal'],
    ],
  }),
  scheduleRow(CHEONGMYO, {
    weeklyBossesLeft: [
      ['kaling', 'easy'],
      ['bellona', 'easy'],
    ],
  }),
  scheduleRow(TAYO, { weekly: [FAITHFUL(false)], noWeeklyBosses: true }),
]

function sharedGroup(
  category: ContentCategoryKey,
  items: readonly (readonly [string, 'complete' | 'closed' | 'left', { now: number; max: number } | null])[],
  weeklyLimit: { now: number; max: number } | null,
): SharedContentGroupView {
  return {
    category,
    label: contentCategoryNameOf(category),
    items: items.map(([contentKey, state, count]) => ({
      contentKey,
      shortName: contentShortNameOf(contentKey, contentKey),
      count,
      isComplete: state === 'complete',
      isWeeklyLimitClosed: state === 'closed',
    })),
    weeklyLimit,
  }
}

const EPIC_DUNGEONS = ['epic_dungeon_high_mountain', 'epic_dungeon_angler_company', 'epic_dungeon_nightmare_paradise', 'epic_dungeon_aurum_regis'] as const

/** 에픽 던전 칸. 앞에서 `cleared` 개를 끝냈고, 주간 한도(3)가 차면 남은 줄이 막힌다 */
function epicGroup(cleared: number): SharedContentGroupView {
  return sharedGroup(
    'epic_dungeon',
    EPIC_DUNGEONS.map((key, index) => [key, index < cleared ? 'complete' : cleared >= 3 ? 'closed' : 'left', null] as const),
    { now: cleared, max: 3 },
  )
}

function monsterParkGroup(done: boolean, dailyCount: { now: number; max: number } | null): SharedContentGroupView {
  const state = done ? 'complete' : 'left'
  return sharedGroup(
    'monster_park',
    [
      ['monster_park', state, dailyCount],
      ['monster_park_extreme', state, null],
    ],
    null,
  )
}

const MAIN_SHARED: SharedMapleIdContentsView = { accountId: DEMO_MAPLE_ID, name: '주계정', groups: [monsterParkGroup(true, null), epicGroup(3)] }

/** 데모 값의 공유 컨텐츠. 주계정은 모두 끝냈고 부계정은 몬스터파크 2번을 돌았다 */
const SHARED: SharedMapleIdContentsView[] = [
  MAIN_SHARED,
  { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정', groups: [monsterParkGroup(false, { now: 2, max: 14 }), epicGroup(0)] },
]

/** Figma 가 지은 셋째 메이플 ID 의 이름. 넷째 · 다섯째는 둘째 쪽에 있어 Figma 에 그려지지 않았다 */
const THIRD_MAPLE_ID = '메이플ID-as23on23'
const MORE_MAPLE_IDS = [THIRD_MAPLE_ID, '메이플ID-4', '메이플ID-5'] as const

/** 메이플 ID 가 다섯인 공유 컨텐츠(셋째부터 지은 값) */
const SHARED_FIVE: SharedMapleIdContentsView[] = [
  MAIN_SHARED,
  { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정', groups: [monsterParkGroup(false, null), epicGroup(1)] },
  ...MORE_MAPLE_IDS.map((name) => ({ accountId: name, name, groups: [monsterParkGroup(false, null), epicGroup(0)] })),
]

function crystalLine(key: string, name: string, cleared: number) {
  return { key, name, cleared, limit: 90 }
}

/** 데모 값의 결정석 판매. 주계정은 일반 월드 한도, 부계정은 루나 한도를 그린다 */
const CRYSTAL: CrystalMapleIdView[] = [
  { accountId: DEMO_MAPLE_ID, name: '주계정', lines: [crystalLine('normal', '일반 월드', 9)] },
  { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정', lines: [crystalLine('luna', '루나', 5)] },
]

/** 메이플 ID 가 다섯이고 챌린저스 한도가 있는 결정석 판매(챌린저스와 셋째부터 지은 값) */
const CRYSTAL_FIVE: CrystalMapleIdView[] = [
  { accountId: DEMO_MAPLE_ID, name: '주계정', lines: [crystalLine('normal', '일반 월드', 60), crystalLine('challengers', '챌린저스', 30)] },
  { accountId: DEMO_SECOND_MAPLE_ID, name: '부계정', lines: [crystalLine('normal', '일반 월드', 0), crystalLine('challengers', '챌린저스', 12)] },
  ...MORE_MAPLE_IDS.map((name) => ({ accountId: name, name, lines: [crystalLine('normal', '일반 월드', 24)] })),
]

function occurrence(id: string, start: string, end: string, minutes: number, groups: readonly [DemoCharacter, readonly (readonly [string, BossDifficulty])[]][], memo?: string): NextPartyView {
  const startsAtMs = Date.parse(`${start}+09:00`)
  return {
    appointmentId: id,
    dateKey: start.slice(0, 10),
    timeKst: start.slice(11, 16),
    endClock: end,
    startsAtMs,
    endsAtMs: startsAtMs + minutes * 60_000,
    groups: groups.map(([character, bosses]) => ({
      ocid: character.ocid,
      name: character.name,
      imageUrl: character.imageUrl,
      worldKey: character.worldKey,
      bosses: bosses.map(([bossKey, difficulty]) => ({ bossKey, difficulty, ocid: character.ocid })),
    })),
    leadMinutes: 10,
    repeats: true,
    ...(memo === undefined ? {} : { memo }),
  }
}

/** 데모 값의 다음 파티 스케줄. 내일 14:00 유피테르 회차이고 강은호 · 진격캐넌은 검은 마법사도 함께 간다 */
const NEXT_PARTY: NextPartyView[] = [
  occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a02', '2026-11-27T14:00:00', '16:00', 120, [
    [KANG_EUNHO, [['jupiter', 'hard'], ['black_mage', 'extreme']]],
    [JINGYEOK_CANNON, [['jupiter', 'hard'], ['black_mage', 'extreme']]],
    [CHEONGMYO, [['jupiter', 'hard']]],
    [SENA, [['jupiter', 'hard']]],
  ]),
]

/** 아델 혼자 여섯 보스를 도는 회차의 캐릭터 칸 */
const ADELE_SIX: readonly (readonly [string, BossDifficulty])[] = [
  ['chosen_seren', 'extreme'],
  ['first_adversary', 'hard'],
  ['kaling', 'hard'],
  ['radiant_malefic_star', 'hard'],
  ['limbo', 'hard'],
  ['bardrix', 'normal'],
]
const LOTUS_PARTY: readonly (readonly [string, BossDifficulty])[] = [
  ['lotus', 'extreme'],
  ['radiant_malefic_star', 'normal'],
]

/** 오늘 남은 회차 둘(21:00 회차와 메모는 지은 값). 뒤 회차에 메모가 있다 */
const TODAY_PARTIES: NextPartyView[] = [
  occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a07', '2026-11-26T21:00:00', '22:45', 105, [[ADELE, ADELE_SIX]]),
  occurrence(
    '2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a08',
    '2026-11-26T23:00:00',
    '00:30',
    90,
    [
      [ADELE, [['guardian_kalos', 'chaos']]],
      [KANG_EUNHO, LOTUS_PARTY],
      [JINGYEOK_CANNON, LOTUS_PARTY],
      [SENA, LOTUS_PARTY],
    ],
    '디스코드 2번 방에서 모여요. 끝나고 칼로스 트라이까지 하고 해산하니까 시간 넉넉히 비워 두세요',
  ),
]

/** 보스가 많은 회차(지은 값). 아델은 여섯, 강은호는 셋을 돈다 */
const MANY_BOSSES: NextPartyView[] = [
  occurrence('2f0c6a1e-7b3d-4e58-9a10-0d3e5c7b9a09', '2026-11-28T23:00:00', '00:30', 90, [
    [ADELE, ADELE_SIX],
    [KANG_EUNHO, [...LOTUS_PARTY, ['first_adversary', 'hard']]],
    [JINGYEOK_CANNON, LOTUS_PARTY],
    [SENA, LOTUS_PARTY],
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

/** 이번 주 수입. 캐릭터마다의 순수익이 Figma 순위의 +319.4억 · +54.09억 · +43.18억이고, 합이 +439.2억 · −5.07억이다 */
const WEEKLY_CHARACTERS = [
  incomeOf(KANG_EUNHO, 290.2, 31.6, 2.4),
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

/** Figma today 페이지의 뷰 모델 */
const TODAY: TodayViewModel = {
  ...EMPTY_TODAY,
  representative: {
    ocid: ADELE.ocid,
    name: ADELE.name,
    level: ADELE.level,
    imageUrl: ADELE.imageUrl,
    worldKey: ADELE.worldKey,
    jobClass: ADELE.jobClass,
    guildName: '리더',
    expRate: 37.265,
    unavailable: false,
    motion: DEFAULT_FIGURE_MOTION,
  },
  maspi: MASPI,
  sharedContents: MAIN_SHARED.groups,
  sharedMapleIds: SHARED.flatMap(({ accountId, name }) => (accountId === null ? [] : [{ accountId, name }])),
  selectedSharedMapleId: MAIN_SHARED.accountId,
  sharedContentsByMapleId: SHARED,
  schedule: SCHEDULE,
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
  unpricedCount: 1,
  crystalLimits: CRYSTAL,
  nextParty: NEXT_PARTY,
}

/** 위젯 섹션의 줄 하나. 시각 상자 안에서 그려야 남은 시간이 장면의 지금으로 선다 */
function widget(name: string, width: number, height: number, render: () => React.ReactNode): Scene {
  return { name, width, height, render: () => <AtNow>{render()}</AtNow> }
}

function widgetBoard(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: ['light'], items }
}

/** 공유 컨텐츠 · 결정석 판매의 첫 쪽 */
function firstPage<T>(mapleIds: readonly T[]) {
  return { page: 0, pageCount: pageCountOf(mapleIds.length, MAPLE_IDS_PER_PAGE), items: pageItems(mapleIds, 0, MAPLE_IDS_PER_PAGE) }
}

function shared(mapleIds: readonly SharedMapleIdContentsView[]): React.ReactNode {
  const shown = firstPage(mapleIds)
  return <SharedContentWidget mapleIds={shown.items} page={shown.page} pageCount={shown.pageCount} onPage={noop} />
}

function crystal(mapleIds: readonly CrystalMapleIdView[]): React.ReactNode {
  const shown = firstPage(mapleIds)
  return <CrystalSalesWidget mapleIds={shown.items} page={shown.page} pageCount={shown.pageCount} onPage={noop} />
}

/** 이번 주 시간을 정하지 않은 파티 둘. 파티 스케줄 캔버스의 시간 미정인 파티와 같다 */
const UNDECIDED_PARTIES: readonly UndecidedPartyView[] = [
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

function nextParty(occurrences: readonly NextPartyView[], undecided: readonly UndecidedPartyView[] = []): React.ReactNode {
  return <NextPartyWidget occurrences={shownOccurrences(occurrences, SCENE_NOW)} undecided={undecided} nowMs={SCENE_NOW} />
}

/** 캐릭터가 적을 때의 장면이 쓰는 캐릭터 하나 · 둘의 줄 */
const ONE_WEEKLY = [KANG_EUNHO_WEEKLY_LEFT]
const TWO_WEEKLY = [KANG_EUNHO_WEEKLY_LEFT, ADELE_WEEKLY_LEFT]
const TAYO_DAILY_LEFT = DAILY_LEFT.filter((row) => row.ocid === TAYO.ocid)
const TWO_DAILY = DAILY_LEFT.filter((row) => row.ocid === TAYO.ocid || row.ocid === JINGYEOK_CANNON.ocid)
/** 일곱 명이 넘는 장면. 데모 캐릭터가 여섯이라 앞의 둘을 한 번 더 놓는다 */
const EIGHT_WEEKLY = [...WEEKLY_LEFT, ...WEEKLY_LEFT.slice(0, 2).map((row) => ({ ...row, ocid: `${row.ocid}-again` }))]

/** 동작 창 장면에서 고른 값. 서기 1 에 한손 휘두르기 1 을 더 고른 것이다(지은 값) */
const PICKED_MOTION: FigureMotion = { actions: ['A00', 'A13'], emotions: ['E00'], durationMs: 5000, rest: false }

/** 대표 캐릭터 동작 창. 캔버스는 넥슨 프레임을 받을 수 없어 칸에 아델의 칸 그림을 넣는다 */
function MotionModal() {
  return <FigureMotionModal name={ADELE.name} imageUrl={ADELE.imageUrl} motion={PICKED_MOTION} tileArt={demoLookTile} onApply={noop} onClose={noop} />
}

/** today 한 장. `children` 은 배선처럼 본문 뒤에 띄우는 창이다 */
function TodayPage({
  theme,
  strips,
  children,
}: {
  readonly theme: WebTheme
  /** 본문 위에 선 띠 */
  readonly strips?: React.ReactNode
  readonly children?: React.ReactNode
}): React.JSX.Element {
  return (
    <WebPage pathname="/today" theme={theme}>
      {strips}
      <TodayBody view={TODAY} fetchedAt={FETCHED_AT} party={shownOccurrences(TODAY.nextParty, SCENE_NOW)} partyNowMs={SCENE_NOW} onOpenMotion={noop} onSelectSharedMapleId={noop} />
      {children}
    </WebPage>
  )
}

/** 넥슨 점검 띠. 결산이 겹치면 결산 띠가 그 위에 선다 */
const MAINTENANCE_STRIP = <StatusStrips settlement={null} maintenance={{ scope: 'game', onClose: noop }} />
const BOTH_STRIPS = (
  <StatusStrips settlement={{ detail: SETTLEMENT_BANNER_DETAIL_TODAY, onClose: noop }} maintenance={{ scope: 'game', onClose: noop }} />
)

/** 넥슨이 점검 중이라 EXP 와 길드를 받지 못한 대표 캐릭터. 새 기기는 얼굴도 모른다 */
const WITHOUT_EXP: RepresentativeView | null = TODAY.representative && { ...TODAY.representative, expRate: undefined, guildName: undefined }
const WITHOUT_FACE: RepresentativeView | null = WITHOUT_EXP && { ...WITHOUT_EXP, imageUrl: null }

function greeting(representative: RepresentativeView | null): React.ReactNode {
  return (
    <TodayGreeting
      representative={representative}
      awaitsInfo
      fetchedAt={FETCHED_AT}
      dailyResetAtMs={TODAY.resets.daily.atMs}
      weeklyResetAtMs={TODAY.resets.weekly.atMs}
      onOpenMotion={noop}
    />
  )
}

/**
 * 화면 한 장으로 자른 today 위에 동작 창을 띄운 장면
 * @param names 그린 뒤 차례로 누를 단추
 */
function overToday(name: string, names: readonly string[] = []): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height: VIEWPORT_HEIGHT,
    render: (theme) => (
      <Pressed names={names}>
        <TodayPage theme={theme}>
          <MotionModal />
        </TodayPage>
      </Pressed>
    ),
  }
}

const MODALS: readonly Scene[] = [
  windowScene('FigureMotionModal · 웹 · 행동', 720, 905, () => <MotionModal />),
  windowScene('FigureMotionModal · 웹 · 표정', 720, 905, () => (
    <Pressed names={['표정 1/5']}>
      <MotionModal />
    </Pressed>
  )),
]

export const page: CanvasPage = {
  name: 'Web/today',
  rows: [
    [
      {
        id: 'web-today-page',
        title: 'today · 페이지',
        themes: ['light', 'dark'],
        items: [
          {
            name: 'today',
            width: PAGE_WIDTH,
            height: 2054,
            render: (theme) => <TodayPage theme={theme} />,
          },
          {
            name: '넥슨 점검 띠',
            width: PAGE_WIDTH,
            height: VIEWPORT_HEIGHT,
            render: (theme) => <TodayPage theme={theme} strips={MAINTENANCE_STRIP} />,
          },
          {
            name: '결산과 넥슨 점검이 겹칠 때의 띠 둘',
            width: PAGE_WIDTH,
            height: VIEWPORT_HEIGHT,
            render: (theme) => <TodayPage theme={theme} strips={BOTH_STRIPS} />,
          },
        ],
      },
      {
        id: 'web-today-motion',
        title: 'today · 대표 캐릭터 동작 창',
        themes: ['light', 'dark'],
        items: [overToday('전신 그림 칸을 누르면 뜨는 창 · 행동(고른 행동은 지은 값)'), overToday('표정 쪽(고른 표정은 지은 값)', ['표정 1/5'])],
      },
    ],
    [
      widgetBoard('web-today-greeting', 'today · 위젯 · 인사', [
        widget('데모 값', 1200, 210, () => (
          <TodayGreeting
            awaitsInfo={false}
            representative={TODAY.representative}
            fetchedAt={FETCHED_AT}
            dailyResetAtMs={TODAY.resets.daily.atMs}
            weeklyResetAtMs={TODAY.resets.weekly.atMs}
            onOpenMotion={noop}
          />
        )),
        widget('넥슨 점검 중 · EXP 를 모름', 1200, 210, () => greeting(WITHOUT_EXP)),
        widget('넥슨 점검 중 · 새 기기라 얼굴도 모름', 1200, 210, () => greeting(WITHOUT_FACE)),
        { ...widget('좁은 폭 카드 · 넥슨 점검 중 · EXP 를 모름', 358, 104, () => <RepresentativeWidget representative={WITHOUT_EXP} awaitsInfo onOpenMotion={noop} />), frame: 'phone' },
      ]),
      widgetBoard('web-today-shared', 'today · 위젯 · 공유 컨텐츠', [
        widget('메이플 ID 1개 · 판이 내용 높이를 따른다(데모 값의 주계정)', 793, 183, () => shared([MAIN_SHARED])),
        widget('메이플 ID 2개(데모 값)', 793, 312, () => shared(SHARED)),
        widget('메이플 ID 5개 · 3개씩 넘김(메이플 ID 3~5번째는 지은 값)', 793, 471, () => shared(SHARED_FIVE)),
      ]),
      widgetBoard('web-today-crystal', 'today · 위젯 · 결정석 판매', [
        widget('메이플 ID 1개 · 판이 내용 높이를 따른다(데모 값의 주계정)', 391, 183, () => crystal(CRYSTAL.slice(0, 1))),
        widget('메이플 ID 2개 · 일반 월드만(데모 값)', 391, 312, () => crystal(CRYSTAL)),
        widget('메이플 ID 5개 · 3개씩 넘김 · 챌린저스 있음(챌린저스 · 메이플 ID 3~5번째는 지은 값)', 391, 471, () => crystal(CRYSTAL_FIVE)),
      ]),
    ],
    [
      widgetBoard('web-today-remaining', 'today · 위젯 · 남은 스케줄', [
        widget('일일 · 다 끝냄(데모 값)', 1200, 444, () => <RemainingScheduleWidget rows={SCHEDULE} />),
        widget('주간(데모 값)', 1200, 358, () => <RemainingScheduleWidget rows={SCHEDULE} initialCycle="weekly" />),
        widget('월간(데모 값)', 1200, 222, () => <RemainingScheduleWidget rows={SCHEDULE} initialCycle="monthly" />),
        widget('일일 · 남은 것 있음(남은 항목은 지은 값)', 1200, 442, () => <RemainingScheduleWidget rows={DAILY_LEFT} />),
        widget('주간 · 남은 것 있음(남은 항목은 지은 값)', 1200, 410, () => <RemainingScheduleWidget rows={WEEKLY_LEFT} initialCycle="weekly" />),
        widget('캐릭터가 적을 때 · 1캐릭터 · 주간', 1200, 206, () => <RemainingScheduleWidget rows={ONE_WEEKLY} initialCycle="weekly" />),
        widget('캐릭터가 적을 때 · 2캐릭터 · 주간', 1200, 369, () => <RemainingScheduleWidget rows={TWO_WEEKLY} initialCycle="weekly" />),
        widget('캐릭터가 적을 때 · 1캐릭터 · 일일', 1200, 190, () => <RemainingScheduleWidget rows={TAYO_DAILY_LEFT} />),
        widget('캐릭터가 적을 때 · 2캐릭터 · 일일', 1200, 313, () => <RemainingScheduleWidget rows={TWO_DAILY} />),
        // 화살표가 판 끝에서 56 밖으로 나와 장면을 양옆 56 넓힌다.
        widget('일곱 명이 넘을 때 · 주간 · 양옆 화살표(7 · 8번째 열은 데모 캐릭터 둘을 한 번 더 놓음, 남은 항목은 지은 값)', 1312, 410, () => (
          <div className="px-14">
            <RemainingScheduleWidget rows={EIGHT_WEEKLY} initialCycle="weekly" />
          </div>
        )),
      ]),
      widgetBoard('web-today-next-party', 'today · 위젯 · 다음 파티 스케줄', [
        widget('가장 가까운 회차 하나 · 며칠 뒤 · 메모 없음(데모 값)', 1200, 169, () => nextParty(NEXT_PARTY)),
        widget('오늘 회차 둘 · 메모 있음(같은 날 21:00 회차와 메모는 지은 값)', 1200, 331, () => nextParty(TODAY_PARTIES)),
        widget('보스가 많을 때 · 고리 한 줄에 열이 더 필요한 칸은 두 열을 차지하고, 자리가 없으면 다음 줄(지은 값)', 1200, 249, () => nextParty(MANY_BOSSES)),
        widget('이번 주 시간 미정인 파티 둘 · 회차 아래에 넓은 폭 세 열', 1200, 282, () => nextParty(NEXT_PARTY, UNDECIDED_PARTIES)),
        widget('회차 없음 · 이번 주 시간 미정인 파티 둘', 1200, 231, () => nextParty([], UNDECIDED_PARTIES)),
      ]),
    ],
    [
      widgetBoard('web-today-weekly-income', 'today · 위젯 · 이번 주 수입', [widget('데모 값', 793, 261, () => <WeeklyIncomeWidget view={TODAY.weeklyIncome} />)]),
      widgetBoard('web-today-top-price', 'today · 위젯 · 이번 주 최고가', [widget('데모 값', 391, 123, () => <TopPriceWidget item={TODAY.topItem} />)]),
      widgetBoard('web-today-unpriced', 'today · 위젯 · 가격 미입력', [widget('데모 값', 391, 124, () => <UnpricedWidget count={TODAY.unpricedCount} />)]),
    ],
    [
      {
        id: 'web-today-phone',
        title: 'today · 좁은 폭',
        themes: ['light', 'dark'],
        items: [
          narrowScene('phone', 'today · 폭 390', (theme) => <TodayPage theme={theme} />, { height: 2972 }),
          narrowScene('phone', '결산과 넥슨 점검이 겹칠 때의 띠 둘', (theme) => <TodayPage theme={theme} strips={BOTH_STRIPS} />),
          narrowScene('phone', '상단 바의 메뉴 단추를 누르면 오른쪽에서 나오는 메뉴', (theme) => (
            <Pressed names={['메뉴 열기']}>
              <TodayPage theme={theme} />
            </Pressed>
          )),
        ],
      },
      {
        id: 'web-today-mid',
        title: 'today · 중간 폭',
        themes: ['light', 'dark'],
        items: [
          narrowScene('mid', 'today · 폭 820', (theme) => <TodayPage theme={theme} />, { height: 2606 }),
          narrowScene('mid', '결산과 넥슨 점검이 겹칠 때의 띠 둘', (theme) => <TodayPage theme={theme} strips={BOTH_STRIPS} />),
        ],
      },
    ],
  ],
  modals: MODALS,
}
