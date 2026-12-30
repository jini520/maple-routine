// 위젯 테스트가 공유하는 **빈 뷰모델**. 테스트 파일이 아니라 보조 파일이라 `*.test.ts` 가 아니고
// (`jest.config.js` 의 `testMatch` 가 이름으로 거른다), `components/__tests__/render-atom.tsx` 와 같은
// 자리에 있다.
//
// 위젯은 스토어를 모르고 `TodayViewModel` 만 받으므로 **목이 필요 없다**. 값
// 조합이 곧 테스트 입력이다. 그 이득을 실제로 회수하려면 **전부 빈 상태** 하나가 있어야 하고, 각
// 테스트는 자기가 보는 필드만 덮어쓴다.

import { DEFAULT_FIGURE_MOTION } from '@maple-routine/core/features/figure-motion/config'
import { DEFAULT_QUICK_LINKS } from '@maple-routine/core/features/quick-links/config'
import { WEEKLY_CRYSTAL_SALE_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { contentCategoryNameOf, type ContentCategoryKey } from '@maple-routine/core/lib/scheduler/content-categories'

import {
  remainingOfChecklist,
  type ChecklistBoss,
  type ChecklistQuest,
  type RemainingSchedule,
  type ScheduleChecklist,
} from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import type { BossDifficulty } from '@maple-routine/core/types'

import type {
  CrystalLimitView,
  CrystalMapleIdView,
  PricedDropView,
  RepresentativeView,
  ResetCountdown,
  ScheduleRowView,
  SharedContentGroupView,
  SharedContentItemView,
  TodayViewModel,
  WeeklyIncomeCharacterView,
  WeeklyIncomeView,
} from '@maple-routine/core/features/today/view-model'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

export const 빈_뷰모델: TodayViewModel = {
  representative: null,
  awaitsRepresentativeInfo: false,
  sharedContents: [],
  sharedMapleIds: [],
  selectedSharedMapleId: null,
  sharedContentsByMapleId: [],
  schedule: [],
  weeklyIncome: {
    loading: false,
    totals: { incomeMeso: 0, expenseMeso: 0, netMeso: 0 },
    income: [],
    expense: [],
    characters: [],
  },
  topItem: null,
  unpricedCount: 0,
  crystalLimits: [],
  resets: {
    daily: { atMs: 0, remainingMs: 0, periodMs: DAY_MS },
    weekly: { atMs: 0, remainingMs: 0, periodMs: 7 * DAY_MS },
    monthly: { atMs: 0, remainingMs: 0, periodMs: 31 * DAY_MS },
  },
  nextParty: [],
  undecidedParties: [],
  quickLinks: DEFAULT_QUICK_LINKS,
  maspi: null,
}

export function 뷰모델(부분: Partial<TodayViewModel>): TodayViewModel {
  return { ...빈_뷰모델, ...부분 }
}

/** 대표 캐릭터의 그림 주소. 동작 그림의 주소를 이것으로 짓는다 */
export const 대표_얼굴 = 'https://open.api.nexon.com/static/maplestory/character/look/abc'

/** 모든 줄이 채워진 대표 캐릭터. 없는 것을 지우는 테스트가 여기서 하나씩 뺀다. */
export const 대표_캐릭터: RepresentativeView = {
  ocid: 'ocid-대표',
  name: '단풍루틴',
  level: 291,
  imageUrl: 대표_얼굴,
  worldKey: 'scania',
  jobClass: '아크메이지(불,독)',
  guildName: '백호단',
  expRate: 80.3,
  unavailable: false,
  motion: DEFAULT_FIGURE_MOTION,
}

/** 체크리스트의 퀘스트 한 줄. key 를 주면 컨텐츠 표의 지역 아이콘이 실제로 풀린다. 점수는 지하 수로만 든다 */
export function 퀘스트(name: string, contentKey: string | null = null, done = false, score: number | null = null): ChecklistQuest {
  return { contentKey, name, done, score }
}

/** 이름만 다른 퀘스트 여럿. 아이콘을 보지 않는 테스트가 쓴다 */
export function 퀘스트들(...names: string[]): ChecklistQuest[] {
  return names.map((name) => 퀘스트(name))
}

/** 체크리스트의 보스 한 줄 */
export function 보스(name: string, bossKey: string | null, difficulty: BossDifficulty, done = false): ChecklistBoss {
  return { bossKey, name, difficulty, done }
}

/** 남은 것이 넷 다 있고 끝낸 것은 없는 체크리스트. 남은 수가 4 · 3 · 2 · 1 이라 테스트가 글자로 집을 수 있다 */
const 기본_체크리스트: Omit<ScheduleChecklist, 'weeklyBossTally'> = {
  daily: [
    퀘스트('소멸의 여로', 'daily_quest_road_of_vanishing'),
    퀘스트('츄츄 아일랜드', 'daily_quest_chew_chew'),
    퀘스트('레헬른', 'daily_quest_lacheln'),
    퀘스트('아르카나', 'daily_quest_arcana'),
  ],
  weekly: [퀘스트('에르다 스펙트럼', 'erda_spectrum'), 퀘스트('크리티아스', 'weekly_quest_critias'), 퀘스트('헤이븐', 'weekly_quest_haven')],
  weeklyBosses: [보스('스우', 'lotus', 'hard'), 보스('파풀라투스', 'papulatus', 'chaos')],
  monthlyBosses: [보스('검은마법사', 'black_mage', 'hard')],
}

/** 행을 덮는 값. 남은 것 넷은 체크리스트에서 고르므로 따로 받지 않는다 */
export type 스케줄행부분 = Partial<Omit<ScheduleRowView, 'checklist' | keyof RemainingSchedule>> & {
  readonly checklist?: Partial<ScheduleChecklist>
}

/**
 * 남은 스케줄 한 행. **남은 것 넷은 체크리스트에서 고른다**. 뷰모델과 같은 함수로 고르므로 접힌 수와 펼친 본문이 어긋난 입력을 만들 수 없다.
 *
 * 이름은 실제 참조 데이터의 것을 쓴다(지어낸 이름은 지역명만 쓴다 판정을 타지 못한다).
 */
export function 스케줄행(부분: 스케줄행부분 = {}): ScheduleRowView {
  const { checklist: 체크리스트부분, ...나머지 } = 부분
  const 합친것 = { ...기본_체크리스트, ...체크리스트부분 }
  // 주간 한도로 자르는 경우만 수를 따로 준다. 주지 않으면 이름 그대로 센다.
  const checklist: ScheduleChecklist = {
    ...합친것,
    weeklyBossTally: 체크리스트부분?.weeklyBossTally ?? {
      remaining: 합친것.weeklyBosses.filter((boss) => !boss.done).length,
      total: 합친것.weeklyBosses.length,
    },
  }

  return {
    ocid: 'ocid-1',
    characterName: '야간비행',
    imageUrl: 'https://open.api.nexon.com/static/maplestory/character/look/one',
    worldKey: null,
    syncIssue: null,
    ...나머지,
    checklist,
    ...remainingOfChecklist(checklist),
  }
}

/** n명짜리 목록. 이름·ocid 만 갈린다(스냅샷이 캐릭터 수만 다르게 찍힌다). */
export function 스케줄목록(n: number): ScheduleRowView[] {
  return Array.from({ length: n }, (_, index) =>
    스케줄행({
      ocid: `ocid-${index + 1}`,
      characterName: `캐릭터${index + 1}`,
      imageUrl: `https://open.api.nexon.com/static/maplestory/character/look/${index + 1}`,
    }),
  )
}

/** 아이콘이 실제로 해석되는 key 를 기본값으로 둔다(마스터 표 `drop-items.json` 에 그림이 있는 반지). */
export function 드롭(부분: Partial<PricedDropView> = {}): PricedDropView {
  return {
    ocid: 'ocid-1',
    characterName: '야간비행',
    boss: '스우',
    difficulty: 'normal',
    itemName: '가디언 엔젤 링',
    itemKey: 'guardian_angel_ring',
    quantity: 1,
    category: 'equipment',
    payoutMeso: 12_000_000_000,
    ...부분,
  }
}

/**
 * 한도 줄 하나. **분모는 언제나 참조 데이터에서 온다**.
 *
 * 픽스처가 숫자를 적으면 위젯이 그 숫자를 그대로 그려도 상수에서 왔는가 를 못 묻는다. 그래서
 * 기본값을 상수로 두고, 판별력 확인이 필요한 테스트만 `limit` 을 명시적으로 덮는다.
 */
export function 한도줄(부분: Partial<CrystalLimitView> = {}): CrystalLimitView {
  return { key: 'general', name: '일반 월드', cleared: 34, limit: WEEKLY_CRYSTAL_SALE_LIMIT, ...부분 }
}

/** 메이플 ID 하나의 결정석 한도 묶음. 메이플 ID 가 하나면 위젯은 2칸 타일이다. */
export function 메이플ID한도(lines: CrystalLimitView[], accountId = 'da9b2f21-main'): CrystalMapleIdView {
  return { accountId, name: `메이플ID-${accountId.slice(0, 8)}`, lines }
}

/**
 * n개 한도 줄. 이름과 소진량이 서로 달라 합쳐졌는가 를 글자로 물을 수 있다.
 * 셋째부터는 한도를 월드마다 세던 2026-11-19 전 주의 줄(월드)이다.
 */
export function 한도줄목록(n: number): CrystalLimitView[] {
  const 줄 = [
    ['general', '일반 월드'],
    ['challengers_2', '챌린저스'],
    ['aurora', '오로라'],
    ['bera', '베라'],
    ['croa', '크로아'],
  ]
  return Array.from({ length: n }, (_, index) =>
    한도줄({
      key: 줄[index]?.[0] ?? `line_${index + 1}`,
      name: 줄[index]?.[1] ?? `줄${index + 1}`,
      cleared: 10 * (index + 1),
    }),
  )
}

/** 남은 시간 한 벌. 주기 길이는 실제 값과 같게 두고 남은 시간만 테스트가 정한다. */
export function 카운트다운(remainingMs: number, periodMs: number): ResetCountdown {
  return { atMs: remainingMs, remainingMs, periodMs }
}

export function 초기화(
  daily: number,
  weekly: number,
  monthly: number,
): TodayViewModel['resets'] {
  return {
    daily: 카운트다운(daily, DAY_MS),
    weekly: 카운트다운(weekly, 7 * DAY_MS),
    monthly: 카운트다운(monthly, 31 * DAY_MS),
  }
}

/** 공유 컨텐츠 한 줄. 카운트가 없으면 `CLEAR`/빈칸으로 그려진다. */
export function 공유항목(
  shortName: string,
  부분: Partial<SharedContentItemView> = {},
): SharedContentItemView {
  return { contentKey: shortName, shortName, count: null, isComplete: false, isWeeklyLimitClosed: false, ...부분 }
}

/** 공유 컨텐츠 계열. 머리글은 분류 표의 이름이다. */
export function 공유계열(
  category: ContentCategoryKey,
  items: SharedContentItemView[],
  weeklyLimit: SharedContentGroupView['weeklyLimit'] = null,
): SharedContentGroupView {
  return { category, label: contentCategoryNameOf(category), items, weeklyLimit }
}

/** 카탈로그 일곱을 다 그린 상태. 남은 것 넷(악몽선경· 일일· 익스트림· PC방). */
export function 공유컨텐츠(): SharedContentGroupView[] {
  return [
    공유계열('monster_park', [
      공유항목('일일', { count: { now: 7, max: 14 } }),
      공유항목('익스트림 몬스터파커', { count: { now: 1, max: 5 } }),
    ]),
    공유계열('maple_union', [
      공유항목('주간 드래곤 퇴치', { isComplete: true }),
      공유항목('PC방 주간 드래곤 퇴치'),
    ]),
    공유계열('epic_dungeon', [
      공유항목('하이마운틴', { isComplete: true }),
      공유항목('앵글러컴퍼니', { isComplete: true }),
      공유항목('악몽선경'),
    ]),
  ]
}

/**
 * 이번 주 수입 캐릭터 한 명. 수익 분류 둘 · 지출 분류 하나이고, 합계는 분류의 합에서 낸다.
 *
 * 합계를 손으로 적게 하면 줄의 금액과 팝오버의 합이 같다 는 뷰모델의 계약이 픽스처에서 깨진다.
 */
export function 수익캐릭터(
  key: string,
  name: string,
  income: [string, number][],
  expense: [string, number][],
): WeeklyIncomeCharacterView {
  const totals = (pairs: [string, number][]): number => pairs.reduce((sum, [, meso]) => sum + meso, 0)
  return {
    key,
    name,
    imageUrl: null,
    incomeMeso: totals(income),
    expenseMeso: totals(expense),
    netMeso: totals(income) - totals(expense),
    income: income.map(([category, meso]) => ({ key: category, name: category, meso })),
    expense: expense.map(([category, meso]) => ({ key: category, name: category, meso })),
  }
}

/** 기록이 있는 한 주. 캐릭터 셋의 분류를 합친 것이 그대로 위젯의 분류와 합계다. */
export function 이번주수익(캐릭터들: WeeklyIncomeCharacterView[]): WeeklyIncomeView {
  const merge = (side: 'income' | 'expense'): WeeklyIncomeView['income'] => {
    const sums = new Map<string, number>()
    for (const character of 캐릭터들) {
      for (const total of character[side]) sums.set(total.key, (sums.get(total.key) ?? 0) + total.meso)
    }
    return [...sums]
      .map(([key, meso]) => ({ key, name: key, meso }))
      .sort((left, right) => right.meso - left.meso)
  }
  const incomeMeso = 캐릭터들.reduce((sum, character) => sum + character.incomeMeso, 0)
  const expenseMeso = 캐릭터들.reduce((sum, character) => sum + character.expenseMeso, 0)
  return {
    loading: false,
    totals: { incomeMeso, expenseMeso, netMeso: incomeMeso - expenseMeso },
    income: merge('income'),
    expense: merge('expense'),
    characters: 캐릭터들,
  }
}

/**
 * 셋. 순수익 · 수입 · 지출 순위가 서로 다르다. 세그먼트를 바꾸면 순위가 바뀌는지를 이름으로 물을 수 있다.
 *
 * 순수익: 가(8억) · 나(5억) · 다(1억), 합 14억. 수입: 가(10억) · 다(6억) · 나(5억). 지출: 다(5억) · 가(2억), 나는 지출이 없다.
 */
export function 수익캐릭터셋(): WeeklyIncomeCharacterView[] {
  return [
    수익캐릭터('ocid:a', '가', [['보스 결정석', 800_000_000], ['사냥', 200_000_000]], [['스타포스', 200_000_000]]),
    수익캐릭터('ocid:b', '나', [['보스 결정석', 500_000_000]], []),
    수익캐릭터('ocid:c', '다', [['보스 드롭', 600_000_000]], [['큐브 재설정', 500_000_000]]),
  ]
}
