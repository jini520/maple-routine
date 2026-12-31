// 남은 스케줄 퀘스트 이름표의 색. 앱과 웹이 같은 값을 읽는다. 색이 빠진 퀘스트는 테마 색으로 그려져 화면에서 눈에 띄지 않으므로 여기서 찾는다.
import { contrastHex } from '@maple-routine/core/lib/color'
import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { GUILD_UNDERGROUND_WATERWAY_KEY } from '@maple-routine/core/lib/scheduler/content-kinds'
import { contentTemplate } from '@maple-routine/core/lib/scheduler/contents'
import { getShareScope } from '@maple-routine/core/lib/scheduler/scheduler-content-scope'
import { questColorsOf } from '@maple-routine/tokens/quest-color'

/** 남은 스케줄에 나올 수 있고 이름표에 그림이 서는 퀘스트. 공유 컨텐츠는 남은 스케줄에 없고 지하 수로는 글자다 */
const 그림_있는_퀘스트 = Object.values(contentTemplate())
  .flat()
  .map((content) => content.key)
  .filter((key) => getShareScope(key) === 'character' && key !== GUILD_UNDERGROUND_WATERWAY_KEY && contentIconOf(key).image !== null)

describe('questColorsOf', () => {
  it('남은 스케줄에 나올 수 있고 그림이 있는 퀘스트에 모두 색이 있다', () => {
    expect(그림_있는_퀘스트).toContain('daily_quest_ultima_polis')
    expect(그림_있는_퀘스트.filter((key) => questColorsOf(key) === null)).toEqual([])
  })

  it('라이트 · 다크 모두 글자와 바탕의 대비가 4.5 이상이다', () => {
    const 낮은것 = 그림_있는_퀘스트.flatMap((key) => {
      const colors = questColorsOf(key)
      if (colors === null) return []
      return (['light', 'dark'] as const).filter((mode) => contrastHex(colors[mode].ink, colors[mode].background) < 4.5).map((mode) => `${key} ${mode}`)
    })

    expect(낮은것).toEqual([])
  })

  it('표에 없는 컨텐츠와 색을 모르는 컨텐츠는 `null` 이다', () => {
    expect(questColorsOf(null)).toBeNull()
    expect(questColorsOf('daily_quest_not_yet_known')).toBeNull()
  })
})
