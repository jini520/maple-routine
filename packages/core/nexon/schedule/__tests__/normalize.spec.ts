import type { NexonSchedulerCharacterStateWire } from '../../../types'
import { normalizeSchedulerCharacterState, type ScheduleNameResolvers } from '../normalize'

/** 테스트용 보스 표. `nexon/` 은 보스 표를 모르고 넘겨받은 함수로 key 를 얻는다. */
const TEST_BOSS_KEYS: Record<string, string> = {
  '검은 마법사': 'black_mage',
  스우: 'lotus',
  루시드: 'lucid',
  자쿰: 'zakum',
}

/** 테스트용 컨텐츠 표. 보스와 같게 넘겨받은 함수로 key 를 얻는다. */
const TEST_CONTENT_KEYS: Record<string, string> = {
  몬스터파크: 'monster_park',
  '[일일 퀘스트] 레헬른의 평온한 밤': 'daily_quest_lacheln',
  '에픽 던전 : 악몽선경': 'epic_dungeon_nightmare_paradise',
  '[메이플 유니온] 주간 드래곤 퇴치': 'maple_union_weekly_dragon',
}

const resolve: ScheduleNameResolvers = {
  bossKey: (apiName) => TEST_BOSS_KEYS[apiName] ?? null,
  contentKey: (apiName) => TEST_CONTENT_KEYS[apiName] ?? null,
  worldKey: (apiName) => (apiName === '엘리시움' ? 'elysium' : null),
}

