// 캐릭터 하나의 남은 스케줄. today 의 남은 스케줄 타일과 미완료 스케줄 알림이 같은 함수를 부른다.
import type { MatchedBoss } from '../../../lib/boss/boss-matching'
import { findContent } from '../../../lib/scheduler/contents'
import type { BossCharacterView } from '../../boss-scheduler/store'
import { weeklyContentProgress, weeklyLimitClosedKeys } from '../../content-scheduler/content-completion'
import type { ContentCharacterView } from '../../content-scheduler/store'
import type { DailyContent, WeeklyContent } from '../../../types'
import { remainingScheduleOf, scheduleChecklistOf, type RemainingScheduleInput } from '../remaining-schedule'

// 2026-08-17(월) 12:00 KST. 주간 기간 키는 직전 목요일 2026-08-13 이다.
const NOW = new Date('2026-08-17T03:00:00.000Z')
const WEEK_KEY = '2026-08-13'

function content(contentKey: string): Pick<DailyContent, 'contentKey' | 'apiName'> {
  return { contentKey, apiName: findContent(contentKey)!.content_name }
}

/** 표에 없는 일일 퀘스트. 공유 범위와 요구 레벨이 끼지 않는다. */
function daily(overrides: Partial<DailyContent> = {}): DailyContent {
  return { contentKey: null, apiName: '일일 퀘스트', kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState: 0, ...overrides }
}

function weekly(overrides: Partial<WeeklyContent> = {}): WeeklyContent {
  return { ...content('weekly_quest_critias'), kind: 'quest', isRegistered: true, nowCount: 0, maxCount: 0, questState: 0, ...overrides }
}

function boss(overrides: Partial<MatchedBoss> = {}): MatchedBoss {
  return {
    bossKey: 'lotus',
    apiName: '스우',
    difficulty: 'normal',
    cycle: 'weekly',
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
    portraitAssetId: null,
    isSeasonBoss: false,
    ...overrides,
  }
}

function contentView(overrides: Partial<ContentCharacterView> = {}): ContentCharacterView {
  return { ocid: 'a', characterName: 'a', dailyContents: [], weeklyContents: [], isStale: false, syncedAt: NOW.toISOString(), error: null, ...overrides }
}

function bossView(overrides: Partial<BossCharacterView> = {}): BossCharacterView {
  return {
    ocid: 'a',
    characterName: 'a',
    weeklyBosses: [],
    monthlyBosses: [],
    weeklyBossClearCount: 0,
    weeklyBossClearLimitCount: 12,
    isStale: false,
    syncedAt: NOW.toISOString(),
    error: null,
    ...overrides,
  }
}

function input(overrides: Partial<RemainingScheduleInput> = {}): RemainingScheduleInput {
  return {
    content: undefined,
    boss: undefined,
    trackingMode: 'auto',
    manualContentItems: [],
    manualBossByOcid: null,
    manualCompletedByOcid: {},
    weeklyPeriodKey: WEEK_KEY,
    now: NOW,
    ...overrides,
  }
}

