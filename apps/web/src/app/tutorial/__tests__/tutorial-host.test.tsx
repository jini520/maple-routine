/**
 * @jest-environment jsdom
 */
/**
 * 볼지 묻는 첫 화면의 두 버튼과, 튜토리얼 층이 밝힌 곳을 누르면 데모를 다음 장면으로 넘기는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 가만히 서는지를 본다. 가리킬 곳이
 * 데모마다 있는지는 `demo-screen.test.tsx` 가 본다. 치수는 브라우저에서 잰다.
 */
import { tutorialMovesOf, type TutorialMove } from '@maple-routine/core/features/tutorial/steps'
import { __resetTutorialForTest, enterTutorial, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { recordUsageAction } from '@maple-routine/core/features/usage-log/record'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { ModalFrame } from '../../../components/organisms/ModalFrame'
import { demoAnchorElements } from '../demo/demo-anchors'
import { TutorialHost } from '../tutorial-host'

jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('@maple-routine/core/features/tutorial/use-tutorial-figure', () => ({
  useTutorialFigure: () => ({ name: '대표', imageUrl: 'https://open.api.nexon.com/figure' }),
}))

const SCREEN = { width: 1280, height: 800 }
const TARGET = { left: 600, top: 400, width: 60, height: 40 }
/** 가리킬 곳의 위치. 동작의 순번을 주면 그 동작에서 잰 것으로 답한다 */
let targetAt: (index: number) => Partial<typeof TARGET> = () => ({})

let host: HTMLDivElement
let root: Root

const element = (selector: string) => document.querySelector<HTMLElement>(selector)
const layer = () => element('[data-tutorial-layer]')
const demo = () => element('[data-tutorial-demo]')!
const bubble = () => element('[data-tutorial-bubble]')!
const pressButton = () => element('[data-tutorial-press]')
const buttonIn = (box: ParentNode, text: string) => [...box.querySelectorAll('button')].find(({ textContent }) => textContent === text)
const inBubble = (text: string) => buttonIn(bubble(), text)
const asking = () => element('[data-tutorial-ask]')
const press = (button: HTMLElement | null | undefined) => act(async () => button!.click())
const pressEscape = () => act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
const actions = () => jest.mocked(recordUsageAction).mock.calls.map(([name]) => name)
const index = () => useTutorialStore.getState().run?.index
const moves = () => useTutorialStore.getState().run!.moves

function reduceMotion(matches: boolean): void {
  window.matchMedia = (() => ({ matches, addEventListener() {}, removeEventListener() {} })) as never
}

/** 그 요소와 그것을 담은 상자에 걸린 움직임의 클래스 */
function motionsAround(selector: string): string[] {
  const names: string[] = []
  for (let node = element(selector); node !== null; node = node.parentElement) {
    names.push(...[...node.classList].filter((name) => /^(animate|transition)-/.test(name)))
  }
  return names
}

/** 한 번에 넘기면 되풀이 타이머를 콜백 안에서 지울 때 가짜 타이머가 던진다. 나누어 넘긴다 */
async function settle(ms = 300): Promise<void> {
  for (let passed = 0; passed < ms; passed += 60) await act(async () => void (await jest.advanceTimersByTimeAsync(60)))
}

function render(dialog: ReactNode = null): Promise<void> {
  return act(async () =>
    root.render(
      <>
        {dialog}
        <TutorialHost />
      </>,
    ),
  )
}

/** 첫 화면에서 `보기` 를 눌러 1단계를 연다 */
async function open(page: 'boss-manage' | 'party-schedule', behind?: ReactNode): Promise<void> {
  await render(behind)
  await act(async () => enterTutorial(page, 'wide'))
  await press(buttonIn(asking()!, '보기'))
  await settle()
}

/** 지금 동작을 하고 다음에 가리킬 곳을 찾을 때까지 기다린다 */
async function go(): Promise<void> {
  await act(async () => (pressButton() ?? inBubble('다음') ?? inBubble('확인'))!.click())
  await settle()
}

async function goTo(at: number): Promise<void> {
  while (index()! < at) await go()
}

async function goUntil(done: (move: TutorialMove) => boolean): Promise<void> {
  while (!done(moves()[index()!]!)) await go()
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Element.prototype.scrollIntoView = () => undefined
})

