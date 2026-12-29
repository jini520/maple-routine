/**
 * @jest-environment jsdom
 */
/**
 * 웹 대표 캐릭터의 전신 그림. 고른 조합의 그림을 받아 본 뒤 정상 그림으로 움직이고, 넥슨이 빈 그림으로 넘긴 차례는 건너뛴다. 받아 보기 전 · 정상 그림이 없을 때 · 탭이 안 보일 때 · 움직임 줄이기 · 조회 불가면 기본 그림 한 장으로 선다. 빈 그림은 3초 뒤와
 * 탭이 다시 보일 때 다시 받아 본다. 동작 차례는 core `steps.test` 가 본다.
 */
import { SHEET_FRAMES } from '@maple-routine/core/features/figure-motion/steps'
import { lookFrameUrl } from '@maple-routine/core/lib/character-look'
import type { FigureMotion } from '@maple-routine/core/types/figure-motion'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { RepresentativeFigure } from '../RepresentativeFigure'

const mockCheck = jest.fn<Promise<ReadonlySet<string>>, [readonly string[]]>()
jest.mock('../../../native/adapters/web-look-frame-preload', () => ({
  lookFramePreloader: { check: (urls: readonly string[]) => mockCheck(urls) },
}))

const IMAGE = 'https://open.api.nexon.com/static/maplestory/character/look/AAA'
/** 걷기 1 은 네 장이고 0.14초마다 넘어간다 */
const WALK: FigureMotion = { actions: ['A02'], emotions: ['E01'], durationMs: 3000, rest: false }

const allGood = async (urls: readonly string[]) => new Set(urls)
const noneGood = async () => new Set<string>()
/** 넥슨 프레임 주소인가. 기본 그림 주소에 행동 값을 붙인 것이다 */
const FRAME = /[?&]action=A\d\d\.\d/
const frameOf = (src: string | null) => src?.match(/action=(A\d\d\.\d)/)?.[1] ?? null
/** 같은 그림이 이어진 가장 긴 차례 수. 계획이 바뀔 때 같은 그림이 두 번 이어질 수는 있지만, 멈추면 동작 시간 내내 같은 그림이다 */
const longestRun = (frames: readonly (string | null)[]) =>
  frames.reduce<{ run: number; longest: number }>(
    (acc, frame, index) => {
      const run = index > 0 && frame === frames[index - 1] ? acc.run + 1 : 1
      return { run, longest: Math.max(acc.longest, run) }
    },
    { run: 0, longest: 0 },
  ).longest

let visibility: DocumentVisibilityState = 'visible'
let reduceMotion = false

