import { INITIAL_GAME_DATA, SECTIONS } from '../../../lib/game-data/sections'
import { installFakePreferences, type FakePreferences } from '../../../storage/__tests__/fake-preferences'
import { recordUsageAction } from '../../usage-log/record'
import { neededTutorialTopics } from '../eligibility'
import { tutorialTopicsOf, type TutorialPage } from '../steps'
import {
  __resetTutorialForTest,
  advanceTutorial,
  enterTutorial,
  holdTutorial,
  leaveTutorial,
  loseTutorialAnchor,
  pressTutorial,
  playTutorial,
  skipTutorial,
  stopTutorial,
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
  needed.mockReset().mockImplementation(async (page) => tutorialTopicsOf(page))
  log.mockReset()
})

/** 저장소만 남기고 앱을 다시 켠 것처럼 만든다. */
function restart(): void {
  __resetTutorialForTest()
}

const enter = (page: TutorialPage) => enterTutorial(page, 'app')
const run = () => useTutorialStore.getState().run
const now = () => run()?.moves[run()!.index]
const at = () => (now() === undefined ? null : `${now()!.step}-${now()!.action}`)
const names = () => log.mock.calls.map(([name]) => name)

/** 밝힌 곳을 누르거나 `다음` 을 눌러 `label` 동작까지 간다. 비우면 끝까지 간다 */
function play(label?: string): void {
  while (run() !== null && at() !== label) {
    if (now()!.advance === 'press') pressTutorial()
    else advanceTutorial()
  }
}

describe('시작과 끝', () => {
  it('끝까지 보면 다시 들어와도, 앱을 다시 켜도 뜨지 않는다', async () => {
    await enter('party-schedule')
    play()
    expect(run()).toBeNull()

    await enter('party-schedule')
    expect(run()).toBeNull()

    restart()
    await enter('party-schedule')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:party-schedule', 'guide-done:party-schedule'])
  })

  it('건너뛰면 그 단계와 동작의 번호를 적고 다시 뜨지 않는다', async () => {
    await enter('boss-profit')
    play('2-3')
    skipTutorial()

    await enter('boss-profit')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:boss-profit', 'guide-skip:boss-profit:2-3'])
  })

  it('중간에 페이지를 떠나면 본 것이 아니다. 다시 들어오면 처음부터다', async () => {
    await enter('party-schedule')
    pressTutorial()
    leaveTutorial('party-schedule')
    expect(run()).toBeNull()

    await enter('party-schedule')
    expect(at()).toBe('1-1')
  })

  it('다른 페이지가 떠나도 지금 튜토리얼은 그대로다', async () => {
    await enter('calculator')
    leaveTutorial('boss-profit')

    expect(run()?.page).toBe('calculator')
  })

  it('판정을 기다리는 사이에 페이지를 떠났으면 시작하지 않는다', async () => {
    const entering = enter('calculator')
    leaveTutorial('calculator')
    await entering

    expect(run()).toBeNull()
  })
})

describe('넘기기', () => {
  it('누르는 동작은 밝힌 곳을 눌러야, 결과를 보여 주는 동작은 `다음` 을 눌러야 넘어간다', async () => {
    await enter('calculator')

    advanceTutorial()
    expect(at()).toBe('1-1')
    pressTutorial()
    expect(at()).toBe('1-2')
    pressTutorial()
    expect(now()?.advance).toBe('look')

    pressTutorial()
    expect(at()).toBe('1-3')
    advanceTutorial()
    expect(at()).toBe('2-1')
  })
})

