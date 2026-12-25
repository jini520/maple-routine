/**
 * @jest-environment jsdom
 */
/**
 * 튜토리얼 층이 밝힌 곳을 누르면 데모를 다음 장면으로 넘기는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 가만히 서는지를 본다. 가리킬 곳이
 * 데모마다 있는지는 `demo-screen.test.tsx` 가 본다. 치수는 브라우저에서 잰다.
 */
import { neededTutorialTopics } from '@maple-routine/core/features/tutorial/eligibility'
import { tutorialMovesOf, tutorialTopicsOf, type TutorialMove, type TutorialTopic } from '@maple-routine/core/features/tutorial/steps'
import { __resetTutorialForTest, enterTutorial, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { ModalFrame } from '../../../components/organisms/ModalFrame'
import { demoAnchorElements } from '../demo/demo-anchors'
import { TutorialHost } from '../tutorial-host'

jest.mock('@maple-routine/core/features/tutorial/eligibility', () => ({ neededTutorialTopics: jest.fn() }))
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
const inBubble = (text: string) => [...bubble().querySelectorAll('button')].find(({ textContent }) => textContent === text)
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

async function open(page: 'boss-manage' | 'party-schedule', topics: readonly TutorialTopic[]): Promise<void> {
  jest.mocked(neededTutorialTopics).mockResolvedValue([...topics])
  await render()
  await act(async () => enterTutorial(page, 'wide'))
  await settle()
}

/** 지금 동작을 하고 다음에 가리킬 곳을 찾을 때까지 기다린다 */
async function go(): Promise<void> {
  await act(async () => (pressButton() ?? inBubble('다음') ?? inBubble('확인'))!.click())
  await settle()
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
  reduceMotion(true)
  targetAt = () => ({})
  document.documentElement.dataset.frame = 'wide'
  jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(130)
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const run = useTutorialStore.getState().run
    if (run === null || this === layer() || !demo().contains(this)) return { left: 0, top: 0, ...SCREEN } as DOMRect
    const isTarget = demoAnchorElements(demo(), run.moves[run.index]!.anchor).includes(this)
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

describe('TutorialHost', () => {
  it('밝힌 곳을 누르면 데모가 다음 장면이 되고, 설명하는 동작은 `다음` 으로만 넘어간다', async () => {
    await open('boss-manage', tutorialTopicsOf('boss-manage'))
    expect(demo().textContent).not.toContain('적용')
    expect(inBubble('다음')).toBeUndefined()

    await go()
    expect(index()).toBe(1)
    expect(demo().textContent).toContain('적용')

    await goUntil(({ advance }) => advance === 'look')
    expect(pressButton()).toBeNull()
    expect(document.querySelector('[class*="animate-tutorial-press"]')).toBeNull()
  })

  it('다음에 밝힐 곳을 재는 동안에는 눌리지 않는다', async () => {
    await open('boss-manage', tutorialTopicsOf('boss-manage'))
    await act(async () => pressButton()!.click())
    expect(pressButton()).toBeNull()
    await settle()
    expect(pressButton()).not.toBeNull()
  })

  it('마지막 동작은 `확인` 으로 닫힌다', async () => {
    await open('boss-manage', tutorialTopicsOf('boss-manage'))
    await goUntil((move) => move === moves().at(-1))
    expect(inBubble('다음')).toBeUndefined()
    await go()
    expect(layer()).toBeNull()
  })

  it('막대는 동작이 아니라 단계의 수만큼 서고, 단계가 하나면 서지 않는다', async () => {
    const all = tutorialMovesOf('party-schedule', tutorialTopicsOf('party-schedule'), 'wide')
    const bars = () => bubble().querySelectorAll('[aria-hidden="true"] > span').length
    await open('party-schedule', tutorialTopicsOf('party-schedule'))
    expect(moves()).toHaveLength(all.length)
    expect(bars()).toBe(new Set(all.map(({ step }) => step)).size)

    await act(async () => __resetTutorialForTest())
    await open('boss-manage', ['difficulty'])
    expect(new Set(moves().map(({ step }) => step)).size).toBe(1)
    expect(bars()).toBe(0)
  })

  it('Esc 는 튜토리얼만 건너뛰고 뒤에 열린 창은 둔다', async () => {
    const closeBehind = jest.fn()
    jest.mocked(neededTutorialTopics).mockResolvedValue(['weekly-time'])
    await render(
      <ModalFrame width={400} label="수입 추가" onClose={closeBehind} holdsTutorial={false}>
        폼
      </ModalFrame>,
    )
    await act(async () => enterTutorial('party-schedule', 'wide'))
    await settle()
    await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(layer()).toBeNull()
    expect(closeBehind).not.toHaveBeenCalled()
  })

  it('캐릭터와 말풍선은 움직이지 않고 다음 위치에 바로 선다', async () => {
    reduceMotion(false)
    await open('boss-manage', tutorialTopicsOf('boss-manage'))
    expect(motionsAround('img[alt="대표"]')).toEqual([])
    expect(motionsAround('[data-tutorial-bubble]')).toEqual([])
    expect(document.querySelector('[class*="animate-tutorial-press"]')).not.toBeNull()
  })

  it('같은 설명이 이어지는 동안 말풍선은 다음에 밝힐 곳을 가릴 때만 옮긴다', async () => {
    const placeOf = async (nextTop: number) => {
      targetAt = (at) => (at === 0 ? {} : { top: nextTop })
      await open('boss-manage', tutorialTopicsOf('boss-manage'))
      expect(moves()[1]!.step).toBe(moves()[0]!.step)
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
    await open('boss-manage', tutorialTopicsOf('boss-manage'))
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
