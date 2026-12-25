import { tutorialMovesOf, tutorialTopicsOf, type TutorialLayout, type TutorialPage, type TutorialTopic } from '../steps'

const PAGES: readonly TutorialPage[] = ['boss-manage', 'boss-profit', 'calculator', 'party-schedule', 'hunt-income']
const LAYOUTS: readonly TutorialLayout[] = ['app', 'wide', 'narrow']

const labelsOf = (page: TutorialPage, topics: readonly TutorialTopic[], layout: TutorialLayout = 'app'): string[] =>
  tutorialMovesOf(page, topics, layout).map((move) => `${move.step}-${move.action}`)

describe('tutorialMovesOf', () => {
  it('해당하는 주제의 동작만 문서의 차례대로 고르고, 번호는 문서의 번호 그대로다', () => {
    expect(labelsOf('boss-manage', ['party-setting'])).toEqual(['1-1', '1-2', '1-3', '3-1', '3-2'])
    expect(labelsOf('boss-manage', ['difficulty'])).toEqual(['2-1', '2-2', '2-3'])
    expect(labelsOf('boss-profit', ['difficulty'])).toEqual(['4-1', '4-2'])
    expect(labelsOf('boss-profit', ['forecast'])).toEqual(['5-1', '5-2', '5-3', '5-4', '5-5'])
  })

  it('보스 관리에서 인원을 정해 본 사람에게는 보스 수입에서 버튼만 밝히고 보스 관리로 가지 않는다', () => {
    const alone = tutorialMovesOf('boss-profit', ['party-size'], 'app')
    expect(alone.map((move) => `${move.step}-${move.action}`)).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '2-1'])
    expect(alone.at(-1)).toMatchObject({ anchor: 'boss-profit-manage', advance: 'look' })
    expect(alone.every((move) => move.scene.screen === 'boss-profit')).toBe(true)

    const both = tutorialMovesOf('boss-profit', ['party-size', 'party-setting'], 'app')
    expect(both.find((move) => move.anchor === 'boss-profit-manage')?.advance).toBe('press')
    expect(both.at(-1)?.scene.screen).toBe('boss-manage')
  })

  it('버튼이 다른 화면에서는 필요 없는 동작을 뺀다', () => {
    expect(labelsOf('boss-profit', ['party-size'], 'narrow')).toContain('1-1')
    expect(labelsOf('boss-profit', ['party-size'], 'wide')).not.toContain('1-1')
    expect(labelsOf('boss-profit', ['forecast'], 'narrow')).toEqual(['5-1', '5-3', '5-4', '5-5'])
    expect(labelsOf('calculator', ['forecast'], 'narrow')).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '2-4'])
    expect(labelsOf('calculator', ['forecast'], 'wide')).toEqual(['1-2', '1-3', '2-1', '2-3', '2-4'])
    expect(labelsOf('hunt-income', ['loot'], 'wide')).not.toContain('2-5')
  })

  it('새로 생긴 버튼의 위치를 앱과 웹에서 다르게 말한다', () => {
    const textOf = (layout: TutorialLayout) => tutorialMovesOf('party-schedule', ['weekly-time'], layout).find((move) => move.step === 3)?.text
    expect(textOf('app')).toContain('＋ 위에')
    expect(textOf('wide')).toContain('＋ 왼쪽에')
  })

  it.each(PAGES.flatMap((page) => LAYOUTS.map((layout) => [page, layout] as const)))(
    '%s · %s: 같은 단계의 동작은 이어져 있고, 결과를 보여 주며 끝난다',
    (page, layout) => {
      const moves = tutorialMovesOf(page, tutorialTopicsOf(page), layout)
      const steps = moves.map((move) => move.step)
      expect(steps).toEqual([...steps].sort((a, b) => a - b))
      expect(new Set(moves.map((move) => `${move.step}-${move.action}`)).size).toBe(moves.length)
      expect(moves.at(-1)?.advance).toBe('look')
    },
  )
})