describe('remainingScheduleOf', () => {
  it('완료한 항목과 보스는 남은 것이 아니다', () => {
    const remaining = remainingScheduleOf(
      input({
        content: contentView({
          dailyContents: [daily({ apiName: 'd1', questState: 2 }), daily({ apiName: 'd2' })],
          weeklyContents: [weekly({ questState: 2 })],
        }),
        boss: bossView({ weeklyBosses: [boss({ isComplete: true }), boss({ bossKey: 'damien', apiName: '데미안' })] }),
      }),
    )

    expect(remaining.dailyNames).toEqual(['d2'])
    expect(remaining.weeklyNames).toEqual([])
    expect(remaining.weeklyBosses.map((item) => item.bossKey)).toEqual(['damien'])
  })

  // 진행이 월드 · 계정 단위라 캐릭터마다 세면 하루 한 번 할 일이 캐릭터 수만큼 부푼다.
  it('공유 컨텐츠는 세지 않는다', () => {
    const remaining = remainingScheduleOf(
      input({
        content: contentView({
          dailyContents: [daily({ ...content('monster_park'), kind: 'contents', nowCount: 0, maxCount: 7 }), daily({ apiName: 'd1' })],
        }),
      }),
    )

    expect(remaining.dailyNames).toEqual(['d1'])
  })

  // 게임이 등록을 허용해도 이 캐릭터로는 못 하므로 세면 그 수가 영원히 안 줄어든다.
  it('요구 레벨에 못 미치는 항목은 세지 않고, 레벨을 모르면 전부 센다', () => {
    const contents = [daily(content('daily_quest_road_of_vanishing')), daily({ apiName: 'd1' })]

    expect(remainingScheduleOf(input({ content: contentView({ level: 150, dailyContents: contents }) })).dailyNames).toEqual(['d1'])
    expect(remainingScheduleOf(input({ content: contentView({ level: null, dailyContents: contents }) })).dailyNames).toHaveLength(2)
  })

  it('수동 모드는 추적 목록에 든 항목만 센다', () => {
    const content = contentView({ weeklyContents: [weekly({ isRegistered: false })] })

    expect(remainingScheduleOf(input({ content })).weeklyNames).toEqual([])
    expect(
      remainingScheduleOf(
        input({ content, trackingMode: 'manual', manualContentItems: [{ kind: 'weekly', contentKey: 'weekly_quest_critias' }] }),
      ).weeklyNames,
    ).toEqual(['크리티아스 주간 임무'])
  })

  it('직접 적은 완료는 남은 보스에서 뺀다', () => {
    const remaining = remainingScheduleOf(
      input({
        boss: bossView({ weeklyBosses: [boss()] }),
        manualCompletedByOcid: { a: ['lotus|normal'] },
      }),
    )

    expect(remaining.weeklyBosses).toEqual([])
  })

  it('이름은 표의 짧은 이름이고 보스는 표의 이름이다', () => {
    const remaining = remainingScheduleOf(
      input({
        content: contentView({ dailyContents: [daily(content('daily_quest_lacheln'))] }),
        boss: bossView({ monthlyBosses: [boss({ bossKey: 'black_mage', apiName: '검은 마법사', cycle: 'monthly', difficulty: 'hard' })] }),
      }),
    )

    expect(remaining.dailyNames).toEqual(['레헬른'])
    expect(remaining.monthlyBosses).toEqual([{ bossKey: 'black_mage', name: '검은 마법사', difficulty: 'hard' }])
  })
})

// 남은 스케줄 · 진행 링이 카드의 완료 배지와 다르게 읽으면 카드는 완료인데 today 에 남은 것으로 선다. 공유 컨텐츠는 남은 스케줄이 세지 않아 뺐다.
describe('카드와 같은 완료 판정', () => {
  const FLAG_RACE = { ...content('guild_flag_race'), kind: 'contents' as const, questState: null }
  const ERDA = { ...content('erda_spectrum'), kind: 'contents' as const, questState: null }
  const CRITIAS = { ...content('weekly_quest_critias'), kind: 'quest' as const }
  const FAITHFUL = { ...content('weekly_quest_faithful_investigation_reward'), kind: 'quest' as const }

  it.each<[string, Partial<WeeklyContent>, boolean]>([
    ['플래그 레이스 1000점', { ...FLAG_RACE, nowCount: 1000 }, true],
    ['플래그 레이스 0점', { ...FLAG_RACE, nowCount: 0 }, false],
    ['에르다 스펙트럼 1/1', { ...ERDA, nowCount: 1, maxCount: 1 }, true],
    ['에르다 스펙트럼 0/1', { ...ERDA, nowCount: 0, maxCount: 1 }, false],
    ['크리티아스 상태 2', { ...CRITIAS, questState: 2 }, true],
    ['크리티아스 상태 0', { ...CRITIAS, questState: 0 }, false],
    ['성실한 조사 0/0 · 상태 0', { ...FAITHFUL, questState: 0 }, false],
    ['성실한 조사 1/2 · 상태 1', { ...FAITHFUL, questState: 1, nowCount: 1, maxCount: 2 }, false],
    ['성실한 조사 2/2 · 상태 1', { ...FAITHFUL, questState: 1, nowCount: 2, maxCount: 2 }, false],
    ['성실한 조사 0/0 · 상태 2', { ...FAITHFUL, questState: 2 }, true],
  ])('%s', (_, overrides, isComplete) => {
    const item = weekly(overrides)

    const remaining = remainingScheduleOf(input({ content: contentView({ level: 300, weeklyContents: [item] }) }))
    const ring = weeklyContentProgress([item], 300, weeklyLimitClosedKeys([item]))

    expect(remaining.weeklyNames).toHaveLength(isComplete ? 0 : 1)
    expect(ring).toEqual({ completed: isComplete ? 1 : 0, total: 1 })
  })
})

