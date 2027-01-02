// 웹 부팅의 포트 꽂기와 설정 저장소 읽기. core 가 부르는 포트가 하나라도 비면 그 기능만 던지고 나머지는 돌아 늦게 발견된다.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { manualSaveSync, setManualSaveSync } from '@maple-routine/core/features/manual-save/sync-slot'
import { useOverFrameStore } from '@maple-routine/core/features/over-frame/store'
import { serverSyncForManualSave } from '@maple-routine/core/features/server-sync/manual-save-sync'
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
jest.mock('@maple-routine/core/features/settlement/query', () => ({
  startSettlementRecheck: () => mockBootCalls.push('settlementRecheck'),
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

  // 포트는 아니지만 방향을 뒤집는 것은 같다. 저장 실행기가 동기화를 직접 가져오면 import 가 한 바퀴 돈다.
  it('손으로 적는 저장에 동기화의 함수 셋을 꽂는다', () => {
    setManualSaveSync(null)
    expect(() => manualSaveSync()).toThrow()

    installPorts()

    expect(manualSaveSync()).toBe(serverSyncForManualSave)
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

    expect(mockBootCalls.filter((call) => call === 'waitingRoom:false' || call === 'gameData')).toEqual(['waitingRoom:false', 'gameData'])
    // 기록과 상관없는 페이지로 바로 열면 대기실 묻기를 미룬다. 미룬 묻기를 하는 규칙을 걸지 않으면 그 사용자는 끝내 묻지 않는다.
    expect(mockBootCalls).toContain('screenKindRules')
    // 0시 직후에 받은 `결산 아님` 을 든 탭은 다시 묻지 않으면 탭이 다시 보일 때까지 결산 띠가 서지 않는다.
    expect(mockBootCalls).toContain('settlementRecheck')
  })
})

// 셸을 그리려면 브라우저 저장소와 서버가 필요해서 배선은 소스를 읽어 본다.
describe('web-shell 의 배선', () => {
  const shell = readFileSync(path.join(__dirname, '..', 'app', 'web-shell.tsx'), 'utf8')
  const inOrder = (calls: readonly string[]): boolean => {
    const at = calls.map((call) => shell.indexOf(call))
    return at.every((index, i) => index > 0 && (i === 0 || index > (at[i - 1] ?? 0)))
  }

  // 부팅이 대기실을 묻는다. 종류를 그보다 뒤에 넣으면 기록과 상관없는 페이지로 바로 열어도 열 때 묻는다.
  it('부팅보다 먼저 연 주소의 화면 종류를 넣는다', () => {
    expect(inOrder(['\n    setScreenKind(screenKindOfPath(window.location.pathname))\n', '\n    bootWebOnce()\n'])).toBe(true)
  })

  // 브라우저에 남겨 둔 시세는 받은 시각까지 함께 돌아온다. 만료로 표시하지 않으면 새로 고쳐도 받은 지 5분 안에는 받지 않는다.
  it('저장된 캐시를 올리면 서버 데이터를 만료로 표시한 뒤에 복원이 끝났다고 알린다', () => {
    expect(inOrder(['await expireRestoredServerData()', 'markQueryCacheRestored()', 'onSuccess={handleRestored}'])).toBe(true)
  })

  // 넥슨이 점검 중이면 회차가 이름과 레벨을 채워 주지 못한다. 기다리면 게임 데이터를 받지 못한 동안 MASPI 처럼 로그인 없이 보는 페이지도 값을 받지 못한다.
  it('저장된 캐시를 올리면 비어 있는 캐릭터 정보를 기기 표로 채우되, 복원이 그것을 기다리지 않는다', () => {
    expect(inOrder(['void seedTrackedBasics()', 'markQueryCacheRestored()', 'onSuccess={handleRestored}'])).toBe(true)
  })

  // 기록과 상관없는 페이지는 기록을 보이지 않는다. 그 페이지로 바로 열었으면 켤 때의 동기화를 미룬다.
  it('켤 때의 동기화를 기록과 상관없는 페이지에서는 미룬다', () => {
    expect(shell).toContain('whenOffOtherScreen(() => void kickServerSync())')
  })

  // 로그인 전에는 받은 번호가 없어 물을 것이 없다. 이펙트가 멈추는 함수를 돌려줘야 잠금 창이 선 동안 묻는 요청이 나가지 않는다.
  it('다른 기기의 기록을 묻는 타이머는 준비된 뒤에 걸고, 층이 내려가면 멈춘다', () => {
    expect(shell).toContain('    if (!isReady) return\n    return startChangedPoll()\n  }, [isReady])')
  })
})
