// 남은 스케줄 퀘스트를 아이콘으로 그릴지 글자로 그릴지. 앱과 웹이 같은 분기를 부른다.
import type { ChecklistQuest } from '../remaining-schedule'
import { questMarkOf } from '../quest-mark'

const quest = (contentKey: string | null, name: string, score: number | null = null): ChecklistQuest => ({ contentKey, name, done: false, score })

describe('questMarkOf', () => {
  it('그림이 있는 퀘스트는 지역 아이콘이다', () => {
    expect(questMarkOf(quest('daily_quest_lacheln', '레헬른')).kind).toBe('icon')
  })

  // 빈 상자로는 무엇을 끝냈는지 알 수 없다. 이름표가 좁아 표 이름 앞의 `[길드]` 는 뗀다.
  it('그림이 없는 퀘스트는 빈 상자 대신 `[길드]` 를 뗀 이름 글자다', () => {
    expect(questMarkOf(quest('guild_flag_race', '[길드] 플래그 레이스'))).toEqual({ kind: 'text', label: '플래그 레이스', score: null })
    expect(questMarkOf(quest('guild_weekly_mission_points', '[길드] 주간 미션 포인트'))).toEqual({
      kind: 'text',
      label: '주간 미션 포인트',
      score: null,
    })
    expect(questMarkOf(quest(null, '지어낸 퀘스트'))).toEqual({ kind: 'text', label: '지어낸 퀘스트', score: null })
  })

  // 지하 수로는 보스 초상이 있지만, 점수에 상한이 없어 끝냈는지보다 몇 점인지가 볼 값이다.
  it('지하 수로는 그림이 있어도 `지하수로` 와 스케줄러 카드와 같은 꼴의 점수다', () => {
    expect(questMarkOf(quest('guild_underground_waterway', '[길드] 지하 수로', 52480))).toEqual({ kind: 'text', label: '지하수로', score: '52480점' })
    expect(questMarkOf(quest('guild_underground_waterway', '[길드] 지하 수로', 0))).toEqual({ kind: 'text', label: '지하수로', score: '0점' })
  })
})
