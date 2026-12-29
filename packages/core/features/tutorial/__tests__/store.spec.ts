import { INITIAL_GAME_DATA, SECTIONS } from '../../../lib/game-data/sections'
import { installFakePreferences, type FakePreferences } from '../../../storage/__tests__/fake-preferences'
import { getSeenGuides, setSeenGuides } from '../../../storage/seen-guides'
import { recordUsageAction } from '../../usage-log/record'
import type { TutorialPage } from '../steps'
import {
  __resetTutorialForTest,
  acceptTutorial,
  advanceTutorial,
  declineTutorial,
  enterTutorial,
  exitTutorial,
  holdTutorial,
  leaveTutorial,
  loseTutorialAnchor,
  playTutorial,
  pressTutorial,
  skipTutorialStep,
  stopTutorial,
  useTutorialStore,
} from '../store'

jest.mock('../../usage-log/record', () => ({ recordUsageAction: jest.fn() }))

const log = recordUsageAction as jest.MockedFunction<typeof recordUsageAction>

let preferences: FakePreferences

beforeEach(() => {
  preferences = installFakePreferences()
  __resetTutorialForTest()
  log.mockReset()
})

/** 본 표시가 저장소에 적힐 때까지 기다린다. */
const saved = () => new Promise((done) => setImmediate(done))

/** 저장소만 남기고 앱을 다시 켠 것처럼 만든다. */
async function restart(): Promise<void> {
  await saved()
  __resetTutorialForTest()
}

const enter = (page: TutorialPage) => enterTutorial(page, 'app')
const run = () => useTutorialStore.getState().run
const now = () => run()?.moves[run()!.index]
const at = () => (now() === undefined ? null : `${now()!.step}-${now()!.action}`)
const names = () => log.mock.calls.map(([name]) => name)

/** 페이지에 들어와 첫 화면의 `보기` 를 누른다. */
async function begin(page: TutorialPage): Promise<void> {
  await enter(page)
  acceptTutorial()
}

/** 밝힌 곳을 누르거나 `다음` 을 눌러 `label` 동작까지 간다. 비우면 끝까지 간다 */
function play(label?: string): void {
  while (run() !== null && at() !== label) {
    if (now()!.advance === 'press') pressTutorial()
    else advanceTutorial()
  }
}

describe('첫 화면', () => {
  it('들어오면 볼지 먼저 묻고, `보기` 를 눌러야 1단계가 시작된다', async () => {
    await enter('boss-manage')
    expect(run()?.intro).toEqual({ label: '보스 관리', text: '보스마다 파티 인원과 분배 방식을 미리 정할 수 있어요.' })

    acceptTutorial()
    expect(run()?.intro).toBeNull()
    expect(at()).toBe('1-1')
    expect(names()).toEqual(['guide-shown:boss-manage', 'guide-start:boss-manage'])
  })

  it('거절하면 다시 들어와도, 앱을 다시 켜도 묻지 않는다', async () => {
    await enter('today')
    declineTutorial()
    expect(run()).toBeNull()

    await enter('today')
    expect(run()).toBeNull()
    await restart()
    await enter('today')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:today', 'guide-decline:today'])
  })

  it('답하지 않고 페이지를 떠나면 다음에 들어왔을 때 다시 묻는다', async () => {
    await enter('accounts')
    leaveTutorial('accounts')
    expect(run()).toBeNull()

    await enter('accounts')
    expect(run()?.intro).not.toBeNull()
  })
})

describe('시작과 끝', () => {
  it('끝까지 보면 다시 들어와도, 앱을 다시 켜도 뜨지 않는다', async () => {
    await begin('party-schedule')
    play()
    expect(run()).toBeNull()

    await enter('party-schedule')
    expect(run()).toBeNull()
    await restart()
    await enter('party-schedule')
    expect(run()).toBeNull()
    expect(names()).toEqual(['guide-shown:party-schedule', 'guide-start:party-schedule', 'guide-done:party-schedule'])
  })

  it('한 페이지에서 본 것이 다른 페이지의 튜토리얼을 막지 않는다', async () => {
    await begin('boss-profit')
    play()

    await enter('boss-manage')
    expect(run()?.page).toBe('boss-manage')
  })

  it('종료하면 멈춘 동작의 번호를 적고 다시 뜨지 않는다', async () => {
    await begin('boss-profit')
    play('2-3')
    exitTutorial()
    expect(run()).toBeNull()

    await enter('boss-profit')
    expect(run()).toBeNull()
    expect(names().at(-1)).toBe('guide-exit:boss-profit:2-3')
  })

  it('중간에 페이지를 떠나면 본 것이 아니다. 다시 들어오면 첫 화면부터다', async () => {
    await begin('party-schedule')
    play('1-3')
    leaveTutorial('party-schedule')
    expect(run()).toBeNull()

    await begin('party-schedule')
    expect(at()).toBe('1-1')
  })

  it('다른 페이지가 떠나도 지금 튜토리얼은 그대로다', async () => {
    await enter('calculator')
    leaveTutorial('boss-profit')

    expect(run()?.page).toBe('calculator')
  })

  it('본 표시를 읽는 사이에 페이지를 떠났으면 시작하지 않는다', async () => {
    const entering = enter('calculator')
    leaveTutorial('calculator')
    await entering

    expect(run()).toBeNull()
  })
})