beforeEach(() => {
  jest.useFakeTimers()
  installFakePreferences()
  installNoopNativePorts()
  __resetTutorialForTest()
  jest.mocked(recordUsageAction).mockClear()
  reduceMotion(true)
  targetAt = () => ({})
  document.documentElement.dataset.frame = 'wide'
  jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(130)
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const run = useTutorialStore.getState().run
    if (run === null || this === layer() || !demo().contains(this)) return { left: 0, top: 0, ...SCREEN } as DOMRect
    // 가리킬 곳을 담은 창과 스크롤 영역도 함께 옮긴다.
    const isTarget = demoAnchorElements(demo(), run.moves[run.index]!.anchor).some((target) => this.contains(target))
    return { ...TARGET, ...(isTarget ? targetAt(run.index) : {}) } as DOMRect
  })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  delete document.documentElement.dataset.frame
  jest.restoreAllMocks()
  jest.useRealTimers()
})

describe('첫 화면', () => {
  it('내 페이지를 데모로 덮지 않고 묻고, `보기` 를 눌러야 1단계가 시작된다', async () => {
    await render()
    await act(async () => enterTutorial('boss-manage', 'wide'))
    expect(asking()!.textContent).toContain('보스 관리')
    expect(layer()).toBeNull()

    await press(buttonIn(asking()!, '보기'))
    expect(asking()).toBeNull()
    expect(layer()).not.toBeNull()
  })

  it('`건너뛰기` 와 Esc 는 닫고 다시 띄우지 않는다', async () => {
    await render()
    await act(async () => enterTutorial('boss-manage', 'wide'))
    await press(buttonIn(asking()!, '건너뛰기'))
    expect(asking()).toBeNull()
    await act(async () => enterTutorial('boss-manage', 'wide'))
    expect(asking()).toBeNull()

    await act(async () => enterTutorial('party-schedule', 'wide'))
    await pressEscape()
    expect(asking()).toBeNull()
    expect(actions()).toEqual(['guide-shown:boss-manage', 'guide-decline:boss-manage', 'guide-shown:party-schedule', 'guide-decline:party-schedule'])
  })
})