describe('normalizeSchedulerCharacterState', () => {
  const baseWire: NexonSchedulerCharacterStateWire = {
    date: '2026-07-09T00:00+09:00',
    character_name: '낟낟',
    world_name: '엘리시움',
    character_level: 293,
    character_class: '렌',
    daily_contents: [
      {
        content_name: '몬스터파크',
        type: 'contents',
        registration_flag: 'true',
        now_count: 7,
        max_count: 14,
        quest_state: null,
      },
      {
        content_name: '[일일 퀘스트] 레헬른의 평온한 밤',
        type: 'quest',
        registration_flag: 'true',
        now_count: 0,
        max_count: 0,
        quest_state: '1',
      },
    ],
    weekly_contents: [
      {
        content_name: '에픽 던전 : 악몽선경',
        type: 'contents',
        registration_flag: 'true',
        now_count: 5,
        max_count: 0,
        quest_state: null,
      },
      {
        content_name: '[메이플 유니온] 주간 드래곤 퇴치',
        type: 'quest',
        registration_flag: 'false',
        now_count: 0,
        max_count: 0,
        quest_state: '0',
      },
    ],
    boss_contents: [
      {
        content_name: '검은 마법사',
        difficulty: 'extreme',
        cycle: 'bossMonthly',
        registration_flag: 'true',
        complete_flag: 'true',
      },
      {
        content_name: '스우',
        difficulty: 'hard',
        cycle: 'bossWeekly',
        registration_flag: 'true',
        complete_flag: 'false',
      },
      {
        content_name: '힐라',
        difficulty: 'hard',
        cycle: 'bossDaily',
        registration_flag: 'true',
        complete_flag: 'true',
      },
    ],
    weekly_boss_clear_count: 0,
    weekly_boss_clear_limit_count: 0,
  }

  it('문자열 flag를 boolean으로, 필드명을 domain 표기로 변환한다', () => {
    const result = normalizeSchedulerCharacterState(baseWire, resolve)

    expect(result.asOf).toBe('2026-07-09T00:00+09:00')
    expect(result.characterName).toBe('낟낟')
    expect(result.world).toBe('엘리시움')
    expect(result.worldKey).toBe('elysium')
    expect(result.level).toBe(293)
    expect(result.jobClass).toBe('렌')

    expect(result.dailyContents[0]).toEqual({
      contentKey: 'monster_park',
      apiName: '몬스터파크',
      kind: 'contents',
      isRegistered: true,
      nowCount: 7,
      maxCount: 14,
      questState: null,
    })

    expect(result.weeklyContents[1]).toEqual({
      contentKey: 'maple_union_weekly_dragon',
      apiName: '[메이플 유니온] 주간 드래곤 퇴치',
      kind: 'quest',
      isRegistered: false,
      nowCount: 0,
      maxCount: 0,
      questState: 0,
    })
  })

  it('일일 quest_state 문자열을 숫자로 파싱하고 kind를 채운다', () => {
    const result = normalizeSchedulerCharacterState(baseWire, resolve)

    expect(result.dailyContents[1]).toEqual({
      contentKey: 'daily_quest_lacheln',
      apiName: '[일일 퀘스트] 레헬른의 평온한 밤',
      kind: 'quest',
      isRegistered: true,
      nowCount: 0,
      maxCount: 0,
      questState: 1,
    })
  })

  // API 난이도 값이 곧 난이도 key 다. 보스 key 는 넘겨받은 함수가 원문 이름으로 찾는다.
  it('difficulty 는 영문 그대로 두고, cycle을 weekly/monthly로, 보스 key 를 resolver 로 채운다', () => {
    const result = normalizeSchedulerCharacterState(baseWire, resolve)

    const blackMage = result.bossContents.find((boss) => boss.apiName === '검은 마법사')
    expect(blackMage).toEqual({
      bossKey: 'black_mage',
      apiName: '검은 마법사',
      difficulty: 'extreme',
      cycle: 'monthly',
      isRegistered: true,
      isComplete: true,
      ownComplete: true,
    })

    const swoo = result.bossContents.find((boss) => boss.apiName === '스우')
    expect(swoo).toEqual({
      bossKey: 'lotus',
      apiName: '스우',
      difficulty: 'hard',
      cycle: 'weekly',
      isRegistered: true,
      isComplete: false,
      ownComplete: false,
    })
  })

  it('cycle이 bossDaily인 항목은 결과의 bossContents에서 제외된다', () => {
    const result = normalizeSchedulerCharacterState(baseWire, resolve)

    expect(result.bossContents.find((boss) => boss.apiName === '힐라')).toBeUndefined()
    expect(result.bossContents).toHaveLength(2)
  })

  // 넥슨이 새 주기를 만들었을 때 그 보스를 월간으로 받으면 그 달의 월간 완료를 덮을 수 있다.
  it('주간 · 월간이 아닌 모르는 cycle 은 월간으로 받지 않고 버린다', () => {
    const wire: NexonSchedulerCharacterStateWire = {
      ...baseWire,
      boss_contents: [
        ...(baseWire.boss_contents ?? []),
        { content_name: '새 보스', difficulty: 'normal', cycle: 'bossQuarterly', registration_flag: 'true', complete_flag: 'false' },
      ] as NexonSchedulerCharacterStateWire['boss_contents'],
    }

    const result = normalizeSchedulerCharacterState(wire, resolve)

    expect(result.bossContents.find((boss) => boss.apiName === '새 보스')).toBeUndefined()
  })

  // 새 보스가 나왔는데 보스 표를 아직 못 고친 경우다. 항목은 남기고 key 만 비운다.
  it('resolver 가 못 찾는 보스는 bossKey 가 null 이고 API 원문 이름을 든다', () => {
    const result = normalizeSchedulerCharacterState(
      {
        ...baseWire,
        boss_contents: [
          { content_name: '새 보스', difficulty: 'normal', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
        ],
      },
      resolve,
    )

    expect(result.bossContents).toEqual([
      expect.objectContaining({ bossKey: null, apiName: '새 보스', difficulty: 'normal' }),
    ])
  })

  // 새 컨텐츠가 나왔는데 컨텐츠 표를 아직 못 고친 경우다. 보스와 같게 항목은 남기고 key 만 비운다.
  it('resolver 가 못 찾는 컨텐츠는 contentKey 가 null 이고 API 원문 이름을 든다', () => {
    const result = normalizeSchedulerCharacterState(
      {
        ...baseWire,
        daily_contents: [
          { content_name: '[일일 퀘스트] 새 지역 조사', type: 'quest', registration_flag: 'true', now_count: 0, max_count: 0, quest_state: '0' },
        ],
        weekly_contents: [
          { content_name: '새 주간 컨텐츠', type: 'contents', registration_flag: 'true', now_count: 1, max_count: 3, quest_state: null },
        ],
      },
      resolve,
    )

    expect(result.dailyContents).toEqual([
      expect.objectContaining({ contentKey: null, apiName: '[일일 퀘스트] 새 지역 조사' }),
    ])
    expect(result.weeklyContents).toEqual([expect.objectContaining({ contentKey: null, apiName: '새 주간 컨텐츠' })])
  })

  it('섹션에 내용이 있으면 stale 플래그가 전부 false다', () => {
    const result = normalizeSchedulerCharacterState(baseWire, resolve)

    expect(result.isDailyStale).toBe(false)
    expect(result.isWeeklyStale).toBe(false)
    expect(result.isWeeklyBossStale).toBe(false)
    expect(result.isMonthlyBossStale).toBe(false)
  })
})

describe('normalizeSchedulerCharacterState: 등록 난이도 ≠ 처치 난이도 보정', () => {
  const wireWith = (
    bossContents: NexonSchedulerCharacterStateWire['boss_contents'],
  ): NexonSchedulerCharacterStateWire => ({
    date: '2026-07-22T00:00+09:00',
    character_name: '낟낟',
    world_name: '엘리시움',
    character_level: 293,
    character_class: '렌',
    boss_contents: bossContents,
    weekly_boss_clear_count: 0,
    weekly_boss_clear_limit_count: 0,
  })

  it('등록된 난이도는 미완료인데 같은 보스의 다른(미등록) 난이도가 완료면, 등록된 난이도가 완료로 승격된다', () => {
    const result = normalizeSchedulerCharacterState(
      wireWith([
        { content_name: '루시드', difficulty: 'easy', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
        { content_name: '루시드', difficulty: 'normal', cycle: 'bossWeekly', registration_flag: 'false', complete_flag: 'true' },
      ]),
      resolve,
    )

    const easy = result.bossContents.find((boss) => boss.difficulty === 'easy')
    expect(easy).toEqual({
      bossKey: 'lucid',
      apiName: '루시드',
      difficulty: 'easy',
      cycle: 'weekly',
      isRegistered: true,
      isComplete: true,
      ownComplete: false,
    })
  })

  it('ownComplete는 승격과 무관하게 이 난이도 자신의 원본 complete_flag를 그대로 보존한다', () => {
    const result = normalizeSchedulerCharacterState(
      wireWith([
        { content_name: '루시드', difficulty: 'easy', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
        { content_name: '루시드', difficulty: 'normal', cycle: 'bossWeekly', registration_flag: 'false', complete_flag: 'true' },
      ]),
      resolve,
    )

    const easy = result.bossContents.find((boss) => boss.difficulty === 'easy')
    const normal = result.bossContents.find((boss) => boss.difficulty === 'normal')
    // isComplete(카드 뱃지용)는 둘 다 true(이지는 승격, 노멀은 원본)지만, ownComplete는 실제로
    // 처치한 노멀만 true다. 보스 수입 계산기가 이 필드로 등록 난이도(이지)가 아니라 실제
    // 처치 난이도(노멀)를 골라낼 수 있다.
    expect(easy?.isComplete).toBe(true)
    expect(easy?.ownComplete).toBe(false)
    expect(normal?.isComplete).toBe(true)
    expect(normal?.ownComplete).toBe(true)
  })

  it('미등록 난이도끼리는 서로 완료 여부를 전파하지 않는다. 각자 원본 complete_flag를 유지한다', () => {
    const result = normalizeSchedulerCharacterState(
      wireWith([
        { content_name: '루시드', difficulty: 'normal', cycle: 'bossWeekly', registration_flag: 'false', complete_flag: 'false' },
        { content_name: '루시드', difficulty: 'hard', cycle: 'bossWeekly', registration_flag: 'false', complete_flag: 'true' },
      ]),
      resolve,
    )

    const normal = result.bossContents.find((boss) => boss.difficulty === 'normal')
    const hard = result.bossContents.find((boss) => boss.difficulty === 'hard')
    expect(normal).toEqual({
      bossKey: 'lucid',
      apiName: '루시드',
      difficulty: 'normal',
      cycle: 'weekly',
      isRegistered: false,
      isComplete: false,
      ownComplete: false,
    })
    expect(hard).toEqual({
      bossKey: 'lucid',
      apiName: '루시드',
      difficulty: 'hard',
      cycle: 'weekly',
      isRegistered: false,
      isComplete: true,
      ownComplete: true,
    })
  })

  it('bossDaily 완료는 같은 content_name의 등록된 bossWeekly 항목을 승격시키지 않는다(교차 오염 방지)', () => {
    const result = normalizeSchedulerCharacterState(
      wireWith([
        { content_name: '힐라', difficulty: 'hard', cycle: 'bossDaily', registration_flag: 'true', complete_flag: 'true' },
        { content_name: '힐라', difficulty: 'normal', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
      ]),
      resolve,
    )

    // bossDaily 항목은 결과에서 제외되고(기존 정책), 무관한 그 완료가 bossWeekly 항목을
    // 잘못 승격시키지도 않아야 한다. 실제로는 노멀 힐라를 처치하지 않았다.
    const weeklyHilla = result.bossContents.find((boss) => boss.apiName === '힐라')
    expect(weeklyHilla).toEqual({
      bossKey: null,
      apiName: '힐라',
      difficulty: 'normal',
      cycle: 'weekly',
      isRegistered: true,
      isComplete: false,
      ownComplete: false,
    })
  })
})

describe('normalizeSchedulerCharacterState: 미접속으로 인한 누락', () => {
  const minimalWire: NexonSchedulerCharacterStateWire = {
    date: '2026-07-21T00:00+09:00',
    character_name: '낟낟',
    world_name: '엘리시움',
    character_level: 293,
    character_class: '렌',
    weekly_boss_clear_count: 0,
    weekly_boss_clear_limit_count: 0,
  }

  it('daily_contents/weekly_contents/boss_contents 필드 자체가 없어도 크래시 없이 빈 배열을 반환한다', () => {
    const result = normalizeSchedulerCharacterState(minimalWire, resolve)

    expect(result.dailyContents).toEqual([])
    expect(result.weeklyContents).toEqual([])
    expect(result.bossContents).toEqual([])
  })

  it('필드가 없으면 4개 stale 플래그가 모두 true다', () => {
    const result = normalizeSchedulerCharacterState(minimalWire, resolve)

    expect(result.isDailyStale).toBe(true)
    expect(result.isWeeklyStale).toBe(true)
    expect(result.isWeeklyBossStale).toBe(true)
    expect(result.isMonthlyBossStale).toBe(true)
  })

  it('필드가 빈 배열([])로 와도 필드가 없을 때와 동일하게 stale로 취급한다', () => {
    const result = normalizeSchedulerCharacterState({
      ...minimalWire,
      daily_contents: [],
      weekly_contents: [],
      boss_contents: [],
    }, resolve)

    expect(result.isDailyStale).toBe(true)
    expect(result.isWeeklyStale).toBe(true)
    expect(result.isWeeklyBossStale).toBe(true)
    expect(result.isMonthlyBossStale).toBe(true)
  })

  it('boss_contents에 bossWeekly만 있으면 isWeeklyBossStale만 false다', () => {
    const result = normalizeSchedulerCharacterState({
      ...minimalWire,
      boss_contents: [
        { content_name: '스우', difficulty: 'hard', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
      ],
    }, resolve)

    expect(result.isWeeklyBossStale).toBe(false)
    expect(result.isMonthlyBossStale).toBe(true)
  })

  // bossWeekly 가 하나도 없는 응답은 축약된 것이라 남은 bossMonthly 도 신뢰하지 않는다.
  // 미접속 캐릭터의 당일 응답이 정확히 이 형태다.
  it('boss_contents에 bossMonthly만 있으면 축약 응답으로 보고 둘 다 stale이다', () => {
    const result = normalizeSchedulerCharacterState({
      ...minimalWire,
      boss_contents: [
        { content_name: '검은 마법사', difficulty: 'extreme', cycle: 'bossMonthly', registration_flag: 'true', complete_flag: 'true' },
      ],
    }, resolve)

    expect(result.isWeeklyBossStale).toBe(true)
    expect(result.isMonthlyBossStale).toBe(true)
  })
})

// 미접속 캐릭터의 축약 응답을 "신선한 데이터"로 신뢰하지 않는다.
// 실제 응답 형태. 축약이 진행되면 bossWeekly가 먼저 사라지고 bossMonthly만 남는다.
describe('축약 응답 판정 (isMonthlyBossStale)', () => {
  function wireWithBosses(
    bosses: { content_name: string; difficulty: string; cycle: string }[],
  ): NexonSchedulerCharacterStateWire {
    return {
      // wire 타입은 date: string이지만 실제 당일 응답은 null이다(nexon-api.md "확인 완료된 사실").
      // 이 테스트가 검증하는 대상이 아니므로 타입에 맞춰 문자열을 넣는다.
      date: '2026-08-14T00:00+09:00',
      character_name: '잠수깨비',
      world_name: '엘리시움',
      character_level: 262,
      character_class: '팔라딘',
      daily_contents: [],
      weekly_contents: [],
      boss_contents: bosses.map((boss) => ({
        ...boss,
        registration_flag: 'false',
        complete_flag: 'false',
      })) as NexonSchedulerCharacterStateWire['boss_contents'],
      weekly_boss_clear_count: 0,
      weekly_boss_clear_limit_count: 0,
    } as NexonSchedulerCharacterStateWire
  }

  it('bossWeekly가 하나도 없으면 월간도 stale로 본다. 축약 응답의 잔재를 신뢰하지 않는다', () => {
    const state = normalizeSchedulerCharacterState(
      wireWithBosses([
        { content_name: '검은 마법사', difficulty: 'hard', cycle: 'bossMonthly' },
        { content_name: '검은 마법사', difficulty: 'extreme', cycle: 'bossMonthly' },
      ]),
      resolve,
    )

    expect(state.isWeeklyBossStale).toBe(true)
    expect(state.isMonthlyBossStale).toBe(true)
  })

  it('bossWeekly가 있고 bossMonthly도 있으면 둘 다 신선하다', () => {
    const state = normalizeSchedulerCharacterState(
      wireWithBosses([
        { content_name: '자쿰', difficulty: 'chaos', cycle: 'bossWeekly' },
        { content_name: '검은 마법사', difficulty: 'hard', cycle: 'bossMonthly' },
      ]),
      resolve,
    )

    expect(state.isWeeklyBossStale).toBe(false)
    expect(state.isMonthlyBossStale).toBe(false)
  })

  it('bossWeekly는 있는데 bossMonthly가 없으면 월간만 stale이다 (기존 판정 유지)', () => {
    const state = normalizeSchedulerCharacterState(
      wireWithBosses([{ content_name: '자쿰', difficulty: 'chaos', cycle: 'bossWeekly' }]),
      resolve,
    )

    expect(state.isWeeklyBossStale).toBe(false)
    expect(state.isMonthlyBossStale).toBe(true)
  })

  it('보스가 아예 없으면 둘 다 stale이다 (특수 월드·저레벨)', () => {
    const state = normalizeSchedulerCharacterState(wireWithBosses([]), resolve)

    expect(state.isWeeklyBossStale).toBe(true)
    expect(state.isMonthlyBossStale).toBe(true)
  })
})

describe('이름 없는 줄', () => {
  /** 실제 해석 함수처럼 이름을 글자로 다룬다. `null` 을 받으면 TypeError 가 난다. */
  const strictResolve: ScheduleNameResolvers = {
    bossKey: (apiName) => TEST_BOSS_KEYS[apiName.normalize('NFC')] ?? null,
    contentKey: (apiName) => TEST_CONTENT_KEYS[apiName.normalize('NFC')] ?? null,
    worldKey: (apiName) => (apiName.normalize('NFC') === '엘리시움' ? 'elysium' : null),
  }

  /** 2026-12-17 업데이트 뒤 그날 접속한 캐릭터가 받은 응답의 모양. 일일 목록에 이름 없는 퀘스트 줄이 끼어 있다. */
  const wire: NexonSchedulerCharacterStateWire = {
    date: '2026-12-17T00:00+09:00',
    character_name: '맨둘이',
    world_name: '엘리시움',
    character_level: 274,
    character_class: '보우마스터',
    daily_contents: [
      { content_name: '몬스터파크', type: 'contents', registration_flag: 'true', now_count: 0, max_count: 14, quest_state: null },
      { content_name: null, type: 'quest', registration_flag: 'false', now_count: 0, max_count: 0, quest_state: '0' },
    ],
    weekly_contents: [
      { content_name: null, type: 'quest', registration_flag: 'false', now_count: 0, max_count: 0, quest_state: '0' },
      { content_name: '에픽 던전 : 악몽선경', type: 'contents', registration_flag: 'true', now_count: 0, max_count: 0, quest_state: null },
    ],
    boss_contents: [
      { content_name: null, difficulty: 'hard', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'true' },
      { content_name: '스우', difficulty: 'hard', cycle: 'bossWeekly', registration_flag: 'true', complete_flag: 'false' },
      { content_name: '검은 마법사', difficulty: 'hard', cycle: 'bossMonthly', registration_flag: 'false', complete_flag: 'false' },
    ],
    weekly_boss_clear_count: 0,
    weekly_boss_clear_limit_count: 0,
  }

  it('content_name 이 null 인 일일 · 주간 · 보스 줄을 받아도 던지지 않고 그 줄만 뺀다', () => {
    const state = normalizeSchedulerCharacterState(wire, strictResolve)

    expect(state.dailyContents.map((content) => content.apiName)).toEqual(['몬스터파크'])
    expect(state.weeklyContents.map((content) => content.apiName)).toEqual(['에픽 던전 : 악몽선경'])
    expect(state.bossContents.map((boss) => boss.apiName)).toEqual(['스우', '검은 마법사'])
  })

  it('이름 없는 보스 줄의 완료는 다른 보스를 완료로 올리지 않는다', () => {
    const state = normalizeSchedulerCharacterState(wire, strictResolve)

    expect(state.bossContents.find((boss) => boss.apiName === '스우')?.isComplete).toBe(false)
  })

  it('이름 없는 줄을 빼도 섹션이 남아 있으면 stale 로 보지 않는다', () => {
    const state = normalizeSchedulerCharacterState(wire, strictResolve)

    expect(state.isDailyStale).toBe(false)
    expect(state.isWeeklyStale).toBe(false)
    expect(state.isWeeklyBossStale).toBe(false)
  })
})
