/**
 * 앱을 열 때 방문을 적고, 백그라운드로 갈 때와 돌아올 때를 사용 로그에 잇는 훅. 여는 순간에 지난 실행에서 못 보낸 것도 보낸다.
 *
 * 신호는 쿼리의 복귀 재조회와 같은 `focusManager` 하나다. iOS 의 `inactive` 는 거기서 걸러진다. 백그라운드로 간 시각은
 * 지금이 아니라 `backgroundedAt()` 이다. iOS 는 그 신호를 돌아온 뒤에 처리하기도 해서, 지금을 쓰면 백그라운드 시간이 체류에 든다.
 *
 * @param site 웹만 넘긴다. 이 사이트가 마지막으로 보인 시각을 탭끼리 함께 두는 저장소다
 * @example useUsageLog()
 */
import { useEffect } from 'react'
import { currentAppState } from '../../native/app-state'
import { focusManager } from '@tanstack/react-query'
import { backgroundedAt } from '../query/app-focus'
import { flushUsageEvents } from './flush'
import { usageTracker } from './record'
import type { SiteSeen } from './tracker'

/** 이 사이트가 마지막으로 보인 시각을 두는 저장소. 읽지 못하면 `null` 을 돌려주고, 쓰지 못해도 던지지 않는다 */
export interface SiteSeenStore {
  read(): Date | null
  write(at: Date): void
}

export function useUsageLog(site?: SiteSeenStore): void {
  useEffect(() => {
    // 읽은 뒤에 적는다. 먼저 적으면 늘 방금 보인 것이 되어 방문이 붙지 않는다.
    const seeNow = (now: Date): SiteSeen | undefined => {
      if (site === undefined) return undefined
      const seen = { seenAt: site.read() }
      site.write(now)
      return seen
    }
    const now = new Date()
    const appState = currentAppState()
    // 가려진 채 열렸으면 처음 보일 때 가른다.
    const opened = appState === 'background' ? undefined : seeNow(now)
    void usageTracker.start(now, appState, opened).then(() => flushUsageEvents())
    return focusManager.subscribe((focused) => {
      if (focused) {
        const at = new Date()
        void usageTracker.foreground(at, seeNow(at))
        return
      }
      const at = new Date(backgroundedAt() ?? Date.now())
      site?.write(at)
      void usageTracker.background(at).then(() => flushUsageEvents())
    })
  }, [site])
}