describe('볼 사람', () => {
  it('해당하지 않으면 본 것으로 적어서 나중에 해당하게 되어도 뜨지 않는다', async () => {
    needed.mockResolvedValue([])
    await enter('calculator')
    expect(run()).toBeNull()

    needed.mockResolvedValue(['forecast'])
    restart()
    await enter('calculator')
    expect(run()).toBeNull()
    expect(log).not.toHaveBeenCalled()
  })

  it('데모에 쓸 보스 표를 받은 적이 없으면 본 것으로 적지 않고 다음에 시작한다', async () => {
    SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
    await enter('boss-profit')
    expect(run()).toBeNull()

    SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
    await enter('boss-profit')
    expect(at()).toBe('1-1')
  })

  it('저장소를 읽지 못하면 띄우지 않는다', async () => {
    preferences.get.mockRejectedValue(new Error('읽기 실패'))
    await enter('calculator')
    expect(run()).toBeNull()
  })

  it('저장하지 못해도 이번 실행에서는 다시 뜨지 않는다', async () => {
    preferences.set.mockRejectedValue(new Error('쓰기 실패'))
    await enter('calculator')
    skipTutorial()

    await enter('calculator')
    expect(run()).toBeNull()
  })
})

describe('보스 수입과 보스 관리에서 겹치는 인원', () => {
  const steps = () => [...new Set(run()?.moves.map((move) => move.step))]

  it('보스 수입에서 끝까지 본 사람에게 보스 관리는 난이도만 보여 준다', async () => {
    await enter('boss-profit')
    play()

    await enter('boss-manage')
    expect(steps()).toEqual([2])
  })

  it('보스 관리에서 끝까지 본 사람에게 보스 수입은 보스 관리로 가지 않는다', async () => {
    await enter('boss-manage')
    play()

    await enter('boss-profit')
    expect(steps()).toEqual([1, 2, 4, 5])
    expect(run()?.moves.some((move) => move.scene.screen === 'boss-manage')).toBe(false)
  })

  it('건너뛴 사람에게는 다른 페이지에서 다시 보여 준다', async () => {
    await enter('boss-profit')
    skipTutorial()

    await enter('boss-manage')
    expect(steps()).toEqual([1, 2, 3])
  })
})

describe('가리킬 곳을 찾지 못함', () => {
  it('첫 동작이면 본 것이 아니지만 이번에 들어온 동안은 다시 시작하지 않는다', async () => {
    await enter('calculator')
    loseTutorialAnchor()
    await enter('calculator')
    expect(run()).toBeNull()

    leaveTutorial('calculator')
    await enter('calculator')
    expect(at()).toBe('1-1')
  })

  it('넘어간 뒤에 잃으면 본 것으로 적는다', async () => {
    await enter('calculator')
    pressTutorial()
    loseTutorialAnchor()
    leaveTutorial('calculator')

    await enter('calculator')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:calculator', 'guide-lost:calculator:1-2'])
  })
})

describe('목록에서 고른 튜토리얼', () => {
  const choose = (page: TutorialPage) => playTutorial(page, 'app')

  it('본 적이 있고 볼 사람이 아니어도 모든 주제를 처음부터 보여 준다', async () => {
    await enter('boss-profit')
    play()
    needed.mockResolvedValue([])

    expect(await choose('boss-manage')).toBe(true)
    expect(at()).toBe('1-1')
    expect(run()?.topics).toEqual(tutorialTopicsOf('boss-manage'))
  })

  it('여기서 본 것은 그 페이지에 들어갔을 때 다시 뜨지 않는다', async () => {
    await choose('calculator')
    play()

    restart()
    await enter('calculator')
    expect(run()).toBeNull()
  })

  it('더보기를 떠나면 본 것으로 적지 않고 닫는다', async () => {
    await choose('calculator')
    stopTutorial()
    expect(run()).toBeNull()

    await enter('calculator')
    expect(at()).toBe('1-1')
  })

  it('저장소를 읽지 못해도 재생한다', async () => {
    preferences.get.mockRejectedValue(new Error('읽기 실패'))
    expect(await choose('calculator')).toBe(true)
    play()
    expect(run()).toBeNull()
  })

  it('데모에 쓸 보스 표를 받은 적이 없으면 시작하지 못했다고 알린다', async () => {
    SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
    expect(await choose('boss-profit')).toBe(false)
    expect(run()).toBeNull()
    SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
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
