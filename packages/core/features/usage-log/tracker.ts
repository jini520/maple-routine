/**
 * 방문과 화면 사건을 적는 시점을 정하는 상태.
 *
 * 화면은 떠날 때 머문 시간과 함께 적는다. 백그라운드로 가는 것도 떠나는 것이라, 백그라운드에 있던 시간은 체류에 들지 않는다.
 * 돌아오면 같은 화면을 새로 잰다.
 */
import type { AppStateName } from '../../native/ports'
import type { UsageEvent } from '../../types/usage-event'

/** 이만큼 비웠다 돌아오면 방문을 새로 센다. 짧으면 알림을 잠깐 본 것까지 방문으로 잡힌다. */
export const VISIT_GAP_MS = 30 * 60_000

/**
 * 웹만 넘기는 것. 같은 사이트의 탭 모두가 함께 보는, 이 사이트가 마지막으로 보인 시각이다. 넘기면 방문을 이 시각으로만 가른다.
 * 웹은 새로고침 · 새 탭이 새로 여는 것이라 이 탭의 실행으로 세면 방문이 부푼다.
 */
export interface SiteSeen {
  /** 처음 열었거나 읽지 못했으면 `null` */
  readonly seenAt: Date | null
}

export interface UsageTracker {
  /** 앱을 새로 열었다. `appState` 가 `background` 면 OS 가 띄운 실행이라 처음 앞으로 나올 때 방문을 적는다 */
  start(now: Date, appState: AppStateName, site?: SiteSeen): Promise<void>
  background(now: Date): Promise<void>
  foreground(now: Date, site?: SiteSeen): Promise<void>
  /** 보이는 화면의 라우트 이름 */
  screen(name: string, now: Date): Promise<void>
}

/** @param append 사건 하나를 기기 표에 적는 함수 */
export function createUsageTracker(append: (event: UsageEvent) => Promise<void>): UsageTracker {
  let current: { name: string; since: Date } | null = null
  let pausedName: string | null = null
  let backgroundAt: Date | null = null
  /** OS 가 배경에서 띄운 실행이 아직 앞으로 나온 적 없다. 30분이 안 지나도 방문이다 */
  let launchedInBackground = false

  const visit = (now: Date) => append({ type: 'visit', name: '', durationMs: null, at: now.toISOString() })
  const gapPassed = (now: Date, since: Date | null) => since === null || now.getTime() - since.getTime() >= VISIT_GAP_MS

  async function leave(now: Date): Promise<void> {
    if (current === null) return
    const { name, since } = current
    current = null
    await append({ type: 'screen', name, durationMs: now.getTime() - since.getTime(), at: since.toISOString() })
  }

  return {
    async start(now, appState, site) {
      if (appState !== 'background') {
        if (site === undefined || gapPassed(now, site.seenAt)) await visit(now)
        return
      }
      launchedInBackground = true
      backgroundAt = now
      pausedName = current?.name ?? null
      current = null
    },
    async background(now) {
      if (backgroundAt !== null) return
      backgroundAt = now
      pausedName = current?.name ?? null
      await leave(now)
    },
    async foreground(now, site) {
      if (backgroundAt === null) return
      const hiddenAt = backgroundAt
      backgroundAt = null
      if (pausedName !== null) current = { name: pausedName, since: now }
      pausedName = null
      const isVisit = site === undefined ? launchedInBackground || gapPassed(now, hiddenAt) : gapPassed(now, site.seenAt)
      launchedInBackground = false
      if (isVisit) await visit(now)
    },
    async screen(name, now) {
      if (backgroundAt !== null) {
        // 백그라운드에서 화면이 바뀌면(알림을 눌러 연 화면 등) 돌아올 때 그 화면부터 잰다.
        pausedName = name
        return
      }
      if (current?.name === name) return
      await leave(now)
      current = { name, since: now }
    },
  }
}
