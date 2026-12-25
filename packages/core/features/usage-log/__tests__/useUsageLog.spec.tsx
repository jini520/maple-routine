/**
 * 사용 로그가 백그라운드로 간 시각을 포커스 신호에서 받는지. 신호를 처리한 시각을 쓰면 iOS 에서 백그라운드 시간이 체류에
 * 들어가고 돌아온 방문이 빠진다.
 */
import { focusManager } from '@tanstack/react-query'
import { act, render } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'

import type { UsageEvent } from '../../../types/usage-event'
import { installAppStateFocus } from '../../query/app-focus'
import { usageTracker } from '../record'
import { useUsageLog, type SiteSeenStore } from '../useUsageLog'

jest.mock('../record', () => {
  const { createUsageTracker } = jest.requireActual('../tracker')
  const mockEvents: UsageEvent[] = []
  return {
    mockEvents,
    usageTracker: createUsageTracker(async (event: UsageEvent) => {
      mockEvents.push(event)
    }),
  }
})
jest.mock('../flush', () => ({ flushUsageEvents: jest.fn(async () => undefined) }))

const { mockEvents } = jest.requireMock('../record') as { mockEvents: UsageEvent[] }
const originalCurrentState = Object.getOwnPropertyDescriptor(AppState, 'currentState')
const T0 = Date.parse('2026-11-13T02:00:00.000Z')
let stopFocus: (() => void) | null = null

/** 포커스 신호를 세우고 `AppState` 의 `change` 를 손으로 보낸다. */
function startFocusSignal(initial: AppStateStatus): { change: (next: AppStateStatus) => void } {
  Object.defineProperty(AppState, 'currentState', { value: initial, configurable: true, writable: true })
  let handler: ((next: AppStateStatus) => void) | undefined
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _event: string,
    callback: (next: AppStateStatus) => void,
  ) => {
    handler = callback
    return { remove: jest.fn() }
  }) as unknown as typeof AppState.addEventListener)
  stopFocus = installAppStateFocus()
  return {
    change: (next) => {
      if (handler === undefined) throw new Error('change 리스너가 등록되지 않았다')
      handler(next)
    },
  }
}

function Harness({ site }: { readonly site?: SiteSeenStore }): null {
  useUsageLog(site)
  return null
}

/** 탭끼리 함께 보는 저장소의 가짜. 읽고 쓴 차례를 남긴다 */
function fakeSite(seenAt: number | null): SiteSeenStore & { log: string[] } {
  let stored = seenAt === null ? null : new Date(seenAt)
  const log: string[] = []
  return {
    log,
    read() {
      log.push(`read ${stored?.toISOString() ?? null}`)
      return stored
    },
    write(at) {
      log.push(`write ${at.toISOString()}`)
      stored = at
    },
  }
}

beforeEach(() => {
  mockEvents.length = 0
  jest.useFakeTimers({ now: T0 })
})

afterEach(() => {
  stopFocus?.()
  stopFocus = null
  focusManager.setFocused(undefined)
  jest.useRealTimers()
  jest.restoreAllMocks()
  if (originalCurrentState !== undefined) Object.defineProperty(AppState, 'currentState', originalCurrentState)
})

describe('useUsageLog', () => {
  it('JS 가 멈춰 있다가 배경 신호를 늦게 받아도 백그라운드 시간을 체류에 넣지 않고, 돌아오면 방문을 적는다', async () => {
    const appState = startFocusSignal('active')
    await render(<Harness />)
    await act(async () => {
      await usageTracker.screen('Today', new Date(T0))
    })

    jest.advanceTimersByTime(10_000)
    jest.setSystemTime(T0 + 10_000 + 3_600_000)
    await act(async () => {
      appState.change('background')
      appState.change('active')
    })

    expect(mockEvents.filter((event) => event.type === 'screen').map((event) => event.durationMs)).toEqual([10_000])
    expect(mockEvents.filter((event) => event.type === 'visit').map((event) => event.at)).toEqual([
      new Date(T0).toISOString(),
      new Date(T0 + 10_000 + 3_600_000).toISOString(),
    ])
  })

  // 읽기 전에 적으면 늘 방금 본 것이 되어 방문이 안 붙는다. 가릴 때 적지 않으면 다른 탭이 그 뒤의 공백을 모른다.
  it('사이트 시각을 주면 열 때와 다시 볼 때 읽은 뒤 지금으로 적고, 가릴 때 가린 시각으로 적는다', async () => {
    const appState = startFocusSignal('active')
    const site = fakeSite(T0 - 3_600_000)
    await render(<Harness site={site} />)

    jest.setSystemTime(T0 + 5_000)
    await act(async () => {
      appState.change('background')
    })
    jest.setSystemTime(T0 + 65_000)
    await act(async () => {
      appState.change('active')
    })

    const iso = (ms: number) => new Date(ms).toISOString()
    expect(site.log).toEqual([
      `read ${iso(T0 - 3_600_000)}`,
      `write ${iso(T0)}`,
      `write ${iso(T0 + 5_000)}`,
      `read ${iso(T0 + 5_000)}`,
      `write ${iso(T0 + 65_000)}`,
    ])
    expect(mockEvents.filter((event) => event.type === 'visit').map((event) => event.at)).toEqual([iso(T0)])
  })
})
