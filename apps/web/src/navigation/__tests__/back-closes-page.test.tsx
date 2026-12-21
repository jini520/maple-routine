/**
 * @jest-environment jsdom
 */
/**
 * 좁은 폭의 로그인 페이지와 방문 기록. 연 페이지가 뒤로 가기에 닫히는지, 닫으면 더한 기록을 걷는지, 주소가 바뀌어 기록 칸을 잃으면 다시
 * 더하는지, 걷는 동안의 주소 바꾸기를 미루는지 본다.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { afterPageEntryReleased, releasePageEntry, useBackClosesPage } from '../back-closes-page'

let mockPathname = '/'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

function Probe({ enabled, onBack }: { readonly enabled: boolean; readonly onBack: () => void }) {
  useBackClosesPage(enabled, onBack)
  return null
}

/** 뒤로 가기 한 번이 끝나 `popstate` 가 날 때까지 기다리는 약속 */
function nextPop(): Promise<void> {
  return new Promise((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
}

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  mockPathname = '/'
  window.history.replaceState({ at: 'home' }, '', '/')
  host = document.createElement('div')
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
})

describe('useBackClosesPage', () => {
  // 페이지 모양이면 사람들은 뒤로 가기로 닫으려 한다. 기록을 더하지 않으면 뒤로 가기가 사이트 밖으로 나간다.
  it('좁은 폭에서 연 페이지는 방문 기록을 하나 더하고, 뒤로 가기에 닫힌다', async () => {
    const onBack = jest.fn()
    const visits = window.history.length
    act(() => root.render(<Probe enabled onBack={onBack} />))

    expect(window.history.length).toBe(visits + 1)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })

    expect(onBack).toHaveBeenCalledTimes(1)
    expect(window.history.state).toMatchObject({ at: 'home' })
  })

  it('중간 · 넓은 폭의 창은 기록을 더하지 않는다', () => {
    const visits = window.history.length
    act(() => root.render(<Probe enabled={false} onBack={jest.fn()} />))

    expect(window.history.length).toBe(visits)
  })

  // 남기면 닫은 뒤의 뒤로 가기 한 번이 아무 일도 하지 않는다.
  it('X 로 닫으면 더한 기록을 걷어 연 자리로 돌아간다', async () => {
    const onBack = jest.fn()
    act(() => root.render(<Probe enabled onBack={onBack} />))

    const popped = nextPop()
    await act(async () => {
      root.render(null)
      releasePageEntry()
      await popped
    })

    expect(window.history.state).toMatchObject({ at: 'home' })
    expect(onBack).not.toHaveBeenCalled()
  })

  // 비로그인이 로그인해야 쓰는 주소를 열면 `/` 로 바꾸며 로그인 페이지를 연다. 주소를 바꾸면 더한 칸의 표시가 지워진다.
  it('주소가 바뀌어 더한 칸을 잃으면 다시 더한다', () => {
    mockPathname = '/today'
    act(() => root.render(<Probe enabled onBack={jest.fn()} />))
    const visits = window.history.length

    window.history.replaceState(null, '', '/')
    mockPathname = '/'
    act(() => root.render(<Probe enabled onBack={jest.fn()} />))

    expect(window.history.length).toBe(visits + 1)
  })
})

describe('afterPageEntryReleased', () => {
  // 기록을 걷는 뒤로 가기는 늦게 끝난다. 그 사이에 주소를 바꾸면 뒤로 가기가 바꾼 주소를 되돌린다.
  it('기록을 걷는 동안의 일은 걷은 뒤에 하고, 걷는 중이 아니면 곧바로 한다', async () => {
    act(() => root.render(<Probe enabled onBack={jest.fn()} />))
    const later = jest.fn()

    const popped = nextPop()
    releasePageEntry()
    afterPageEntryReleased(later)
    expect(later).not.toHaveBeenCalled()
    await act(async () => {
      await popped
    })
    expect(later).toHaveBeenCalledTimes(1)

    const now = jest.fn()
    afterPageEntryReleased(now)
    expect(now).toHaveBeenCalledTimes(1)
  })
})
