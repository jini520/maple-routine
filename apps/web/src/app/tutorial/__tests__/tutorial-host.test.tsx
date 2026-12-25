/**
 * @jest-environment jsdom
 */
/**
 * 튜토리얼 층이 페이지의 누름을 언제 막고 언제 비우는지, 버튼을 직접 누르면 넘어가는지, 다른 창이 섰을 때 비키는지, 캐릭터와 말풍선이 가만히
 * 서는지를 본다. 치수는 브라우저에서 잰다.
 */
import { neededTutorialTopics } from '@maple-routine/core/features/tutorial/eligibility'
import { __resetTutorialForTest, enterTutorial, useTutorialStore } from '@maple-routine/core/features/tutorial/store'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { act, useRef, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AnchoredPopover } from '../../../components/molecules/AnchoredPopover'
import { ModalFrame } from '../../../components/organisms/ModalFrame'
import { tutorialAnchor } from '../../../lib/tutorial-anchor'
import { TutorialHost } from '../tutorial-host'

jest.mock('@maple-routine/core/features/tutorial/eligibility', () => ({ neededTutorialTopics: jest.fn() }))
jest.mock('@maple-routine/core/features/usage-log/record', () => ({ recordUsageAction: jest.fn() }))
jest.mock('@maple-routine/core/features/tutorial/use-tutorial-figure', () => ({
  useTutorialFigure: () => ({ name: '아델', imageUrl: 'https://open.api.nexon.com/adele' }),
}))

const BUTTON = { left: 300, top: 400, width: 60, height: 40 }
const CENTER = { x: 330, y: 420 }

/** ＋ 를 누르면 메뉴가 뜨는 페이지 */
function Page({ initialOpen = false }: { readonly initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen)
  const add = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={add} type="button" aria-label="추가" aria-expanded={open} onClick={() => setOpen(!open)} {...tutorialAnchor('party-add')} />
      {open ? (
        <AnchoredPopover anchor={add} anchorRect={{ left: 0, right: 10, top: 0, bottom: 10 }} label="메뉴" onClose={() => setOpen(false)}>
          <button type="button" aria-label="매주 반복" {...tutorialAnchor('party-repeat')} />
        </AnchoredPopover>
      ) : null}
    </>
  )
}

let host: HTMLDivElement
let root: Root

const element = (selector: string) => document.querySelector<HTMLElement>(selector)
const button = (label: string) => element(`button[aria-label="${label}"]`)
const layer = () => element('[data-tutorial-layer]')
const step = () => useTutorialStore.getState().run?.index

/** 페이지의 그 점을 막이 덮고 있나 */
function isBlocked({ x, y }: { readonly x: number; readonly y: number }): boolean {
  return [...document.querySelectorAll<HTMLElement>('[data-tutorial-blocker]')].some(({ style }) => {
    const px = (value: string, fallback: number) => (value === '' ? fallback : Number.parseFloat(value))
    const left = px(style.left, 0)
    const top = px(style.top, 0)
    const right = style.right === '' ? left + px(style.width, 0) : window.innerWidth - px(style.right, 0)
    const bottom = style.bottom === '' ? top + px(style.height, 0) : window.innerHeight - px(style.bottom, 0)
    return x >= left && x < right && y >= top && y < bottom
  })
}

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

function render(page: ReactNode, dialog: ReactNode = null): Promise<void> {
  return act(async () =>
    root.render(
      <>
        {page}
        {dialog}
        <TutorialHost />
      </>,
    ),
  )
}

async function open(page = <Page />): Promise<void> {
  await render(page)
  await act(async () => enterTutorial('party-schedule'))
  await settle()
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  reduceMotion(true)
})

beforeEach(() => {
  jest.useFakeTimers()
  installFakePreferences()
  installNoopNativePorts()
  __resetTutorialForTest()
  jest.mocked(neededTutorialTopics).mockResolvedValue(['weekly-time'])
  jest.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([BUTTON] as never)
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return (this.hasAttribute('data-tutorial') ? BUTTON : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }) as DOMRect
  })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  jest.restoreAllMocks()
  jest.useRealTimers()
})

describe('TutorialHost', () => {
  it('직접 누르는 단계는 밝힌 버튼만 비우고, 그 버튼을 누르면 원래 하던 일을 하며 넘어간다', async () => {
    await open()
    expect(isBlocked(CENTER)).toBe(false)
    expect(isBlocked({ x: 100, y: 420 })).toBe(true)
    expect(isBlocked({ x: 330, y: 700 })).toBe(true)

    await act(async () => button('추가')!.click())
    expect(button('매주 반복')).not.toBeNull()
    expect(step()).toBe(1)
  })

  // 닫히면 다음에 가리킬 메뉴 항목이 사라진다.
  it('이미 열려 있던 메뉴는 버튼을 눌러도 닫지 않고 넘어간다', async () => {
    await open(<Page initialOpen />)
    await act(async () => button('추가')!.click())
    expect(button('매주 반복')).not.toBeNull()
    expect(step()).toBe(1)
  })

  it('막을 눌러도 바깥을 누르면 닫히는 메뉴가 닫히지 않는다', async () => {
    await open()
    await act(async () => button('추가')!.click())
    await settle()
    await act(async () => void element('[data-tutorial-blocker]')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })))
    expect(button('매주 반복')).not.toBeNull()
  })

  it('Esc 는 튜토리얼만 건너뛰고 뒤의 메뉴는 두며, 설명 단계는 밝힌 곳도 막는다', async () => {
    await open()
    await act(async () => button('추가')!.click())
    await settle()
    await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(layer()).toBeNull()
    expect(button('매주 반복')).not.toBeNull()

    act(() => __resetTutorialForTest())
    jest.mocked(neededTutorialTopics).mockResolvedValue(['party-size'])
    await render(<div {...tutorialAnchor('boss-manage-party')} />)
    await act(async () => enterTutorial('boss-manage'))
    await settle()
    expect(isBlocked(CENTER)).toBe(true)
  })

  it('캐릭터와 말풍선은 움직이지 않고 다음 위치에 바로 선다', async () => {
    reduceMotion(false)
    await open()
    expect(motionsAround('img[alt="아델"]')).toEqual([])
    expect(motionsAround('[role="dialog"]')).toEqual([])
    expect(document.querySelector('[class*="animate-tutorial-press"]')).not.toBeNull()
    reduceMotion(true)
  })

  it('튜토리얼이 가리키지 않는 창이 서면 감추고, 닫히면 보던 단계에서 이어 간다', async () => {
    await open()
    await act(async () => button('추가')!.click())
    await render(
      <Page />,
      <ModalFrame width={400} label="대기실">
        기다려 주세요
      </ModalFrame>,
    )
    expect(layer()).toBeNull()
    await render(<Page />)
    await settle()
    expect(layer()).not.toBeNull()
    expect(step()).toBe(1)
  })
})
