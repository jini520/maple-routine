/**
 * 사용 로그를 적는 자리. 적기가 실패해도 던지지 않는다. 사용자가 하던 일을 사용 로그 때문에 막지 않는다.
 *
 * @example recordUsageAction('drop-save')
 */
import { appendUsageEvent } from '../../storage/usage-events'
import type { UsageEvent } from '../../types/usage-event'
import type { TutorialPage } from '../tutorial/steps'
import { createUsageTracker } from './tracker'

/** 세는 동작. 다른 동작을 셀 때는 여기에 이름을 더하고 부르는 자리를 더한다. 서버는 64자까지 받는다. */
export type UsageActionName =
  | 'drop-save'
  | 'cashbook-add'
  | `device-conversion-failed:${number}`
  | 'device-conversion-failed:preferences'
  | `guide-${'shown' | 'decline' | 'start' | 'done'}:${TutorialPage}`
  | `guide-${'skip' | 'exit' | 'lost'}:${TutorialPage}:${number}-${number}`

/** 사건 하나를 쌓는 함수. 저장소가 열리지 않으면 그 사건을 버린다. */
export async function appendQuietly(event: UsageEvent): Promise<void> {
  try {
    await appendUsageEvent(event)
  } catch {
    // 저장소가 안 열렸다. 사건 하나를 잃는다.
  }
}

export const usageTracker = createUsageTracker(appendQuietly)

export function recordUsageAction(name: UsageActionName): void {
  void appendQuietly(usageActionEvent(name))
}

/** 지금 시각의 동작 사건. */
export function usageActionEvent(name: UsageActionName): UsageEvent {
  return { type: 'action', name, durationMs: null, at: new Date().toISOString() }
}