// 웹은 끝낸 것까지 그린다. 남은 것이 체크리스트에서 나와야 웹 · 앱 · 알림이 같은 수를 낸다.
describe('scheduleChecklistOf', () => {
  it('끝낸 것까지 담고, 남은 것은 그중 끝내지 않은 것이다', () => {
    const schedule = input({
      content: contentView({
        dailyContents: [daily({ apiName: 'd1', questState: 2 }), daily({ apiName: 'd2' })],
        weeklyContents: [weekly({ questState: 2 })],
      }),
      boss: bossView({ weeklyBosses: [boss({ isComplete: true }), boss({ bossKey: 'damien', apiName: '데미안' })] }),
    })

    const checklist = scheduleChecklistOf(schedule)
    const remaining = remainingScheduleOf(schedule)

    expect(checklist.daily.map((item) => [item.name, item.done])).toEqual([['d1', true], ['d2', false]])
    expect(checklist.weekly.map((item) => item.done)).toEqual([true])
    expect(checklist.weeklyBosses.map((item) => [item.bossKey, item.done])).toEqual([['lotus', true], ['damien', false]])
    expect(remaining.dailyNames).toEqual(checklist.daily.filter((item) => !item.done).map((item) => item.name))
    expect(remaining.weeklyBosses.map((item) => item.bossKey)).toEqual(['damien'])
  })

  // 마감은 잡을 수 없는 것이라 남은 것이 아니고, 잡지 않은 것이라 끝낸 것도 아니다. 끝낸 것에 넣으면 열셋처럼 12 를 넘는다.
  it('주간 한도로 막힌 마감 보스는 남은 것에도 끝낸 것에도 없다', () => {
    const cleared = ['zakum', 'magnus', 'papulatus', 'von_bon', 'pierre', 'crimson_queen', 'vellum', 'lotus', 'guardian_angel_slime', 'lucid', 'will', 'gloom']
    const blocked = bossView({
      weeklyBosses: [...cleared.map((bossKey) => boss({ bossKey, apiName: bossKey, isComplete: true })), boss({ bossKey: 'damien', apiName: '데미안' })],
    })

    const checklist = scheduleChecklistOf(input({ boss: blocked }))

    expect(checklist.weeklyBosses.map((item) => item.bossKey)).not.toContain('damien')
    expect(checklist.weeklyBosses.every((item) => item.done)).toBe(true)
    expect(checklist.weeklyBossTally).toEqual({ remaining: 0, total: 12 })
    expect(remainingScheduleOf(input({ boss: blocked })).weeklyBosses).toEqual([])
  })

  // 화면이 끝낸 보스의 난이도를 고리 색으로 보인다. 등록한 난이도면 잡지 않은 난이도를 끝냈다고 말한다.
  describe('끝낸 보스의 난이도는 등록한 난이도가 아니라 잡은 난이도다', () => {
    const difficultiesOf = (overrides: Partial<RemainingScheduleInput>): unknown[] =>
      scheduleChecklistOf(input(overrides)).weeklyBosses.map((item) => [item.difficulty, item.done])
    const hardRegistered = boss({ difficulty: 'hard', isComplete: true })
    const normalKilled = boss({ difficulty: 'normal', isRegistered: false, isComplete: true, ownComplete: true })

    it('하드를 등록하고 노멀로 잡았으면 노멀이다', () => {
      expect(difficultiesOf({ boss: bossView({ weeklyBosses: [hardRegistered, normalKilled] }) })).toEqual([['normal', true]])
    })

    it('수동 모드에서 하드를 추적하고 노멀로 잡았어도 노멀이다', () => {
      expect(
        difficultiesOf({
          boss: bossView({ weeklyBosses: [boss({ difficulty: 'hard', isRegistered: false }), normalKilled] }),
          trackingMode: 'manual',
          manualBossByOcid: { a: [{ kind: 'boss', bossKey: 'lotus', difficulty: 'hard' }] },
        }),
      ).toEqual([['normal', true]])
    })

    it('사용자가 직접 적은 완료도 적은 난이도다', () => {
      expect(
        difficultiesOf({
          boss: bossView({ weeklyBosses: [boss({ difficulty: 'hard' }), boss({ difficulty: 'normal', isRegistered: false })] }),
          manualCompletedByOcid: { a: ['lotus|hard'] },
        }),
      ).toEqual([['hard', true]])
    })

    it('남은 보스는 등록한 난이도 그대로다', () => {
      expect(difficultiesOf({ boss: bossView({ weeklyBosses: [boss({ difficulty: 'hard' })] }) })).toEqual([['hard', false]])
    })
  })

  // 열둘을 등록하고 등록 밖 하나를 잡으면 그 주에 더 잡을 수 있는 것은 열한 마리다. 어느 보스를 거를지 모르므로 이름은 열둘이다.
  it('등록 밖 처치로 주간 보스가 열둘을 넘으면 남은 수를 한도로 자르고 이름은 후보를 모두 둔다', () => {
    const registered = ['zakum', 'magnus', 'papulatus', 'von_bon', 'pierre', 'crimson_queen', 'vellum', 'lotus', 'guardian_angel_slime', 'lucid', 'will', 'gloom']
    const view = bossView({
      weeklyBosses: [
        ...registered.map((bossKey) => boss({ bossKey, apiName: bossKey })),
        boss({ bossKey: 'damien', apiName: '데미안', isRegistered: false, isComplete: true, ownComplete: true }),
      ],
    })

    const checklist = scheduleChecklistOf(input({ boss: view }))
    const remaining = remainingScheduleOf(input({ boss: view }))

    expect(checklist.weeklyBossTally).toEqual({ remaining: 11, total: 12 })
    expect(remaining.weeklyBosses).toHaveLength(12)
    expect(remaining.weeklyBossRemainingCount).toBe(11)
  })

  it('요구 레벨에 못 미치는 항목은 끝낸 것으로도 담지 않는다', () => {
    const contents = [daily({ ...content('daily_quest_road_of_vanishing'), questState: 2 }), daily({ apiName: 'd1' })]

    expect(scheduleChecklistOf(input({ content: contentView({ level: 150, dailyContents: contents }) })).daily.map((item) => item.name)).toEqual(['d1'])
  })

  it('퀘스트는 아이콘을 찾을 컨텐츠 key 를 든다', () => {
    const checklist = scheduleChecklistOf(input({ content: contentView({ dailyContents: [daily(content('daily_quest_lacheln'))] }) }))

    expect(checklist.daily).toEqual([{ contentKey: 'daily_quest_lacheln', name: '레헬른', done: false, score: null }])
  })

  // 점수에 상한이 없어 끝냈는지보다 몇 점인지가 볼 값이다. 화면이 그림 대신 점수를 적는다.
  it('지하 수로만 점수를 든다. 다른 점수 컨텐츠와 퀘스트는 `null` 이다', () => {
    const contents = [
      weekly({ ...content('guild_underground_waterway'), kind: 'contents', nowCount: 52480, questState: null }),
      weekly({ ...content('guild_flag_race'), kind: 'contents', nowCount: 1000, questState: null }),
      weekly(),
    ]

    const checklist = scheduleChecklistOf(input({ content: contentView({ weeklyContents: contents }) }))

    expect(checklist.weekly.map((item) => [item.contentKey, item.score, item.done])).toEqual([
      ['guild_underground_waterway', 52480, true],
      ['guild_flag_race', null, true],
      ['weekly_quest_critias', null, false],
    ])
  })
})
