/**
 * @jest-environment jsdom
 */
/**
 * 좁은 폭의 로그인 페이지와 방문 기록. 연 페이지가 뒤로 가기에 닫히는지, 닫으면 더한 기록을 걷는지, 주소가 바뀌어 기록 칸을 잃으면 다시
 * 더하는지, 걷는 동안의 주소 바꾸기를 미루는지, 겹쳐 연 페이지와 다른 페이지 위에 연 페이지가 하나씩 닫히는지, 닫은 뒤 열기 전에
 * 보던 위치로 굴리는지 본다.
 */
import { act } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

import { afterPageEntryReleased, releasePageEntry, scrollBackTo, useBackClosesPage, useBackClosesPages } from '../back-closes-page'

let mockPathname = '/'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

function Probe({ enabled, onBack }: { readonly enabled: boolean; readonly onBack: () => void }) {
  useBackClosesPage(enabled, onBack)
  return null
}

function StackProbe({ count, onBack }: { readonly count: number; readonly onBack: (left: number) => void }) {
  useBackClosesPages(count, onBack)
  return null
}

/** 뒤로 가기 한 번이 끝나 `popstate` 가 날 때까지 기다리는 약속 */
function nextPop(): Promise<void> {
  return new Promise((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
}

/**
 * Next 의 라우터처럼 훅보다 먼저 `popstate` 를 듣고 그 자리에서 다시 그리게 하는 함수. 주소를 읽는 부품은 뒤로 가기마다 이렇게 다시 그려진다
 *
 * @param draw 새 `onBack` 을 넘겨 다시 그리는 함수
 * @returns 듣기를 푸는 함수
 */
function redrawOnPop(draw: () => void): () => void {
  const onPop = () => flushSync(draw)
  window.addEventListener('popstate', onPop)
  return () => window.removeEventListener('popstate', onPop)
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

  // 이벤트 도중에 듣기를 풀고 새로 걸면 새 듣기는 그 이벤트를 받지 못해, 방문 기록만 줄고 페이지가 남는다.
  it('뒤로 가기가 오는 동안 다시 그려져도 닫힌다', async () => {
    const onBack = jest.fn()
    const draw = () => root.render(<Probe enabled onBack={() => onBack()} />)
    const stop = redrawOnPop(draw)
    act(draw)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    stop()

    expect(onBack).toHaveBeenCalledTimes(1)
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

describe('useBackClosesPages', () => {
  const show = (count: number, onBack: (left: number) => void) => act(() => root.render(<StackProbe count={count} onBack={onBack} />))

  // 뒤로 가기 뒤에 기록을 다시 더하면, 누르지 않고 더한 칸을 Chrome 이 건너뛰어 다음 뒤로 가기가 사이트의 앞 페이지로 나간다.
  it('연 페이지마다 방문 기록을 하나씩 더하고, 뒤로 가기가 남은 수를 넘긴다', async () => {
    const onBack = jest.fn()
    const visits = window.history.length
    show(1, onBack)
    show(2, onBack)
    expect(window.history.length).toBe(visits + 2)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    expect(onBack.mock.calls).toEqual([[1]])

    show(1, onBack)
    expect(window.history.length).toBe(visits + 2)
    expect(window.history.state).toMatchObject({ at: 'home' })
  })

  it('뒤로 가기가 오는 동안 다시 그려져도 닫힌다', async () => {
    const onBack = jest.fn()
    const draw = () => root.render(<StackProbe count={1} onBack={(left) => onBack(left)} />)
    const stop = redrawOnPop(draw)
    act(draw)

    const popped = nextPop()
    await act(async () => {
      window.history.back()
      await popped
    })
    stop()

    expect(onBack).toHaveBeenCalledWith(0)
  })

  it('한꺼번에 둘이 열리면 둘을 더하고, 걷는 동안 하나 더 닫혀도 연 자리까지 걷는다', async () => {
    const onBack = jest.fn()
    show(2, onBack)

    await act(async () => {
      root.render(<StackProbe count={1} onBack={onBack} />)
    })
    show(0, onBack)
    await act(async () => new Promise<void>((resolve) => setTimeout(resolve, 50)))

    expect(window.history.state).toEqual({ at: 'home' })
    expect(onBack).not.toHaveBeenCalled()
  })

  // 인벤토리는 다른 페이지 위에도 열린다. 겹친 수를 함께 세지 않으면 뒤로 가기 한 번이 둘을 모두 닫는다.
  describe('다른 페이지 위에 연 페이지', () => {
    const goBack = async () => {
      const popped = nextPop()
      await act(async () => {
        window.history.back()
        await popped
      })
    }
    const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 50)))
    /** `below` 는 먼저 연 페이지, `above` 는 그 위에 나중에 연 페이지 */
    const showBoth = (below: number, above: number, onBelow: (left: number) => void, onAbove: (left: number) => void) =>
      act(() =>
        root.render(
          <>
            <StackProbe count={below} onBack={onBelow} />
            <StackProbe count={above} onBack={onAbove} />
          </>,
        ),
      )

    it('자기 칸을 따로 더하고, 뒤로 가기가 위의 것부터 하나씩 닫는다', async () => {
      const onBelow = jest.fn()
      const onAbove = jest.fn()
      showBoth(1, 0, onBelow, onAbove)
      showBoth(1, 2, onBelow, onAbove)
      expect(window.history.state).toMatchObject({ mapleClosablePage: 3 })

      await goBack()
      expect(onAbove.mock.calls).toEqual([[1]])
      showBoth(1, 1, onBelow, onAbove)
      await goBack()
      expect(onAbove.mock.calls).toEqual([[1], [0]])
      expect(onBelow).not.toHaveBeenCalled()

      showBoth(1, 0, onBelow, onAbove)
      await goBack()
      expect(onBelow.mock.calls).toEqual([[0]])
      expect(window.history.state).toEqual({ at: 'home' })
    })

    it('로그인 · 보스 관리처럼 한 장만 여는 페이지 위에서도 위의 것만 닫힌다', async () => {
      const onBelow = jest.fn()
      const onAbove = jest.fn()
      const both = (count: number) =>
        act(() =>
          root.render(
            <>
              <Probe enabled onBack={onBelow} />
              <StackProbe count={count} onBack={onAbove} />
            </>,
          ),
        )
      both(0)
      both(1)
      await goBack()
      expect(onAbove.mock.calls).toEqual([[0]])
      expect(onBelow).not.toHaveBeenCalled()
    })

    // 저장하는 동안 가방을 누르면, 저장이 끝난 아래 페이지가 먼저 닫힌다.
    it('아래 페이지가 먼저 닫히면 그 칸만 걷고, 위의 것은 다음 뒤로 가기에 닫힌다', async () => {
      const onAbove = jest.fn()
      showBoth(1, 0, jest.fn(), onAbove)
      showBoth(1, 1, jest.fn(), onAbove)
      showBoth(0, 1, jest.fn(), onAbove)
      await settle()
      expect(window.history.state).toMatchObject({ mapleClosablePage: 1 })
      expect(onAbove).not.toHaveBeenCalled()

      await goBack()
      expect(onAbove.mock.calls).toEqual([[0]])
    })
  })

  // 페이지를 연 채 링크로 떠났다가 뒤로 오면 표시가 남은 칸에 선다. 연 것이 없는데 걷으면 온 자리에서 저절로 뒤로 간다.
  it('연 것이 없으면 남아 있는 칸을 건드리지 않는다', async () => {
    window.history.pushState({ at: 'home', mapleClosablePage: 1 }, '')
    const back = jest.spyOn(window.history, 'go')
    show(0, jest.fn())
    expect(back).not.toHaveBeenCalled()
    back.mockRestore()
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

describe('scrollBackTo', () => {
  const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 80)))
  /** 뒤로 가기와 굴린 위치를 일어난 차례대로 적는다 */
  function watch(): string[] {
    const seen: string[] = []
    window.scrollTo = jest.fn((_x, y) => seen.push(`굴림 ${y}`)) as unknown as typeof window.scrollTo
    window.addEventListener('popstate', () => seen.push('뒤로 가기'), { once: true })
    return seen
  }

  // 브라우저는 뒤로 가기가 끝날 때 그 칸의 스크롤 위치로 되돌린다. 먼저 굴리기만 하면 그 위치가 지워진다.
  it('단추로 닫아 기록을 걷는 중이면 걷은 뒤에 다시 굴린다', async () => {
    act(() => root.render(<Probe enabled onBack={jest.fn()} />))
    const seen = watch()

    releasePageEntry()
    scrollBackTo(640)
    await settle()

    expect(seen.at(-1)).toBe('굴림 640')
    expect(seen.indexOf('뒤로 가기')).toBeLessThan(seen.lastIndexOf('굴림 640'))
  })

  it('걷는 중이 아니면 다음 그리기 전에 한 번 굴린다', async () => {
    const seen = watch()

    scrollBackTo(640)
    expect(seen).toEqual([])
    await settle()

    expect(seen).toEqual(['굴림 640'])
  })
})
