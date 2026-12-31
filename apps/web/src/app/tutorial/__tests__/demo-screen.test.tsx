/** @jest-environment jsdom */
import { useMvpGradeStore } from '@maple-routine/core/features/mvp-grade/store'
import { queryClient } from '@maple-routine/core/features/query/client'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { demoNowOf } from '@maple-routine/core/features/tutorial/demo/characters'
import {
  TUTORIAL_LIST,
  tutorialMovesOf,
  type TutorialLayout,
  type TutorialMove,
  type TutorialPage,
} from '@maple-routine/core/features/tutorial/steps'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { demoAnchorElements } from '../demo/demo-anchors'
import { DemoScreen } from '../demo/demo-screen'

const PAGES = TUTORIAL_LIST.map(({ page }) => page)
const FRAMES = [
  ['wide', 'wide'],
  ['mid', 'wide'],
  ['phone', 'narrow'],
] as const satisfies readonly (readonly [string, TutorialLayout])[]

const NOW = demoNowOf(new Date())
const SIZE = { width: 1280, height: 800 }

let root: Root
let host: HTMLElement

function box(): HTMLElement {
  return host.querySelector<HTMLElement>('[data-tutorial-demo]')!
}

async function show(move: TutorialMove, size = SIZE): Promise<void> {
  await act(async () =>
    root.render(
      <QueryClientProvider client={queryClient}>
        <DemoScreen scene={move.scene} now={NOW} size={size} moves={false} />
      </QueryClientProvider>,
    ),
  )
}

function movesOf(page: TutorialPage, layout: TutorialLayout): TutorialMove[] {
  return tutorialMovesOf(page, layout)
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

beforeEach(() => {
  installFakePreferences()
  installNoopNativePorts()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  delete document.documentElement.dataset.frame
  useTrackingModeStore.setState({ mode: 'auto' })
  useMvpGradeStore.setState({ context: null })
})

describe.each(FRAMES)('데모 화면 · %s', (frame, layout) => {
  beforeEach(() => {
    document.documentElement.dataset.frame = frame
  })

  // 버튼 이름만 바꾸면 튜토리얼이 화면에 없는 버튼을 누르라고 말한다.
  it.each(PAGES)('%s 의 모든 동작에서 가리킬 곳이 하나씩 있고, 문구가 따옴표로 부르는 이름이 그 튜토리얼의 화면에 있다', async (page) => {
    const found: string[] = []
    let shown = ''
    const moves = movesOf(page, layout)
    for (const [index, move] of moves.entries()) {
      await show(move)
      found.push(`${index} ${move.anchor} ${demoAnchorElements(box(), move.anchor).length}`)
      shown += [box().textContent, ...[...box().querySelectorAll('[aria-label]')].map((each) => each.getAttribute('aria-label'))].join(' ')
    }
    expect(found).toEqual(moves.map((move, index) => `${index} ${move.anchor} 1`))
    // `⋯` 와 `≡` 는 그림으로 그린 버튼이다.
    const names = moves.flatMap(({ title, text }) => [...`${title} ${text}`.matchAll(/‘([^’⋯≡]+)’/g)].map(([, name]) => name!))
    expect(names.filter((name) => !shown.includes(name))).toEqual([])
  })

  it.each(['auto', 'manual'] as const)('스케줄 관리 방법이 %s 이어도 보스 관리에서 가리킬 곳이 하나씩 있다', async (mode) => {
    useTrackingModeStore.setState({ mode })
    const moves = movesOf('boss-manage', layout)
    const counts: number[] = []
    for (const move of moves) {
      await show(move)
      counts.push(demoAnchorElements(box(), move.anchor).length)
    }
    expect(counts).toEqual(moves.map(() => 1))
  })
})

// 메뉴는 화면 기준으로 떠 있다. 연 순간의 위치에 남으면 폰을 돌리거나 창을 줄였을 때 누를 버튼이 화면 밖에 놓인다.
it.each(FRAMES)('메뉴를 연 장면에서 화면 크기가 바뀌면 메뉴가 버튼을 따라간다 · %s', async (frame, layout) => {
  document.documentElement.dataset.frame = frame
  let anchorLeft = 0
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    // 기준 상자를 재려고 잠깐 붙이는 `fixed` 상자는 화면과 같다.
    const left = this === box() || this.style.position === 'fixed' ? 0 : anchorLeft
    return { left, top: 100, right: left + 40, bottom: 140, width: 1280, height: 800 } as DOMRect
  })
  const menuLeft = () => box().querySelector<HTMLElement>('[role="dialog"][class*="z-[55]"]')?.style.left
  const opened: string[] = []
  const followed: string[] = []
  for (const page of PAGES) {
    for (const move of movesOf(page, layout)) {
      anchorLeft = 600
      await show(move)
      const before = menuLeft()
      if (before === undefined) continue
      opened.push(move.anchor)
      anchorLeft = 200
      await show(move, { width: 390, height: 844 })
      if (menuLeft() !== before) followed.push(move.anchor)
      await act(async () => root.render(null))
    }
  }
  jest.restoreAllMocks()
  expect(opened).toEqual(expect.arrayContaining(['party-boss-capsule', 'inventory-sell']))
  expect(followed).toEqual(opened)
})

it('데모 화면은 눌리지 않고 창이 초점을 가져가지 않는다', async () => {
  const before = document.activeElement
  for (const move of movesOf('boss-manage', 'wide')) await show(move)

  expect(box().hasAttribute('inert')).toBe(true)
  expect(document.activeElement).toBe(before)
  expect(document.documentElement.hasAttribute('data-modal-open')).toBe(false)
})

// 섞이면 창의 금액과 저장한 뒤 목록의 금액이 달라진다.
it('판매 창의 수수료에 내 MVP 등급이 섞이지 않는다', async () => {
  useMvpGradeStore.setState({
    context: { histories: new Map([['me', [{ startDate: '2020-01-01', grade: 'black' }]]]), sightings: [], fallbackOcid: null },
  })
  document.documentElement.dataset.frame = 'wide'
  await show(movesOf('hunt-income', 'wide').find(({ anchor }) => anchor === 'loot-price')!)
  expect(box().textContent).toContain('5%')
  expect(box().textContent).not.toContain('MVP블랙')
})

it('다른 난이도를 고르면 인원이 따로 선다', async () => {
  document.documentElement.dataset.frame = 'wide'
  const [own, other] = [
    movesOf('boss-manage', 'wide').at(-1)!,
    movesOf('boss-manage', 'wide').find(({ advance, scene }) => advance === 'look' && scene.screen === 'boss-manage' && scene.difficulty === 'other')!,
  ]
  await show(own)
  const partyText = () => demoAnchorElements(box(), 'boss-manage-party')[0]!.textContent
  expect(partyText()).toBe('파티 2인')
  await show(other)
  expect(partyText()).toBe('솔로')
})

// 말풍선이 `보스 오른쪽 위의 ✕` 라고 말한다. 하나만 밝히면 어느 보스의 `✕` 인지, 또는 `✕` 가 어디 있는지 보이지 않는다.
it.each(FRAMES)('추가한 보스는 고리와 `✕` 를 함께 밝힌다 · %s', async (frame, layout) => {
  document.documentElement.dataset.frame = frame
  await show(movesOf('party-schedule', layout).find(({ anchor }) => anchor === 'party-boss-row')!)

  const [row] = demoAnchorElements(box(), 'party-boss-row')
  expect(row!.querySelectorAll('[role="img"]')).toHaveLength(1)
  expect(row!.querySelectorAll('button[aria-label$=" 빼기"]')).toHaveLength(1)
})
