import { usageTracker } from '@maple-routine/core/features/usage-log/record'
import { useUsageLog } from '@maple-routine/core/features/usage-log/useUsageLog'
import { currentAppState } from '@maple-routine/core/native/app-state'
import { useEffect } from 'react'

import { guardRoute, type WebAccess } from '../../navigation/access'
import { USAGE_SCREENS } from '../../navigation/usage-screens'
import { siteSeenStore } from '../../storage/usage-seen-at'

/** 보이는 탭이 사이트 시각을 다시 적는 간격. 방문을 가르는 30분보다 충분히 짧아야 한다 */
const SEEN_TICK_MS = 60_000

const siteSeenAt = siteSeenStore()

/**
 * 웹의 사용 로그를 셸에 잇는 훅. 방문과 전송은 앱과 같은 `useUsageLog` 에 이 사이트가 마지막으로 보인 시각을 넘겨 돌리고, 화면은 주소를
 * 앱 라우트 이름으로 바꿔 적는다.
 *
 * 보이는 탭은 그 시각을 1분마다 다시 적는다. 탭을 옮기면 새 탭이 앞 탭이 가려지며 적은 값을 받기 전에 읽기도 해서, 다시 적지 않으면
 * 오래 쓰던 사이트를 30분 비운 것으로 읽는다.
 *
 * @example useWebUsageLog(pathname, access)
 */
export function useWebUsageLog(pathname: string, access: WebAccess): void {
  useUsageLog(siteSeenAt)

  useEffect(() => {
    const timer = setInterval(() => {
      if (currentAppState() !== 'background') siteSeenAt.write(new Date())
    }, SEEN_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    // 로그인을 읽기 전의 페이지와 주소 막기가 다른 주소로 보내는 페이지는 사용자가 본 화면이 아니다.
    if (access === 'unknown' || guardRoute(pathname, access) !== null) return
    const name = USAGE_SCREENS.get(pathname)
    if (name !== undefined) void usageTracker.screen(name, new Date())
  }, [pathname, access])
}
