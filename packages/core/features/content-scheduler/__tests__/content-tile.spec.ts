// 컨텐츠 타일에 쓰는 글자와 완료. 앱과 웹의 타일이 같은 값을 그려야 같은 항목이 두 곳에서 다르게 읽히지 않는다.
import type { DailyContent, WeeklyContent } from '../../../types'
import type { ScheduledContent } from '../content-groups'
import { contentTileOf } from '../content-tile'

const BASE = { contentKey: null, apiName: '항목', kind: 'contents' as const, isRegistered: true, nowCount: 0, maxCount: 0, questState: null }
const daily = (overrides: Partial<DailyContent>): ScheduledContent => ({ section: 'daily', content: { ...BASE, ...overrides } })
const weekly = (overrides: Partial<WeeklyContent>): ScheduledContent => ({ section: 'weekly', content: { ...BASE, ...overrides } })

const LIST = { characterLevel: 300, closedKeys: new Set<string>() }

describe('contentTileOf', () => {
  it.each([
    ['횟수', daily({ contentKey: 'monster_park', nowCount: 7, maxCount: 14 }), { value: '7', unit: '/14' }, false],
    ['다 찬 횟수', daily({ contentKey: 'monster_park', nowCount: 14, maxCount: 14 }), { value: '14', unit: '/14' }, true],
    // 상한이 없는 값이라 완료로 세어도 끝난 타일로 그리지 않는다.
    ['점수', weekly({ contentKey: 'guild_underground_waterway', nowCount: 2400 }), { value: '2400', unit: '점' }, false],
    ['층', weekly({ contentKey: 'mu_lung_dojo', nowCount: 61 }), { value: '61', unit: '층' }, false],
    [
      '조사 횟수',
      weekly({ contentKey: 'weekly_quest_faithful_investigation_reward', kind: 'quest', nowCount: 2, maxCount: 2, questState: 1 }),
      { value: '2', unit: '회 완료' },
      false,
    ],
  ])('%s: 숫자와 단위를 나누고, 완료는 완료 판정을 따르되 점수 · 층수는 뺀다', (_, item, number, complete) => {
    expect(contentTileOf(item, LIST)).toMatchObject({ number, word: null, complete })
  })

  // 남은 일은 흐리지 않은 타일로 읽는다. 상태 글자를 쓰면 타일마다 글자가 하나씩 더 선다.
  it.each([
    [0, false],
    [1, false],
    [2, true],
  ] as const)('퀘스트 상태 %i 는 글자가 없고 완료는 %s 다', (questState, complete) => {
    expect(contentTileOf(daily({ contentKey: 'daily_quest_geardrak', kind: 'quest', questState }), LIST)).toMatchObject({
      number: null,
      word: null,
      complete,
    })
  })

  it('진행 불가 · 마감은 글자로 쓰고 완료로 치지 않는다', () => {
    const blocked = contentTileOf(daily({ contentKey: 'monster_park', nowCount: 14, maxCount: 14 }), { ...LIST, characterLevel: 104 })
    const closed = contentTileOf(weekly({ contentKey: 'epic_dungeon_aurum_regis', maxCount: 5 }), {
      ...LIST,
      closedKeys: new Set(['epic_dungeon_aurum_regis']),
    })

    expect(blocked).toMatchObject({ number: null, word: '진행 불가', complete: false })
    expect(closed).toMatchObject({ number: null, word: '마감', complete: false })
  })

  // 점수가 0 아니면 1000 이라 타일에 적지 않는다. 끝난 타일로 그리지 않으면 했는지 알 수 없다.
  it('플래그 레이스는 점수로 세지만 적을 숫자가 없어 끝난 타일로 그린다', () => {
    expect(contentTileOf(weekly({ contentKey: 'guild_flag_race', nowCount: 1000 }), LIST)).toMatchObject({ number: null, word: null, complete: true })
  })

  it('표에 없는 컨텐츠는 API 이름이고 그림이 없다', () => {
    expect(contentTileOf(weekly({ apiName: '새 컨텐츠', nowCount: 1, maxCount: 3 }), LIST)).toMatchObject({
      region: null,
      title: '새 컨텐츠',
      illustrated: false,
    })
  })
})