describe('단계', () => {
  it('시작 화면은 `다음` 으로 넘어가고, 밝힌 곳을 누르면 데모가 다음 장면이 된다', async () => {
    await open('boss-manage')
    expect(pressButton()).toBeNull()
    await press(inBubble('다음'))
    await settle()
    expect(index()).toBe(1)
    expect(inBubble('다음')).toBeUndefined()
    expect(demo().textContent).not.toContain('적용')

    await press(pressButton())
    expect(index()).toBe(2)
    expect(demo().textContent).toContain('적용')
  })

  it('말풍선의 `건너뛰기` 는 다음 단계의 시작 화면으로 가고, 마지막 단계에는 없다', async () => {
    await open('boss-manage')
    const starts = moves().flatMap(({ isStart }, at) => (isStart ? [at] : []))
    for (const start of starts.slice(1)) {
      await press(inBubble('건너뛰기'))
      await settle()
      expect(index()).toBe(start)
    }
    expect(inBubble('건너뛰기')).toBeUndefined()
  })

  it('`튜토리얼 종료하기` 는 바로 닫는다', async () => {
    await open('boss-manage')
    await press(buttonIn(layer()!, '튜토리얼 종료하기'))
    expect(layer()).toBeNull()
    expect(actions()).toContain('guide-exit:boss-manage:1-1')
  })

  it('다음에 밝힐 곳을 재는 동안에는 눌리지 않는다', async () => {
    await open('boss-manage')
    await goTo(1)
    await press(pressButton())
    expect(pressButton()).toBeNull()
    await settle()
    expect(pressButton()).not.toBeNull()
  })

  it('`다음` 과 `건너뛰기` 를 빠르게 두 번 눌러도 한 번만 넘어간다', async () => {
    await open('boss-manage')
    const pressTwice = async (text: string) => {
      await press(inBubble(text))
      await press(inBubble(text))
      await settle()
    }
    await pressTwice('건너뛰기')
    expect(moves()[index()!]!.step).toBe(2)

    // 단계의 끝과 다음 단계의 시작은 둘 다 `다음` 으로 넘긴다.
    const last = moves().findIndex(({ step, advance }, at) => step >= 2 && advance === 'look' && moves()[at + 1]?.advance === 'look')
    await goTo(last)
    await pressTwice('다음')
    expect(index()).toBe(last + 1)
  })

  it('마지막 동작은 `확인` 으로 닫힌다', async () => {
    await open('boss-manage')
    await goUntil((move) => move === moves().at(-1))
    expect(inBubble('다음')).toBeUndefined()
    await go()
    expect(layer()).toBeNull()
  })

  it('막대는 동작이 아니라 단계의 수만큼 선다', async () => {
    const all = tutorialMovesOf('party-schedule', 'wide')
    await open('party-schedule')
    expect(bubble().querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(new Set(all.map(({ step }) => step)).size)
  })

  it('보이지 않는 뒤 페이지의 버튼으로 초점이 가지 않는다', async () => {
    await open('boss-manage', <button type="button">뒤의 버튼</button>)
    await act(async () => buttonIn(host, '뒤의 버튼')!.focus())
    expect(layer()!.contains(document.activeElement)).toBe(true)
  })

  it('Esc 는 튜토리얼만 종료하고 뒤에 열린 창은 둔다', async () => {
    const closeBehind = jest.fn()
    await open(
      'party-schedule',
      <ModalFrame width={400} label="수입 추가" onClose={closeBehind} holdsTutorial={false}>
        폼
      </ModalFrame>,
    )
    await pressEscape()
    expect(layer()).toBeNull()
    expect(closeBehind).not.toHaveBeenCalled()
    expect(actions()).toContain('guide-exit:party-schedule:1-1')
  })

  it('캐릭터와 말풍선은 움직이지 않고 다음 위치에 바로 선다', async () => {
    reduceMotion(false)
    await open('boss-manage')
    await goTo(1)
    expect(motionsAround('img[alt="대표"]')).toEqual([])
    expect(motionsAround('[data-tutorial-bubble]')).toEqual([])
    expect(document.querySelector('[class*="animate-tutorial-press"]')).not.toBeNull()
  })

  it('같은 단계가 이어지는 동안 말풍선은 다음에 밝힐 곳을 가릴 때만 옮긴다', async () => {
    const placeOf = async (nextTop: number) => {
      targetAt = (at) => (at < 2 ? {} : { top: nextTop })
      await open('boss-manage')
      await goTo(1)
      expect(moves()[2]!.step).toBe(moves()[1]!.step)
      const before = bubble().style.top
      await go()
      const after = bubble().style.top
      await act(async () => __resetTutorialForTest())
      return [before, after]
    }
    const [before, kept] = await placeOf(TARGET.top + 60)
    expect(kept).toBe(before)
    const [, moved] = await placeOf(TARGET.top - 120)
    expect(moved).not.toBe(before)
  })

  it('튜토리얼이 가리키지 않는 창이 서면 감추고, 닫히면 보던 동작에서 이어 간다', async () => {
    await open('boss-manage')
    await go()
    await render(
      <ModalFrame width={400} label="대기실">
        기다려 주세요
      </ModalFrame>,
    )
    expect(layer()).toBeNull()
    await render()
    await settle()
    expect(layer()).not.toBeNull()
    expect(index()).toBe(1)
  })
})
