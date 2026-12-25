import { tutorialStepsOf } from '../steps'

const anchorsOf = (...args: Parameters<typeof tutorialStepsOf>): string[] => tutorialStepsOf(...args).map((step) => step.anchor)

describe('tutorialStepsOf', () => {
  it('해당하는 주제의 단계만 문서의 차례대로 고른다', () => {
    expect(anchorsOf('boss-profit', ['forecast'], [])).toEqual(['boss-profit-total'])
    expect(anchorsOf('boss-profit', ['difficulty'], [])).toEqual(['boss-profit-card', 'boss-profit-difficulty'])
    expect(anchorsOf('boss-profit', ['difficulty', 'party-size', 'forecast'], [])).toEqual([
      'boss-profit-card',
      'boss-profit-change',
      'boss-profit-manage',
      'boss-profit-difficulty',
      'boss-profit-total',
    ])
    expect(anchorsOf('boss-manage', ['difficulty'], [])).toEqual(['boss-manage-difficulty', 'boss-manage-save'])
  })

  it('이 화면에 필요 없는 단계를 빼도 단계 번호는 문서의 번호 그대로다', () => {
    const steps = tutorialStepsOf('calculator', ['forecast'], ['calculator-menu', 'calculator-characters'])

    expect(steps.map((step) => [step.number, step.anchor])).toEqual([[2, 'calculator-import']])
  })
})
