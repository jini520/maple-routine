/**
 * 보스 기간 하나를 보이기 전에 그 기간의 기록을 서버에서 받는 자리. 보스 수익과 아이템 가격 입력이 부른다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { missingOfPeriod } from '../../lib/record-scope'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { tryFillRecords } from '../server-sync/fill'

/**
 * @param onStart 받을 것이 있을 때만 받기 전에 부른다. 화면이 불러오는 중을 그린다
 * @returns 그 기간의 기록이 기기에 다 있으면 참. 거짓이면 기기의 기록으로 그리면 안 된다
 */
export async function receivePeriodRecords(periodKey: string, onStart?: () => void): Promise<boolean> {
  const missing = missingOfPeriod(await getServerSyncScope(), periodKey)
  if (missing === null) return true
  onStart?.()
  return tryFillRecords(missing)
}
