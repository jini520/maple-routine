/**
 * @jest-environment jsdom
 */
/**
 * 웹의 사용 로그를 셸에 잇는 훅. 사용자가 보지 않은 페이지를 적으면 화면별 표가 부풀고, 보이는 탭이 사이트 시각을 새로 적지 않으면 오래
 * 쓰던 사이트에서 탭을 옮길 때 방문이 붙는다.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { WebAccess } from '../../../navigation/access'
import { siteSeenStore } from '../../../storage/usage-seen-at'
import { useWebUsageLog } from '../use-web-usage-log'

const mockScreen = jest.fn(async () => undefined)
let mockAppState: 'active' | 'background' = 'active'

jest.mock('@maple-routine/core/features/usage-log/record', () => ({
  usageTracker: { screen: (...args: unknown[]) => mockScreen(...(args as [])) },
}))
jest.mock('@maple-routine/core/features/usage-log/useUsageLog', () => ({ useUsageLog: () => undefined }))
jest.mock('@maple-routine/core/native/app-state', () => ({ currentAppState: () => mockAppState }))

function Probe({ pathname, access }: { readonly pathname: string; readonly access: WebAccess }) {
  useWebUsageLog(pathname, access)
  return null
}

const T0 = Date.parse('2026-12-25T03:00:00.000Z')
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  jest.useFakeTimers({ now: T0 })
  mockScreen.mockClear()
  mockAppState = 'active'
  window.localStorage.clear()
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  jest.useRealTimers()
})

const screens = () => mockScreen.mock.calls.map((call) => (call as unknown[])[0])

describe('화면', () => {
  it('주소를 앱 라우트 이름으로 적고, 로그인을 읽기 전 · 다른 주소로 보내는 페이지 · 앱에 없는 주소는 적지 않는다', () => {
    const visits: [string, WebAccess][] = [
      ['/today', 'unknown'],
      ['/today', 'signedOut'],
      ['/', 'signedOut'],
      ['/utility/maspi', 'signedOut'],
      ['/cashbook/trades', 'ready'],
      ['/', 'ready'],
      ['/settings/app', 'ready'],
    ]
    for (const [pathname, access] of visits) act(() => root.render(<Probe pathname={pathname} access={access} />))

    expect(screens()).toEqual(['UtilityMaspi', 'TradeHistory', 'AppSettings'])
  })
})

describe('사이트가 마지막으로 보인 시각', () => {
  it('보이는 동안 1분마다 다시 적고, 가려진 동안은 적지 않는다', () => {
    const site = siteSeenStore()
    act(() => root.render(<Probe pathname="/today" access="ready" />))

    act(() => jest.advanceTimersByTime(60_000))
    expect(site.read()).toEqual(new Date(T0 + 60_000))

    mockAppState = 'background'
    act(() => jest.advanceTimersByTime(5 * 60_000))
    expect(site.read()).toEqual(new Date(T0 + 60_000))
  })

  // 사생활 보호 창처럼 저장소가 던지는 브라우저에서도 페이지는 돌아야 한다. 시각을 모르면 처음 연 것으로 센다.
  it('저장소를 읽지 못하거나 값이 시각이 아니면 null 이고, 쓰지 못해도 던지지 않는다', () => {
    const broken = siteSeenStore(() => {
      throw new Error('SecurityError')
    })
    const site = siteSeenStore()

    window.localStorage.setItem('web-usage-seen-at', 'not-a-time')
    expect(site.read()).toBeNull()
    expect(broken.read()).toBeNull()
    expect(() => broken.write(new Date(T0))).not.toThrow()
  })
})
