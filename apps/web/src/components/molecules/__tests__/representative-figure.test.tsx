/**
 * @jest-environment jsdom
 */
/**
 * 웹 대표 캐릭터의 전신 그림. 고른 조합의 그림을 다 받은 뒤에만 움직이고, 탭이 안 보이거나 움직임 줄이기 · 조회 불가 · 못 받은 동안은
 * 기본 그림 한 장으로 선다. 못 받은 그림은 3초 뒤와 탭이 다시 보일 때 다시 받는다. 동작 차례는 core `steps.test` 가 본다.
 */
import { SHEET_FRAMES } from '@maple-routine/core/features/figure-motion/steps'
import { lookFrameUrl } from '@maple-routine/core/lib/character-look'
import type { FigureMotion } from '@maple-routine/core/types/figure-motion'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { RepresentativeFigure } from '../RepresentativeFigure'

const mockLoad = jest.fn<Promise<ReadonlyMap<string, string> | null>, [readonly string[]]>()
jest.mock('../../../native/adapters/look-frame-cache', () => ({
  lookFrameCache: { load: (urls: readonly string[]) => mockLoad(urls), prune: async () => {} },
}))

const IMAGE = 'https://open.api.nexon.com/static/maplestory/character/look/AAA'
/** 걷기 1 은 네 장이고 0.14초마다 넘어간다 */
const WALK: FigureMotion = { actions: ['A02'], emotions: ['E01'], durationMs: 3000, rest: false }

/** 받은 주소마다 같은 이름의 `blob:` 주소를 돌려준다 */
const loaded = async (urls: readonly string[]) => new Map(urls.map((url) => [url, `blob:${url}`]))

let visibility: DocumentVisibilityState = 'visible'
let reduceMotion = false

describe('대표 캐릭터 전신 그림', () => {
  let host: HTMLDivElement
  let root: Root

  const render = (props: Partial<Parameters<typeof RepresentativeFigure>[0]> = {}) =>
    act(() => root.render(createElement(RepresentativeFigure, { name: '아델', imageUrl: IMAGE, unavailable: false, motion: WALK, ...props })))
  const images = () => [...host.querySelectorAll('img')]
  const shown = () => images().filter((image) => image.style.opacity !== '0')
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
    mockLoad.mockReset()
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    jest.useRealTimers()
  })

  it('고른 조합을 다 받기 전에는 기본 그림 한 장으로 선다', async () => {
    mockLoad.mockReturnValue(new Promise(() => {}))
    await render()

    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
  })

  it('다 받으면 받아 둔 그림으로 움직이고, 움직이는 동안 새로 받지 않는다', async () => {
    mockLoad.mockImplementation(loaded)
    await render()
    await flush()
    await advance(0)

    expect(images().every((image) => image.getAttribute('src')?.startsWith('blob:'))).toBe(true)
    const first = shown().map((image) => image.getAttribute('src'))
    expect(first).toHaveLength(1)

    await advance(140)
    expect(shown().map((image) => image.getAttribute('src'))).not.toEqual(first)
    await advance(3000)
    expect(mockLoad).toHaveBeenCalledTimes(1)
  })

  it('다 받은 다음에 창의 칸 그림을 받는다', async () => {
    // 첫 받기를 붙잡아 두어, 창 칸 그림을 그 뒤에 받는지 본다.
    let finish = () => {}
    mockLoad.mockImplementationOnce((urls) => new Promise((resolve) => (finish = () => resolve(new Map(urls.map((url) => [url, `blob:${url}`]))))))
    mockLoad.mockImplementation(loaded)
    await render({ prefetchAfterReady: SHEET_FRAMES })

    expect(mockLoad).toHaveBeenCalledTimes(1)
    await act(async () => finish())

    expect(mockLoad).toHaveBeenCalledTimes(2)
    expect(mockLoad.mock.calls[1]?.[0]).toEqual(SHEET_FRAMES.map((frame) => lookFrameUrl(IMAGE, frame)))
  })

  it('탭이 안 보이는 동안은 멈춰 기본 그림으로 선다', async () => {
    mockLoad.mockImplementation(loaded)
    await render()
    await flush()
    await advance(0)

    setVisibility('hidden')
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])

    setVisibility('visible')
    await advance(0)
    expect(shown()[0]?.getAttribute('src')).toMatch(/^blob:/)
  })

  it('움직임 줄이기면 받지도 움직이지도 않는다', async () => {
    reduceMotion = true
    mockLoad.mockImplementation(loaded)
    await render()
    await flush()

    expect(mockLoad).not.toHaveBeenCalled()
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])
  })

  it('조회 불가면 받지 않고 흰 실루엣이 선다', async () => {
    mockLoad.mockImplementation(loaded)
    await render({ unavailable: true })
    await flush()

    expect(mockLoad).not.toHaveBeenCalled()
    expect(images()).toHaveLength(1)
    expect(images()[0]?.getAttribute('src')).not.toBe(IMAGE)
  })

  it('못 받으면 3초 뒤에 한 번 다시 받는다', async () => {
    mockLoad.mockResolvedValueOnce(null).mockImplementation(loaded)
    await render()
    await flush()
    expect(images().map((image) => image.getAttribute('src'))).toEqual([IMAGE])

    await advance(3000)
    await flush()
    await advance(0)

    expect(mockLoad).toHaveBeenCalledTimes(2)
    expect(shown()[0]?.getAttribute('src')).toMatch(/^blob:/)
  })

  it('3초 뒤에도 못 받으면 탭이 다시 보일 때 다시 받는다', async () => {
    mockLoad.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockImplementation(loaded)
    await render()
    await flush()
    await advance(3000)
    await flush()
    await advance(60_000)
    expect(mockLoad).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    setVisibility('visible')
    await flush()
    await advance(0)

    expect(mockLoad).toHaveBeenCalledTimes(3)
    expect(shown()[0]?.getAttribute('src')).toMatch(/^blob:/)
  })
})
