// 컨텐츠 스케줄러 목록의 묶음과 묶음 제목 옆 수.
//
// 수는 링과 **같은 함수**로 센다. 따로 세면 묶음의 수를 더한 값과 링의 수가 어긋난다. 에픽 던전만 주 3회 한도가 분모다.
import type { DailyContent, WeeklyContent } from '../../../types'

import { dailyContentProgress, weeklyContentProgress, weeklyLimitClosedKeys } from '../content-completion'
import { contentGroupsOf, type ScheduledContent } from '../content-groups'
import { sharedCategoryOrder } from '../../../lib/scheduler/scheduler-content-scope'

function daily(overrides: Partial<DailyContent> = {}): DailyContent {
  return {
    contentKey: null,
    apiName: '일일 항목',
    kind: 'quest',
    isRegistered: true,
    nowCount: 0,
    maxCount: 0,
    questState: 0,
    ...overrides,
  }
}

function weekly(overrides: Partial<WeeklyContent> = {}): WeeklyContent {
  return {
    contentKey: null,
    apiName: '주간 항목',
    kind: 'quest',
    isRegistered: true,
    nowCount: 0,
    maxCount: 0,
    questState: 0,
    ...overrides,
  }
}

const asDaily = (content: DailyContent): ScheduledContent => ({ section: 'daily', content })
const asWeekly = (content: WeeklyContent): ScheduledContent => ({ section: 'weekly', content })

/** 다 깬 던전은 5, 안 깬 던전은 0 이다. 최대 횟수는 병합이 덮은 표의 5 다. */
const epic = (key: string, nowCount: number): WeeklyContent =>
  weekly({ contentKey: `epic_dungeon_${key}`, kind: 'contents', nowCount, maxCount: 5, questState: null })

describe('contentGroupsOf', () => {
  it('카테고리마다 묶고, 묶음 이름은 컨텐츠 표의 카테고리 이름이다', () => {
    const groups = contentGroupsOf({
      items: [
        asWeekly(weekly({ contentKey: 'guild_flag_race', kind: 'contents' })),
        asWeekly(weekly({ contentKey: 'guild_underground_waterway', kind: 'contents' })),
        asWeekly(weekly({ contentKey: 'erda_spectrum', kind: 'contents', maxCount: 1 })),
      ],
      characterLevel: 300,
      closedKeys: new Set(),
      limitContents: [],
    })

    expect(groups.map((group) => [group.label, group.items.length])).toEqual([
      ['길드', 2],
      ['아케인리버 지역 퀘스트', 1],
    ])
  })

  // 일일 · 주간 탭에서 링이 세는 것과 묶음이 세는 것이 같아야 한다. 진행 불가는 둘 다 분모에서 빠진다.
  it('묶음 수를 더하면 링의 수와 같고, 요구 레벨에 못 미치는 항목은 분모에서 빠진다', () => {
    const contents = [
      // 요구 레벨 200 · 210. 250 이면 둘 다 진행할 수 있다.
      weekly({ contentKey: 'erda_spectrum', kind: 'contents', nowCount: 1, maxCount: 1, questState: null }),
      weekly({ contentKey: 'hungry_muto', kind: 'contents', nowCount: 0, maxCount: 1, questState: null }),
      // 요구 레벨 260. 250 이면 진행 불가다.
      weekly({ contentKey: 'monster_park_extreme', questState: 0 }),
      weekly({ contentKey: 'weekly_quest_critias', questState: 2 }),
    ]
    const closedKeys = weeklyLimitClosedKeys(contents)

    const groups = contentGroupsOf({ items: contents.map(asWeekly), characterLevel: 250, closedKeys, limitContents: contents })
    const ring = weeklyContentProgress(contents, 250, closedKeys)

    const summed = groups.reduce(
      (sum, group) => ({ completed: sum.completed + (group.count?.completed ?? 0), total: sum.total + (group.count?.total ?? 0) }),
      { completed: 0, total: 0 },
    )
    expect(summed).toEqual(ring)
    expect(groups.find((group) => group.label === '아케인리버 지역 퀘스트')?.count).toEqual({ completed: 1, total: 2 })
  })

  it('셀 항목이 없는 묶음(모두 진행 불가)은 수가 없다', () => {
    const groups = contentGroupsOf({
      items: [asDaily(daily({ contentKey: 'daily_quest_geardrak', questState: 0 }))],
      characterLevel: 200,
      closedKeys: new Set(),
      limitContents: [],
    })

    expect(groups[0].count).toBeNull()
  })

  // 네 곳 가운데 세 곳만 돈다. 항목 수를 분모로 두면 세 곳을 끝내 할 일이 없는데도 3/4 로 남는다.
  it('에픽 던전의 분모는 항목 수가 아니라 주간 한도이고, 등록 안 한 던전의 완료도 센다', () => {
    const shown = [epic('high_mountain', 5), epic('angler_company', 0), epic('aurum_regis', 0)]
    // 악몽선경은 화면에 없지만(등록 안 함) 완료했다.
    const all = [...shown, epic('nightmare_paradise', 5)]

    const groups = contentGroupsOf({
      items: shown.map(asWeekly),
      characterLevel: null,
      closedKeys: weeklyLimitClosedKeys(all),
      limitContents: all,
    })

    expect(groups[0].label).toBe('에픽 던전')
    expect(groups[0].count).toEqual({ completed: 2, total: 3 })
  })

  it('공유 탭은 일일과 주간을 한 카테고리에 함께 묶고, 공유 분류 차례로 선다', () => {
    const groups = contentGroupsOf({
      items: [
        asDaily(daily({ contentKey: 'monster_park', kind: 'contents', nowCount: 14, maxCount: 14, questState: null })),
        asWeekly(epic('high_mountain', 0)),
        asWeekly(weekly({ contentKey: 'maple_union_weekly_dragon', questState: 2 })),
        asWeekly(weekly({ contentKey: 'monster_park_extreme', questState: 0 })),
      ],
      characterLevel: null,
      closedKeys: new Set(),
      limitContents: [epic('high_mountain', 0)],
      categoryOrder: sharedCategoryOrder(),
    })

    expect(groups.map((group) => group.label)).toEqual(['몬스터파크', '메이플 유니온', '에픽 던전'])
    expect(groups[0].items.map((item) => item.section)).toEqual(['daily', 'weekly'])
    expect(groups[0].count).toEqual({ completed: 1, total: 2 })
  })

  // 자동 모드에서 넥슨이 새로 낸 컨텐츠. 카테고리를 몰라 맨 뒤에 모은다.
  it('컨텐츠 표에 없는 컨텐츠는 맨 뒤의 기타 묶음에 모이고, 그 수도 링과 같은 규칙으로 센다', () => {
    const unknown = daily({ apiName: '[일일 퀘스트] 새 지역', questState: 2 })
    const known = daily({ contentKey: 'daily_quest_cernium', questState: 0 })

    const groups = contentGroupsOf({
      items: [asDaily(unknown), asDaily(known)],
      characterLevel: 300,
      closedKeys: new Set(),
      limitContents: [],
    })

    expect(groups.map((group) => [group.category, group.label])).toEqual([
      ['daily_quest', '일일 퀘스트'],
      [null, '기타'],
    ])
    expect(groups[1].count).toEqual(dailyContentProgress([unknown], 300))
  })
})
