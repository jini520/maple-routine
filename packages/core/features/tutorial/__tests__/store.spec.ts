import { installFakePreferences, type FakePreferences } from '../../../storage/__tests__/fake-preferences'
import { getSeenGuides } from '../../../storage/seen-guides'
import { recordUsageAction } from '../../usage-log/record'
import { neededTutorialTopics } from '../eligibility'
import {
  __resetTutorialForTest,
  advanceTutorial,
  enterTutorial,
  holdTutorial,
  leaveTutorial,
  loseTutorialAnchor,
  pressTutorial,
  replayTutorials,
  skipTutorial,
  useTutorialStore,
} from '../store'

jest.mock('../eligibility', () => ({ neededTutorialTopics: jest.fn() }))
jest.mock('../../usage-log/record', () => ({ recordUsageAction: jest.fn() }))

const needed = neededTutorialTopics as jest.MockedFunction<typeof neededTutorialTopics>
const log = recordUsageAction as jest.MockedFunction<typeof recordUsageAction>

let preferences: FakePreferences

beforeEach(() => {
  preferences = installFakePreferences()
  __resetTutorialForTest()
  needed.mockReset().mockImplementation(async (page) =>
    page === 'boss-profit' ? ['party-size', 'difficulty', 'forecast'] : page === 'calculator' ? ['forecast'] : ['weekly-time'],
  )
  log.mockReset()
})

/** 저장소만 남기고 앱을 다시 켠 것처럼 만든다. */
function restart(): void {
  __resetTutorialForTest()
}

const run = () => useTutorialStore.getState().run
const anchor = () => run()?.steps[run()!.index]?.anchor ?? null
const names = () => log.mock.calls.map(([name]) => name)

describe('시작과 끝', () => {
  it('끝까지 보면 다시 들어와도, 앱을 다시 켜도 뜨지 않는다', async () => {
    await enterTutorial('party-schedule')
    pressTutorial('party-add')
    pressTutorial('party-repeat')
    pressTutorial('party-weekly-time')
    expect(anchor()).toBe('party-bosses')
    advanceTutorial()
    expect(run()).toBeNull()

    await enterTutorial('party-schedule')
    expect(run()).toBeNull()

    restart()
    await enterTutorial('party-schedule')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:party-schedule', 'guide-done:party-schedule'])
  })

  it('건너뛰면 그 단계의 번호를 적고 다시 뜨지 않는다', async () => {
    await enterTutorial('boss-profit', { omit: ['boss-profit-card'] })
    advanceTutorial()
    skipTutorial()

    await enterTutorial('boss-profit')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:boss-profit', 'guide-skip:boss-profit:3'])
  })

  it('중간에 페이지를 떠나면 본 것이 아니다. 다시 들어오면 처음부터다', async () => {
    await enterTutorial('party-schedule')
    pressTutorial('party-add')
    leaveTutorial('party-schedule')
    expect(run()).toBeNull()

    await enterTutorial('party-schedule')
    expect(anchor()).toBe('party-add')
  })

  it('다른 페이지가 떠나도 지금 튜토리얼은 그대로다', async () => {
    await enterTutorial('calculator')
    leaveTutorial('boss-profit')

    expect(run()?.page).toBe('calculator')
  })

  it('판정을 기다리는 사이에 페이지를 떠났으면 시작하지 않는다', async () => {
    const entering = enterTutorial('calculator')
    leaveTutorial('calculator')
    await entering

    expect(run()).toBeNull()
  })
})

describe('넘기기', () => {
  it('직접 누르는 단계는 그 버튼을 눌러야 넘어간다', async () => {
    await enterTutorial('calculator')

    advanceTutorial()
    expect(pressTutorial('calculator-import')).toBe(false)
    expect(anchor()).toBe('calculator-menu')

    expect(pressTutorial('calculator-menu')).toBe(true)
    expect(anchor()).toBe('calculator-import')
  })
})

