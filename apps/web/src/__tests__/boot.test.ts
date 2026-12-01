// 웹 부팅의 포트 꽂기. core 가 부르는 포트가 하나라도 비면 그 기능만 던지고 나머지는 돌아 늦게 발견된다.
import * as nativePorts from '@maple-routine/core/native/ports'
import { getAssetFilesPort, getPreferencesPort, getSqlitePort } from '@maple-routine/core/storage/ports'

import { installPorts } from '../boot'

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
