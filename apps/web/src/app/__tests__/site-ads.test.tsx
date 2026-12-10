/**
 * @jest-environment jsdom
 */
/**
 * 사이트의 광고 배선. 페이지마다 광고 스크립트 · 공지 줄 아래 광고 · 여백 광고를 띄우는지, 여백 광고 크기를 창 폭으로 정하고 창 크기를
 * 바꿔도 새로 받지 않는지, 페이지를 옮기면 광고 단위를 새로 만드는지 본다.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { SiteAdBanner, SiteAdRails, SiteAdScript } from '../site-ads'

let mockPath = '/today'
let mockWidth = 1903

jest.mock('next/navigation', () => ({ usePathname: () => mockPath }))
jest.mock('../../features/ads/ad-config', () => ({
  ...jest.requireActual('../../features/ads/ad-config'),
  AD_CONFIG: {
    client: 'ca-pub-1234567890123456',
    slots: { top: '1111111111', left: '2222222222', right: '3333333333' },
    test: true,
  },
}))

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => mockWidth })
})

beforeEach(() => {
  mockPath = '/today'
  mockWidth = 1903
  delete window.adsbygoogle
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/** 광고 단위 ID 별 `ins` 의 폭 */
function units(): Record<string, string> {
  return Object.fromEntries([...host.querySelectorAll('ins')].map((ins) => [ins.dataset.adSlot ?? '', ins.style.width]))
}

function resize(width: number): void {
  act(() => {
    mockWidth = width
    window.dispatchEvent(new Event('resize'))
  })
}

describe('광고 스크립트', () => {
  it('광고를 띄우는 페이지는 게시자 ID 를 붙인 Google 광고 스크립트를 싣는다', () => {
    act(() => root.render(<SiteAdScript />))

    expect(document.querySelector('script[src*="pagead2.googlesyndication.com"]')?.getAttribute('src')).toBe(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456',
    )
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

  it('창을 늘려도 지금 크기를 키우지 않는다', () => {
    mockWidth = 1663
    act(() => root.render(<SiteAdRails />))

    resize(1903)

    expect(units()).toEqual({ '2222222222': '160px', '3333333333': '160px' })
  })
})
