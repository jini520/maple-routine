// 웹 부팅의 포트 꽂기와 설정 저장소 읽기. core 가 부르는 포트가 하나라도 비면 그 기능만 던지고 나머지는 돌아 늦게 발견된다.
import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import * as nativePorts from '@maple-routine/core/native/ports'
import { STORAGE_KEYS } from '@maple-routine/core/storage/keys'
import { getAssetFilesPort, getPreferencesPort, getSqlitePort, setPreferencesPort } from '@maple-routine/core/storage/ports'

import { bootWebOnce, installPorts, startWebData } from '../boot'

const mockBootCalls: string[] = []

// 기기 변환과 게임 데이터 받기는 이 시험이 보는 것이 아니다. 브라우저 저장소와 서버가 필요하다. 부른 차례만 적는다.
jest.mock('@maple-routine/core/features/device-conversion/run', () => ({ startDeviceConversion: jest.fn() }))
jest.mock('@maple-routine/core/features/game-data/sync', () => ({
  startGameData: jest.fn(async () => {
    mockBootCalls.push('gameData')
  }),
}))
jest.mock('@maple-routine/core/features/server-waiting-room/store', () => ({
  startWaitingRoom: (visible: boolean) => mockBootCalls.push(`waitingRoom:${visible}`),
}))
jest.mock('@maple-routine/core/features/screen-kind/rules', () => ({
  startScreenKindRules: () => mockBootCalls.push('screenKindRules'),
}))

async function until(done: () => boolean): Promise<void> {
  for (let tries = 0; tries < 50 && !done(); tries += 1) await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('installPorts', () => {
  // 포트를 이름으로 늘어놓지 않고 core 가 내보내는 꺼내기 함수를 모두 훑는다. core 에 포트가 새로 생기면 웹이 따라 꽂지 않은 것을 잡는다.
  it('core 의 네이티브 포트와 저장소 포트를 모두 채운다', () => {
    nativePorts.__resetNativePortsForTest()

    installPorts()

    const getters = Object.entries(nativePorts).filter(
      (entry): entry is [string, () => unknown] => /^get\w+Port$/.test(entry[0]) && typeof entry[1] === 'function',
    )
    expect(getters.length).toBeGreaterThan(0)
    const missing = getters.filter(([, get]) => {
      try {
        get()
        return false
      } catch {
        return true
      }
    })
    expect(missing.map(([name]) => name)).toEqual([])
    expect(() => [getPreferencesPort(), getSqlitePort(), getAssetFilesPort()]).not.toThrow()
  })

  it('플랫폼은 web 이고 알림 권한은 없다고 답한다', async () => {
    installPorts()

    expect(nativePorts.getAppInfoPort().platform()).toBe('web')
    await expect(nativePorts.getNotificationsPort().hasPermission()).resolves.toBe(false)
    expect(nativePorts.getLiveUpdatePort().isSupported()).toBe(false)
  })
})

describe('startWebData', () => {
  // 앱의 부팅처럼 읽지 않으면 새로 열 때마다 스토어의 처음 값(자동 · 켜짐)으로 그려진다. 수동 사용자의 스케줄러가 자동 목록이 된다.
  it('지난 방문에 고른 스케줄 관리 방법과 오버 프레임으로 스토어를 채운다', async () => {
    const saved = new Map<string, string>([
      [STORAGE_KEYS.trackingType, 'manual'],
      [STORAGE_KEYS.overFrame, 'off'],
    ])
    setPreferencesPort({
      get: async (key) => saved.get(key) ?? null,
      set: async (key, value) => {
        saved.set(key, value)
      },
      remove: async (key) => {
        saved.delete(key)
      },
      keys: async () => [...saved.keys()],
    })

    startWebData()
    await until(() => useTrackingModeStore.getState().mode === 'manual' && !useOverFrameStore.getState().enabled)

    expect(useTrackingModeStore.getState().mode).toBe('manual')
    expect(useOverFrameStore.getState().enabled).toBe(false)
  })
})

describe('bootWebOnce', () => {
  // 게임 데이터 받기도 서버가 들일 때까지 기다려야 몰림이 펴진다. 묻기 전에 나간 요청은 대기실이 멈추지 못한다. 가려진 채 열린 탭은
  // 처음 보일 때 묻는다.
  it('게임 데이터를 열기 전에 탭이 보이는지 넘겨 서버 대기실에 묻는다', () => {
    mockBootCalls.length = 0
    const hiddenTab = { visibilityState: 'hidden', addEventListener: () => {}, removeEventListener: () => {} }
    Object.defineProperty(globalThis, 'document', { value: hiddenTab, configurable: true })

    try {
      bootWebOnce()
    } finally {
      delete (globalThis as { document?: unknown }).document
    }

    expect(mockBootCalls.filter((call) => call !== 'screenKindRules').slice(0, 2)).toEqual(['waitingRoom:false', 'gameData'])
    // 기록과 상관없는 페이지로 바로 열면 대기실 묻기를 미룬다. 미룬 묻기를 하는 규칙을 걸지 않으면 그 사용자는 끝내 묻지 않는다.
    expect(mockBootCalls).toContain('screenKindRules')
  })
})