describe('볼 사람', () => {
  it('해당하지 않으면 본 것으로 적어서 나중에 해당하게 되어도 뜨지 않는다', async () => {
    needed.mockResolvedValue([])
    await enterTutorial('calculator')
    expect(run()).toBeNull()

    needed.mockResolvedValue(['forecast'])
    restart()
    await enterTutorial('calculator')
    expect(run()).toBeNull()
    expect(log).not.toHaveBeenCalled()
  })

  it('가리킬 것이 없는 주제는 남겨 두었다가 다음에 보여 준다', async () => {
    await enterTutorial('boss-profit', { absent: ['party-size', 'difficulty'] })
    expect(run()?.steps.map((step) => step.anchor)).toEqual(['boss-profit-total'])
    advanceTutorial()

    await enterTutorial('boss-profit')
    expect(run()?.steps.map((step) => step.anchor)).toEqual([
      'boss-profit-card',
      'boss-profit-change',
      'boss-profit-manage',
      'boss-profit-difficulty',
    ])
  })

  it('저장소를 읽지 못하면 띄우지 않는다', async () => {
    preferences.get.mockRejectedValue(new Error('읽기 실패'))
    await enterTutorial('calculator')
    expect(run()).toBeNull()
  })

  it('저장하지 못해도 이번 실행에서는 다시 뜨지 않는다', async () => {
    preferences.set.mockRejectedValue(new Error('쓰기 실패'))
    await enterTutorial('calculator')
    skipTutorial()

    await enterTutorial('calculator')
    expect(run()).toBeNull()
  })
})

describe('파티를 저장한 뒤의 단계', () => {
  async function finishWeekly(): Promise<void> {
    await enterTutorial('party-schedule')
    pressTutorial('party-add')
    pressTutorial('party-repeat')
    pressTutorial('party-weekly-time')
    advanceTutorial()
  }

  it('앞 단계를 끝까지 봤으면 파티를 저장해 해당하지 않게 되어도 뜬다', async () => {
    await finishWeekly()
    needed.mockResolvedValue([])

    await enterTutorial('party-time')
    expect(anchor()).toBe('party-time-button')
  })

  it('앞 단계를 보기 전이거나, 건너뛰었거나, 해당하지 않았으면 뜨지 않는다', async () => {
    await enterTutorial('party-time')
    expect(run()).toBeNull()

    await enterTutorial('party-schedule')
    skipTutorial()
    await enterTutorial('party-time')
    expect(run()).toBeNull()

    __resetTutorialForTest()
    preferences.clear()
    needed.mockResolvedValue([])
    await enterTutorial('party-schedule')
    await enterTutorial('party-time')
    expect(run()).toBeNull()
  })
})

describe('가리킬 곳을 찾지 못함', () => {
  it('첫 단계면 본 것이 아니지만 이번에 들어온 동안은 다시 시작하지 않는다', async () => {
    await enterTutorial('calculator')
    loseTutorialAnchor()
    await enterTutorial('calculator')
    expect(run()).toBeNull()

    leaveTutorial('calculator')
    await enterTutorial('calculator')
    expect(anchor()).toBe('calculator-menu')
  })

  it('넘어간 뒤에 잃으면 본 것으로 적는다', async () => {
    await enterTutorial('calculator')
    pressTutorial('calculator-menu')
    loseTutorialAnchor()
    leaveTutorial('calculator')

    await enterTutorial('calculator')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:calculator', 'guide-lost:calculator:2'])
  })
})

describe('다시 보기', () => {
  it('본 것을 지우고, 쓴 적이 있어도 페이지마다 한 번씩 띄운다', async () => {
    needed.mockResolvedValue([])
    await enterTutorial('calculator')
    await replayTutorials()

    restart()
    await enterTutorial('calculator')
    expect(anchor()).toBe('calculator-menu')
    skipTutorial()

    await enterTutorial('calculator')
    expect(run()).toBeNull()
    expect(await getSeenGuides()).toEqual({ seen: ['calculator:forecast'], replay: true })
  })
})

describe('비키기', () => {
  it('잡은 것이 모두 풀려야 다시 보인다. 같은 것을 두 번 풀어도 한 번이다', () => {
    const first = holdTutorial()
    const second = holdTutorial()
    first()
    first()
    expect(useTutorialStore.getState().holds).toBe(1)
    second()
    expect(useTutorialStore.getState().holds).toBe(0)
  })
})