describe('대표 캐릭터 전신 그림', () => {
  let host: HTMLDivElement
  let root: Root

  const render = (props: Partial<Parameters<typeof RepresentativeFigure>[0]> = {}) =>
    act(() => root.render(createElement(RepresentativeFigure, { name: '아델', imageUrl: IMAGE, unavailable: false, motion: WALK, ...props })))
  const images = () => [...host.querySelectorAll('img')]
  const shown = () => images().filter((image) => image.style.opacity !== '0')
  const shownFrame = () => frameOf(shown()[0]?.getAttribute('src') ?? null)
  const flush = () => act(async () => {})
  const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms))
  const setVisibility = (next: DocumentVisibilityState) =>
    act(() => {
      visibility = next
      document.dispatchEvent(new Event('visibilitychange'))
    })

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce') && reduceMotion,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
  })

  beforeEach(() => {
    jest.useFakeTimers()
    visibility = 'visible'
    reduceMotion = false
    mockCheck.mockReset()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    jest.useRealTimers()
  })

  it('받아 보기 전에는 기본 그림 한 장으로 선다', async () => {
    mockCheck.mockReturnValue(new Promise(() => {}))
    await render()

    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
  })

  it('모두 정상이면 받아 둔 그림으로 움직이고, 움직이는 동안 새로 받지 않는다', async () => {
    mockCheck.mockImplementation(allGood)
    await render()
    await flush()
    await advance(0)

    expect(images().length).toBeGreaterThan(1)
    expect(images().every((image) => FRAME.test(image.getAttribute('src') ?? ''))).toBe(true)
    const first = shownFrame()

    await advance(140)
    expect(shownFrame()).not.toBe(first)
    await advance(3000)
    expect(mockCheck).toHaveBeenCalledTimes(1)
  })

  // 빈 그림 차례에 앞 그림을 붙잡아 두면 쉬는 시간을 끄고도 멈춘 것처럼 보인다. 그 차례는 건너뛴다.
  it('넥슨이 빈 그림으로 넘긴 차례는 깔지 않고 건너뛰어, 정상 그림이 쉬지 않고 바뀐다', async () => {
    const bad = (url: string) => /action=A02\.[12]/.test(url)
    mockCheck.mockImplementation(async (urls) => new Set(urls.filter((url) => !bad(url))))
    await render()
    await flush()

    const seen: (string | null)[] = []
    for (let step = 0; step < 8; step += 1) {
      await advance(140)
      seen.push(shownFrame())
    }

    expect(images().some((image) => bad(image.getAttribute('src') ?? ''))).toBe(false)
    expect(new Set(seen)).toEqual(new Set(['A02.0', 'A02.3']))
    expect(longestRun(seen)).toBeLessThanOrEqual(2)
  })

  it('프레임이 모두 빈 그림인 행동은 통째로 건너뛰어 그 동작 시간 동안 멈추지 않는다', async () => {
    // 날기(A05)는 모두 빈 그림이고, 걷기 1(A02)은 0.14초마다 다음 장으로 넘어간다.
    mockCheck.mockImplementation(async (urls) => new Set(urls.filter((url) => !/action=A05\./.test(url))))
    await render({ motion: { actions: ['A02', 'A05'], emotions: ['E01'], durationMs: 3000, rest: false } })
    await flush()

    const seen: (string | null)[] = []
    for (let step = 0; step < 60; step += 1) {
      await advance(140)
      seen.push(shownFrame())
    }

    expect(seen.filter((frame) => !frame?.startsWith('A02.'))).toEqual([])
    expect(longestRun(seen)).toBeLessThanOrEqual(2)
  })

  it('새로 고른 동작의 계획이 모두 빈 그림이면 앞 동작의 그림을 남기지 않고 기본 그림으로 선다', async () => {
    mockCheck.mockImplementation(allGood)
    await render()
    await flush()
    await advance(0)
    expect(shownFrame()).toMatch(/^A02\./)

    // 날기(A05)는 깜빡임 장만 정상이다. 깜빡임 간격을 가장 길게(4.97초) 두면 3초 계획에 깜빡임이 들지 않아 계획이 모두 빈 그림이다.
    jest.spyOn(Math, 'random').mockReturnValue(0.99)
    mockCheck.mockImplementation(async (urls) => new Set(urls.filter((url) => url.includes('emotion=E06'))))
    await render({ motion: { actions: ['A05'], emotions: ['E00'], durationMs: 3000, rest: false } })
    await flush()
    await advance(500)

    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
    jest.spyOn(Math, 'random').mockRestore()
  })

  it('정상 그림이 하나도 없으면 기본 그림 한 장으로 선다', async () => {
    mockCheck.mockImplementation(noneGood)
    await render()
    await flush()
    await advance(500)

    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
  })

  it('받아 본 다음에 창의 칸 그림을 받는다', async () => {
    // 첫 받기를 붙잡아 두어, 창 칸 그림을 그 뒤에 받는지 본다.
    let finish = () => {}
    mockCheck.mockImplementationOnce((urls) => new Promise((resolve) => (finish = () => resolve(new Set(urls)))))
    mockCheck.mockImplementation(allGood)
    await render({ prefetchAfterReady: SHEET_FRAMES })

    expect(mockCheck).toHaveBeenCalledTimes(1)
    await act(async () => finish())

    expect(mockCheck).toHaveBeenCalledTimes(2)
    expect(mockCheck.mock.calls[1]?.[0]).toEqual(SHEET_FRAMES.map((frame) => lookFrameUrl(IMAGE, frame)))
  })

  it('탭이 안 보이는 동안은 멈춰 기본 그림으로 선다', async () => {
    mockCheck.mockImplementation(allGood)
    await render()
    await flush()
    await advance(0)

    setVisibility('hidden')
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])

    setVisibility('visible')
    await advance(0)
    expect(shown()[0]?.getAttribute('src')).toMatch(FRAME)
  })

  it('움직임 줄이기면 받지도 움직이지도 않는다', async () => {
    reduceMotion = true
    mockCheck.mockImplementation(allGood)
    await render()
    await flush()

    expect(mockCheck).not.toHaveBeenCalled()
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
  })

  it('조회 불가면 받지 않고 흰 실루엣이 선다', async () => {
    mockCheck.mockImplementation(allGood)
    await render({ unavailable: true })
    await flush()

    expect(mockCheck).not.toHaveBeenCalled()
    expect(images()).toHaveLength(1)
    expect(images()[0]?.getAttribute('src')).not.toBe(IMAGE)
  })

  it('빈 그림이 있으면 3초 뒤에 한 번 다시 받아 본다', async () => {
    mockCheck.mockImplementationOnce(noneGood).mockImplementation(allGood)
    await render()
    await flush()
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])

    await advance(3000)
    await flush()
    await advance(0)

    expect(mockCheck).toHaveBeenCalledTimes(2)
    expect(shown()[0]?.getAttribute('src')).toMatch(FRAME)
  })

  it('3초 뒤에도 빈 그림이 있으면 탭이 다시 보일 때 다시 받아 본다', async () => {
    mockCheck.mockImplementationOnce(noneGood).mockImplementationOnce(noneGood).mockImplementation(allGood)
    await render()
    await flush()
    await advance(3000)
    await flush()
    await advance(60_000)
    expect(mockCheck).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    setVisibility('visible')
    await flush()
    await advance(0)

    expect(mockCheck).toHaveBeenCalledTimes(3)
    expect(shown()[0]?.getAttribute('src')).toMatch(FRAME)
  })
})
