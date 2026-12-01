// 컨텐츠 카드의 상태. 앱과 웹이 같은 분기를 읽으므로 **어느 항목이 어떤 배지 · 바 · 그림이 되는가** 를 여기서 고정한다.
//
// 그리는 모양(배지 상자 · 바의 접근성 값 · 그림 파일)은 앱의 `ContentCards.test.tsx` 와 웹의 컨텐츠 스케줄러 테스트가 본다.
import type { DailyContent, WeeklyContent } from '../../../types'

import { weeklyLimitClosedKeys } from '../content-completion'
import { dailyContentStatus, weeklyContentStatus, type ContentStatus } from '../content-status'

function daily(overrides: Partial<DailyContent> = {}): DailyContent {
  return { contentKey: null, apiName: '항목', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 0, questState: null, ...overrides }
}

function weekly(overrides: Partial<WeeklyContent> = {}): WeeklyContent {
  return { contentKey: null, apiName: '항목', kind: 'contents', isRegistered: true, nowCount: 0, maxCount: 0, questState: null, ...overrides }
}

/** 배지 글자 · 색 뜻, 바, 그림 여부만 한 줄로 */
function summary(status: ContentStatus): string {
  const badge = status.badge === null ? '없음' : `${status.badge.label}(${status.badge.tone}${status.badge.bold === true ? ' 굵게' : ''})`
  const bar = status.progress === null ? '' : ` 바 ${status.progress.now}/${status.progress.max}`
  return `${badge}${bar}${status.illustrated ? ' 그림' : ''}`
}

describe('일일 카드 상태', () => {
  it.each([
    ['일일 퀘스트 시작 전', daily({ contentKey: 'daily_quest_lacheln', kind: 'quest', questState: 0 }), '시작 안함(idle) 그림'],
    ['일일 퀘스트 진행 중', daily({ contentKey: 'daily_quest_lacheln', kind: 'quest', questState: 1 }), '진행 중(active) 그림'],
    ['일일 퀘스트 완료', daily({ contentKey: 'daily_quest_lacheln', kind: 'quest', questState: 2 }), '완료(done) 그림'],
    ['상태가 없는 일일 퀘스트', daily({ kind: 'quest', questState: null }), '없음 그림'],
    ['몬스터파크', daily({ contentKey: 'monster_park', nowCount: 7, maxCount: 14 }), '7/14(count) 바 7/14 그림'],
    ['표에 없는 횟수 컨텐츠', daily({ nowCount: 1, maxCount: 3 }), '1/3(count) 바 1/3'],
  ])('%s', (_, content, expected) => {
    expect(summary(dailyContentStatus(content, 300))).toBe(expected)
  })

  it('요구 레벨에 못 미치면 배지를 진행 불가로 바꾸고 바를 그리지 않는다', () => {
    const monsterPark = daily({ contentKey: 'monster_park', nowCount: 3, maxCount: 14 })
    expect(summary(dailyContentStatus(monsterPark, 104))).toBe('진행 불가(idle) 그림')
    expect(summary(dailyContentStatus(monsterPark, 105))).toBe('3/14(count) 바 3/14 그림')
  })

  it('이름은 표의 이름이고, 표에 없으면 API 이름이다', () => {
    expect(dailyContentStatus(daily({ contentKey: 'daily_quest_lacheln', kind: 'quest', apiName: '[일일 퀘스트] 레헬른의 평온한 밤' }), 300).name).not.toContain('[일일 퀘스트]')
    expect(dailyContentStatus(daily({ apiName: '새 컨텐츠' }), 300).name).toBe('새 컨텐츠')
  })
})

