import { TUTORIAL_LIST, tutorialIntroOf, tutorialMovesOf, type TutorialLayout, type TutorialPage } from '../steps'

const PAGES = TUTORIAL_LIST.map(({ page }) => page)
const LAYOUTS: readonly TutorialLayout[] = ['app', 'tablet', 'wide', 'mid', 'narrow']

const anchorsOf = (page: TutorialPage, layout: TutorialLayout): string[] => tutorialMovesOf(page, layout).map(({ anchor }) => anchor)

describe('tutorialMovesOf', () => {
  it('이미 보이는 것을 여는 동작을 뺀다', () => {
    // 캐릭터 목록과 보스 카드가 나란하면 고른 캐릭터의 보스가 처음부터 보인다.
    const opens = (layout: TutorialLayout) => tutorialMovesOf('boss-profit', layout).some(({ anchor, advance }) => anchor === 'boss-profit-card' && advance === 'press')
    expect(LAYOUTS.filter(opens)).toEqual(['app', 'narrow'])
    // 웹의 중간 · 넓은 폭에는 가져오기 버튼이 바로 보인다.
    expect(LAYOUTS.filter((layout) => anchorsOf('calculator', layout).includes('calculator-menu'))).toEqual(['app', 'tablet', 'narrow'])
  })

  it('하단바는 앱에만, 메뉴 서랍은 웹의 좁은 폭에만 있다', () => {
    expect(LAYOUTS.filter((layout) => anchorsOf('today', layout).includes('menu-back'))).toEqual(['app', 'tablet'])
    expect(LAYOUTS.filter((layout) => anchorsOf('today', layout).includes('menu-open'))).toEqual(['narrow'])
  })

  // 웹의 1024 미만에서 인벤토리는 창이 아니라 메뉴의 페이지다.
  it('수입·지출의 페이지는 배치마다 한 번만 세고, 가방은 웹의 넓은 폭에서만 가리킨다', () => {
    const titles = LAYOUTS.map((layout) => tutorialMovesOf('today', layout).filter(({ title }) => /^수입·지출에는|^인벤토리는/.test(title)).map(({ title }) => title))
    const five = ['수입·지출에는 다섯 페이지가 있어요']
    expect(titles).toEqual([
      ['수입·지출에는 네 페이지가 있어요'],
      ['수입·지출에는 네 페이지가 있어요'],
      ['수입·지출에는 네 페이지가 있어요', '인벤토리는 오른쪽 아래에 있어요'],
      five,
      five,
    ])
  })

  it('가계부의 ＋ 를 글자 버튼으로 부르는 것은 웹의 넓은 폭뿐이다', () => {
    const says = (layout: TutorialLayout) => tutorialMovesOf('hunt-income', layout).find(({ anchor, advance }) => anchor === 'cashbook-add' && advance === 'press')!.text
    expect(LAYOUTS.filter((layout) => says(layout).includes('‘기록 추가’'))).toEqual(['wide'])
    expect(LAYOUTS.filter((layout) => says(layout).startsWith('＋'))).toEqual(['app', 'tablet', 'mid', 'narrow'])
  })

  it('버튼이 있는 곳을 앱과 웹에서 다르게 말하고, 태블릿은 앱의 말을 따른다', () => {
    const textOf = (layout: TutorialLayout) => tutorialMovesOf('today', layout).find(({ anchor, isStart }) => anchor === 'menu-schedule' && !isStart)?.text
    expect(textOf('app')).toContain('화면 아래')
    expect(textOf('tablet')).toBe(textOf('app'))
    expect(textOf('wide')).toContain('화면 위')
  })

  it.each(PAGES.flatMap((page) => LAYOUTS.map((layout) => [page, layout] as const)))(
    '%s · %s: 단계마다 말풍선만 읽는 시작이 하나 있고, 결과를 보여 주며 끝난다',
    (page, layout) => {
      const moves = tutorialMovesOf(page, layout)
      const steps = moves.map(({ step }) => step)
      expect(steps).toEqual([...steps].sort((a, b) => a - b))
      for (const step of new Set(steps)) {
        const inStep = moves.filter((move) => move.step === step)
        expect(inStep.map(({ isStart }) => isStart)).toEqual(inStep.map((_, index) => index === 0))
        expect(inStep.map(({ turn }) => turn)).toEqual(inStep.map((_, index) => index + 1))
        expect(inStep.length).toBeGreaterThan(1)
      }
      expect(new Set(moves.map(({ step, action }) => `${step}-${action}`)).size).toBe(moves.length)
      expect(moves.at(-1)?.advance).toBe('look')
    },
  )

  // 사용자가 정한 말투다. 제목에는 마침표가 없고 설명은 마침표로 끝난다.
  it.each(PAGES)('%s: 첫 화면과 단계의 문구가 정한 말투를 지킨다', (page) => {
    for (const layout of LAYOUTS) {
      const { label, text: intro } = tutorialIntroOf(page, layout)
      for (const { title, text } of [{ title: label, text: intro }, ...tutorialMovesOf(page, layout)]) {
        expect(title).not.toMatch(/\.$/)
        expect(text).toMatch(/\.$/)
        expect(`${title} ${text}`).not.toMatch(/주세요|잡[다는은아았]|처치|써요|쓰는/)
      }
    }
  })

  it('첫 화면은 앱과 웹에서 다른 것을 다르게 말한다', () => {
    const introOf = (page: TutorialPage) => LAYOUTS.map((layout) => tutorialIntroOf(page, layout).text)
    // 메뉴가 있는 곳
    expect(introOf('today').map((text) => text.includes('아래 메뉴'))).toEqual([true, true, false, false, false])
    // 시작 전 알림은 앱에만 있다.
    expect(introOf('party-schedule').map((text) => text.includes('알림'))).toEqual([true, true, false, false, false])
  })
})