describe('넘기기', () => {
  it('누르는 동작은 밝힌 곳을 눌러야, 결과를 보여 주는 동작은 `다음` 을 눌러야 넘어간다', async () => {
    await begin('calculator')

    pressTutorial()
    expect(at()).toBe('1-1')
    advanceTutorial()
    expect(at()).toBe('1-2')
    advanceTutorial()
    expect(at()).toBe('1-2')
    pressTutorial()
    expect(at()).toBe('1-3')
  })

  it('`건너뛰기` 는 남은 동작을 넘기고 다음 단계의 시작으로 간다. 마지막 단계에서는 아무것도 하지 않는다', async () => {
    await begin('calculator')
    play('1-3')
    skipTutorialStep()
    expect(at()).toBe('2-1')
    expect(now()?.isStart).toBe(true)
    expect(names().at(-1)).toBe('guide-skip:calculator:1-3')

    skipTutorialStep()
    expect(at()).toBe('3-1')
    skipTutorialStep()
    expect(at()).toBe('3-1')
    expect(names().at(-1)).toBe('guide-skip:calculator:2-1')
  })
})

describe('표와 저장소', () => {
  it('데모에 쓸 보스 표를 받은 적이 없으면 본 것으로 적지 않고 다음에 묻는다', async () => {
    SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
    await enter('boss-profit')
    expect(run()).toBeNull()

    SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
    await enter('boss-profit')
    expect(run()?.page).toBe('boss-profit')
  })

  it('데모의 드롭을 추가할 보스가 표에 없으면 띄우지 않는다. 그 줄을 그리다 앱이 꺼진다', async () => {
    const { id } = INITIAL_GAME_DATA.bosses.bosses.find(({ key }) => key === 'chosen_seren')!
    SECTIONS.bosses.table.set({
      ...INITIAL_GAME_DATA.bosses,
      bossDifficulties: INITIAL_GAME_DATA.bosses.bossDifficulties.filter(({ bossId }) => bossId !== id),
    })
    await enter('boss-profit')
    expect(run()).toBeNull()
    SECTIONS.bosses.table.set(INITIAL_GAME_DATA.bosses)
  })

  it('다른 탭에서 본 것은 여기서도 띄우지 않고, 여기서 본 것을 적을 때 지우지 않는다', async () => {
    await enter('today')
    await setSeenGuides(['boss-manage'])
    declineTutorial()
    await saved()
    expect(await getSeenGuides()).toEqual(['boss-manage', 'today'])

    await enter('boss-manage')
    expect(run()).toBeNull()
  })

  it('저장소를 읽지 못하면 띄우지 않는다', async () => {
    preferences.get.mockRejectedValue(new Error('읽기 실패'))
    await enter('calculator')
    expect(run()).toBeNull()
  })

  it('저장하지 못해도 이번 실행에서는 다시 뜨지 않는다', async () => {
    preferences.set.mockRejectedValue(new Error('쓰기 실패'))
    await enter('calculator')
    declineTutorial()

    await enter('calculator')
    expect(run()).toBeNull()
  })
})

describe('가리킬 곳을 찾지 못함', () => {
  it('첫 동작이면 본 것이 아니지만 이번에 들어온 동안은 다시 시작하지 않는다', async () => {
    await begin('calculator')
    loseTutorialAnchor()
    await enter('calculator')
    expect(run()).toBeNull()

    leaveTutorial('calculator')
    await enter('calculator')
    expect(run()?.page).toBe('calculator')
  })

  it('넘어간 뒤에 잃으면 본 것으로 적는다', async () => {
    await begin('calculator')
    play('1-2')
    loseTutorialAnchor()
    leaveTutorial('calculator')

    await enter('calculator')
    expect(run()).toBeNull()
    expect(names().at(-1)).toBe('guide-lost:calculator:1-2')
  })
})

describe('목록에서 고른 튜토리얼', () => {
  const choose = (page: TutorialPage) => playTutorial(page, 'app')

  it('본 적이 있어도 묻지 않고 1단계부터 보여 준다', async () => {
    await enter('boss-manage')
    declineTutorial()
    log.mockReset()

    expect(choose('boss-manage')).toBe(true)
    expect(run()?.intro).toBeNull()
    expect(at()).toBe('1-1')
    expect(names()).toEqual(['guide-start:boss-manage'])
  })

  it('여기서 본 것은 그 페이지에 들어갔을 때 다시 뜨지 않는다', async () => {
    choose('calculator')
    play()

    await restart()
    await enter('calculator')
    expect(run()).toBeNull()
  })

  it('첫 동작의 가리킬 곳을 찾지 못해 닫혀도 그 페이지에 들어가면 뜬다', async () => {
    choose('calculator')
    loseTutorialAnchor()
    await enter('calculator')
    expect(run()?.page).toBe('calculator')
  })

  it('더보기를 떠나면 본 것으로 적지 않고 닫는다', async () => {
    choose('calculator')
    stopTutorial()
    expect(run()).toBeNull()

    await enter('calculator')
    expect(run()?.page).toBe('calculator')
  })

  it('저장소를 읽지 못해도 재생한다', async () => {
    preferences.get.mockRejectedValue(new Error('읽기 실패'))
    expect(choose('calculator')).toBe(true)
    play()
    expect(run()).toBeNull()
  })

  it('데모에 쓸 보스 표를 받은 적이 없으면 시작하지 못했다고 알린다', async () => {
    SECTIONS.bosses.table.set({ ...INITIAL_GAME_DATA.bosses, bosses: [], bossDifficulties: [] })
    expect(choose('boss-profit')).toBe(false)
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
