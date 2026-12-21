/**
 * @jest-environment jsdom
 */
/**
 * 사이트의 광고 배선. 페이지마다 광고 스크립트 · 맨 위 광고 · 여백 광고 · 본문 끝 광고를 띄우는지, 광고 크기를 창 폭으로 정하고 창 크기를
 * 바꿔도 새로 받지 않는지, 페이지를 옮기면 광고 단위를 새로 만드는지 본다.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { AdConfig, AdSlots } from '../../features/ads/ad-config'
import { SiteAdBanner, SiteAdEnd, SiteAdRails, SiteAdScript } from '../site-ads'

let mockPath = '/today'
let mockWidth = 1903
let mockResponsive = false

const SLOTS: AdSlots = { top: '1111111111', left: '2222222222', right: '3333333333', end: '4444444444' }
let mockSlots: AdSlots = SLOTS

jest.mock('next/navigation', () => ({ usePathname: () => mockPath }))
// 부품이 그릴 때마다 읽으므로, 테스트가 바꾼 값을 그대로 보도록 getter 로 넘긴다
jest.mock('../../features/ads/ad-config', () => ({
  ...jest.requireActual('../../features/ads/ad-config'),
  get AD_CONFIG(): AdConfig {
    return { client: 'ca-pub-1234567890123456', slots: mockSlots, test: true }
  },
}))
jest.mock('../../frame/frame-boot', () => ({
  ...jest.requireActual('../../frame/frame-boot'),
  get FRAME_RESPONSIVE() {
    return mockResponsive
  },
}))

let host: HTMLDivElement
let root: Root

/** jsdom 에 없는 `ResizeObserver`. 붙은 관찰자를 모아 두었다가 폭이 바뀌면 부른다 */
const observers = new Set<() => void>()

class FakeResizeObserver {
  readonly #onResize: () => void

  constructor(onResize: () => void) {
    this.#onResize = onResize
  }

  observe(): void {
    observers.add(this.#onResize)
  }

  disconnect(): void {
    observers.delete(this.#onResize)
  }
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => mockWidth })
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = FakeResizeObserver
})