describe('주간 카드 상태', () => {
  it.each([
    ['지하 수로는 바 없이 점수', weekly({ contentKey: 'guild_underground_waterway', nowCount: 1200 }), '1200점(count) 그림'],
    ['미션 포인트는 바와 횟수', weekly({ contentKey: 'guild_weekly_mission_points', nowCount: 3, maxCount: 10 }), '3/10(count) 바 3/10 그림'],
    ['플래그 레이스 참여', weekly({ contentKey: 'guild_flag_race', nowCount: 1 }), '완료(done) 그림'],
    ['플래그 레이스 미참여', weekly({ contentKey: 'guild_flag_race', nowCount: 0 }), '시작 안함(idle) 그림'],
    ['에픽 던전 완료', weekly({ contentKey: 'epic_dungeon_angler_company', nowCount: 5, maxCount: 5 }), '완료(done) 그림'],
    ['지역 컨텐츠 완료', weekly({ contentKey: 'erda_spectrum', nowCount: 1, maxCount: 1 }), '완료(done) 그림'],
    ['익스트림 몬스터파커는 quest_state 그대로', weekly({ contentKey: 'monster_park_extreme', kind: 'quest', questState: 1 }), '진행 중(active) 그림'],
    ['메이플 유니온', weekly({ contentKey: 'maple_union_weekly_dragon', kind: 'quest', questState: 2 }), '완료(done) 그림'],
    ['무릉도장 참여 전', weekly({ contentKey: 'mu_lung_dojo', nowCount: 0 }), '시작 안함(idle) 그림'],
    ['무릉도장 층수', weekly({ contentKey: 'mu_lung_dojo', nowCount: 61 }), '61층(active) 그림'],
    ['성실한 조사 진행 중', weekly({ contentKey: 'weekly_quest_faithful_investigation_reward', kind: 'quest', questState: 1, nowCount: 2, maxCount: 2 }), '2회 완료(active) 그림'],
    ['성실한 조사 끝냄', weekly({ contentKey: 'weekly_quest_faithful_investigation_reward', kind: 'quest', questState: 2 }), '완료(done) 그림'],
    ['주간 퀘스트', weekly({ contentKey: 'weekly_quest_critias', kind: 'quest', questState: 0 }), '시작 안함(idle) 그림'],
    ['표에 없는 컨텐츠는 기본 카드', weekly({ apiName: '에픽 던전 : 새 던전', nowCount: 1, maxCount: 2 }), '1/2(count) 바 1/2'],
  ])('%s', (_, content, expected) => {
    expect(summary(weeklyContentStatus(content, 300, false))).toBe(expected)
  })

  it('요구 레벨이 없는 길드 · 유니온은 낮은 레벨에서도 진행 불가가 아니다', () => {
    expect(summary(weeklyContentStatus(weekly({ contentKey: 'guild_underground_waterway', nowCount: 1200 }), 1, false))).toBe('1200점(count) 그림')
  })

  describe('에픽 던전 주간 한도', () => {
    const epic = (key: string, nowCount: number): WeeklyContent => weekly({ contentKey: `epic_dungeon_${key}`, nowCount, maxCount: 5 })
    const statusOf = (list: WeeklyContent[], index: number, level: number): string => {
      const closed = weeklyLimitClosedKeys(list)
      const content = list[index]
      return summary(weeklyContentStatus(content, level, content.contentKey !== null && closed.has(content.contentKey)))
    }
    const 셋완료 = [epic('high_mountain', 5), epic('angler_company', 5), epic('nightmare_paradise', 0), epic('aurum_regis', 5)]

    it('한도가 찼고 미완료면 굵은 마감이다', () => {
      expect(statusOf(셋완료, 2, 300)).toBe('마감(idle 굵게) 그림')
    })

    it('한도가 찼어도 완료한 던전은 완료다', () => {
      expect(statusOf(셋완료, 0, 300)).toBe('완료(done) 그림')
    })

    it('요구 레벨 미달은 마감보다 앞이다', () => {
      const 아우룸만남음 = [epic('high_mountain', 5), epic('angler_company', 5), epic('nightmare_paradise', 5), epic('aurum_regis', 0)]
      expect(statusOf(아우룸만남음, 3, 285)).toBe('진행 불가(idle) 그림')
    })
  })
})
