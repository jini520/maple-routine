/**
 * 등급을 고치기 전에 고친 등급이 적용되는 기록을 받는 문. 받지 않은 달의 자동 수수료는 다시 세지 못해 옛 등급으로 남는다.
 *
 * @see docs/features/mvp-grade.md 수수료 기본값
 */
import { weeksBetween } from '../../lib/record-scope'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { fillBeforeWrite } from '../server-sync/fill-before-write'

/**
 * @param firstDate 고친 등급이 적용되는 첫 날(`firstChangedDate`). 바뀐 등급이 없으면 `null`
 * @returns 거짓이면 받지 못했다. 등급을 저장하지 않는다
 */
export async function receiveRecordsFrom(firstDate: string | null, now: Date): Promise<boolean> {
  const scope = await getServerSyncScope()
  // `from` 부터의 가계부 기록은 묶음을 받지 않은 기기에도 있다.
  if (firstDate === null || scope === null || firstDate >= scope.from) return true
  return fillBeforeWrite({ weeks: weeksBetween(firstDate, getCurrentKstDateKey(now)), whole: ['cashbook'] })
}