beforeEach(() => {
  mockPath = '/today'
  mockWidth = 1903
  mockResponsive = false
  mockSlots = SLOTS
  delete window.adsbygoogle
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/**
 * 광고 스크립트를 새 문서에 그리고, React 가 `<head>` 로 올린 Google 광고 스크립트의 주소를 읽는다. React 는 한 번 올린 스크립트를
 * 문서마다 기억해 다시 올리지 않아서, 같은 문서에 그리면 앞 테스트가 올린 것을 읽는다.
 */
function renderedAdScript(): string | null {
  const page = document.implementation.createHTMLDocument()
  const container = page.createElement('div')
  page.body.appendChild(container)
  const scriptRoot = createRoot(container)
  act(() => scriptRoot.render(<SiteAdScript />))
  const src = page.querySelector('script[src*="pagead2.googlesyndication.com"]')?.getAttribute('src') ?? null
  act(() => scriptRoot.unmount())
  return src
}

/** 광고 단위 ID 별 `ins` 의 폭 */
function units(): Record<string, string> {
  return Object.fromEntries([...host.querySelectorAll('ins')].map((ins) => [ins.dataset.adSlot ?? '', ins.style.width]))
}

/** 광고 단위 ID 별 `ins` 의 크기 */
function sizes(): Record<string, string> {
  return Object.fromEntries([...host.querySelectorAll('ins')].map((ins) => [ins.dataset.adSlot ?? '', `${ins.style.width}×${ins.style.height}`]))
}

/** 창 크기를 바꾼다. 문서 요소의 폭도 함께 바뀐다 */
function resize(width: number): void {
  act(() => {
    mockWidth = width
    window.dispatchEvent(new Event('resize'))
    observers.forEach((onResize) => onResize())
  })
}

/** 창 크기는 그대로 두고 스크롤 막대가 생겨 문서 요소의 폭만 줄인다. 창의 `resize` 는 오지 않는다 */
function showScrollbar(width: number): void {
  act(() => {
    mockWidth = width
    observers.forEach((onResize) => onResize())
  })
}

describe('광고 스크립트', () => {
  it('광고를 띄우는 페이지는 게시자 ID 를 붙인 Google 광고 스크립트를 싣는다', () => {
    expect(renderedAdScript()).toBe('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456')
  })

  it('넥슨 로그인에서 돌아오는 페이지 · 설정 · 적지 않은 주소에는 싣지 않는다', () => {
    for (const path of ['/auth/nexon', '/settings/app', '/missing']) {
      mockPath = path

      expect({ path, script: renderedAdScript() }).toEqual({ path, script: null })
    }
  })

  it('광고 단위 ID 가 하나도 없으면 게시자 ID 가 있어도 싣지 않는다', () => {
    mockSlots = { top: null, left: null, right: null, end: null }

    expect(renderedAdScript()).toBeNull()
  })
})

describe('공지 줄 아래 광고', () => {
  it('광고를 띄우는 페이지에는 970×90 광고 단위를 둔다', () => {
    act(() => root.render(<SiteAdBanner />))

    expect(units()).toEqual({ '1111111111': '970px' })
  })

  it('넥슨 로그인에서 돌아오는 페이지와 설정에는 광고 단위가 없다', () => {
    for (const path of ['/auth/nexon', '/settings/app']) {
      mockPath = path
      act(() => root.render(<SiteAdBanner key={path} />))

      expect({ path, units: units() }).toEqual({ path, units: {} })
    }
  })

  it('페이지를 옮기면 광고 단위를 새로 만든다', () => {
    act(() => root.render(<SiteAdBanner />))
    const before = host.querySelector('ins')

    mockPath = '/boss'
    act(() => root.render(<SiteAdBanner />))

    expect(host.querySelector('ins')).not.toBe(before)
    expect(window.adsbygoogle).toHaveLength(2)
  })
})

describe('여백 광고', () => {
  it('창 폭에 들어가는 가장 큰 크기로 양쪽에 하나씩 둔다', () => {
    for (const [width, expected] of [
      [1903, '300px'],
      [1663, '160px'],
      [1519, '120px'],
    ] as const) {
      mockWidth = width
      act(() => root.render(<SiteAdRails key={width} />))

      expect({ width, units: units() }).toEqual({ width, units: { '2222222222': expected, '3333333333': expected } })
    }
  })

  it('광고 단위 ID 가 빈 쪽 여백에는 두지 않는다', () => {
    mockSlots = { ...SLOTS, left: null }

    act(() => root.render(<SiteAdRails />))

    expect(units()).toEqual({ '3333333333': '300px' })
  })

  it('들어갈 여백이 없는 창과 파티 스케줄 · 광고를 띄우지 않는 페이지에는 두지 않는다', () => {
    mockWidth = 1423
    act(() => root.render(<SiteAdRails key="narrow" />))
    expect(units()).toEqual({})

    mockWidth = 1903
    for (const path of ['/appointments', '/auth/nexon', '/settings/app']) {
      mockPath = path
      act(() => root.render(<SiteAdRails key={path} />))

      expect({ path, units: units() }).toEqual({ path, units: {} })
    }
  })

  it('창을 줄여 들어가지 않으면 지우고, 다시 늘려도 다음 페이지로 옮길 때까지 만들지 않는다', () => {
    act(() => root.render(<SiteAdRails />))
    expect(Object.keys(units())).toHaveLength(2)

    resize(1663)
    expect(units()).toEqual({})

    resize(1903)
    expect(units()).toEqual({})

    mockPath = '/boss'
    act(() => root.render(<SiteAdRails />))
    expect(units()).toEqual({ '2222222222': '300px', '3333333333': '300px' })
  })

  // 내용이 늦게 차서 스크롤 막대가 생기면 창 크기는 그대로인데 쓸 수 있는 폭이 줄어든다. 문턱 바로 위에서 고른 광고가 창 끝에서 잘린다
  it('스크롤 막대가 생겨 들어가지 않게 되면 창 크기를 바꾸지 않아도 지운다', () => {
    mockWidth = 1860
    act(() => root.render(<SiteAdRails />))
    expect(Object.values(units())).toEqual(['300px', '300px'])

    showScrollbar(1845)

    expect(units()).toEqual({})
  })

  it('창을 늘려도 지금 크기를 키우지 않는다', () => {
    mockWidth = 1663
    act(() => root.render(<SiteAdRails />))

    resize(1903)

    expect(units()).toEqual({ '2222222222': '160px', '3333333333': '160px' })
  })
})

describe('폭이 1024 보다 좁은 틀의 광고', () => {
  it('구간이 켜지면 맨 위 광고가 틀 폭에 맞는 크기로 나온다', () => {
    mockResponsive = true
    for (const [width, expected] of [
      [390, '320px×100px'],
      [700, '468px×60px'],
      [820, '728px×90px'],
      [1903, '970px×90px'],
    ] as const) {
      mockWidth = width
      act(() => root.render(<SiteAdBanner key={width} />))

      expect({ width, units: sizes() }).toEqual({ width, units: { '1111111111': expected } })
    }
  })

  it('본문 끝 광고는 좁음에서 300×250, 중간에서 맨 위와 같은 크기다', () => {
    mockResponsive = true
    for (const [width, expected] of [
      [390, '300px×250px'],
      [700, '468px×60px'],
      [820, '728px×90px'],
    ] as const) {
      mockWidth = width
      act(() => root.render(<SiteAdEnd key={width} />))

      expect({ width, units: sizes() }).toEqual({ width, units: { '4444444444': expected } })
    }
  })

  it('본문 끝 광고는 넓은 폭과 광고를 띄우지 않는 페이지에는 자리째 없다', () => {
    mockResponsive = true
    act(() => root.render(<SiteAdEnd key="wide" />))
    expect(units()).toEqual({})

    mockWidth = 390
    mockPath = '/settings/app'
    act(() => root.render(<SiteAdEnd key="free" />))
    expect(host.innerHTML).toBe('')
  })

  // 고정을 풀기 전에는 지금 화면 그대로여야 작업 중에도 배포할 수 있다
  it('구간이 꺼져 있으면 폰 폭에서도 맨 위 광고는 970×90 이고 본문 끝 광고는 없다', () => {
    mockWidth = 390
    act(() => root.render(<SiteAdBanner />))
    expect(sizes()).toEqual({ '1111111111': '970px×90px' })

    act(() => root.render(<SiteAdEnd />))
    expect(units()).toEqual({})
  })

  it('창을 줄여 자리가 광고보다 작아지면 지우고, 다시 늘려도 다음 페이지로 옮길 때까지 만들지 않는다', () => {
    mockResponsive = true
    mockWidth = 820
    act(() => root.render(<SiteAdBanner />))
    expect(sizes()).toEqual({ '1111111111': '728px×90px' })

    resize(700)
    expect(units()).toEqual({})

    resize(820)
    expect(units()).toEqual({})
  })
})
