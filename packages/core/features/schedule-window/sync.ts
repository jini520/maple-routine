/**
 * 창 동기화의 **한 문**. 화면은 이것만 부른다.
 *
 * 순서가 계약이다. **창을 채운다 → 기록을 굳힌다 → 리프 중복을 정리한다 → 날짜를 캔다.** 없는 기록은
 * 날짜를 캘 수 없고, 없는 관측으로는 기록을 만들 수 없다. 리프 중복 정리는 방금 쓴 새 기록의 짝을 봐야 해서
 * 굳힌 뒤이고, 지울 기록의 날짜를 캐지 않으려고 캐기 앞이다.
 *
 * 기록을 쓰는 걸음은 창이 닿는 주의 기록을 서버에서 다 받은 기기만 한다. 받지 않은 주에 쓰면 서버에 이미 있는 처치를 다시 적고, 그
 * 주에 이 기기가 쓴 줄만 남아 합계가 모자라 보인다.
 *
 * 지출 기록용 호출은 나중에 이 안에 수집기 하나를 더 붙이는 일이 된다. 창을 도는 규칙
 * (원장·게이트·중복 방지)은 `fillScheduleWindow` 가 이미 들고 있다.
 */
import { weeksBetween } from '../../lib/record-scope'
import { getKstDateKeyDaysAgo } from '../../lib/scheduler/reset-clock'
import { resolveDefeatDates } from '../boss-profit/defeat-dates'
import { moveWorldLeapRecords } from '../boss-profit/world-leap-moves'
import { cleanUpWorldLeapDuplicates } from '../boss-profit/world-leap-records'
import { tryFillRecords } from '../server-sync/fill'
import { recordBossProfitFromWindow, windowFloorDateKey } from './records'
import { fillScheduleWindow, type ScheduleWindowPlan, type WindowProgress } from './window'

/**
 * 지금 도는 회차. 겹쳐 부르는 쪽이 이것을 나눠 쓴다.
 *
 * 창은 화면을 안 막으려고 뒤에서 도는데, 그 사이에 과거 기간을 열면 그 화면도 창을 부른다.
 * 그때 같은 날짜가 두 번 나가면 안 된다.
 */
let inFlight: Promise<void> | null = null

/**
 * 이 캐릭터들의 창을 채우고 그 결과를 기록·날짜로 반영한다.
 *
 * **던지지 않는다.** 못 채운 날짜는 원장에 안 남아 다음 회차가 다시 온다. 부르는 쪽은 이 결과가
 * 아니라 저장소를 다시 읽어 화면을 그린다.
 *
 * 겹쳐 부르면 **같은 회차를 나눠 쓴다.** 두 화면이 같은 순간에 부를 수 있고, 그때 같은 날짜가 두
 * 번 나가면 안 된다.
 */
export async function syncScheduleWindow(
  ocids: readonly string[],
  now: Date,
  onProgress?: WindowProgress,
  plan?: ScheduleWindowPlan,
): Promise<void> {
  if (inFlight !== null) {
    return inFlight
  }
  inFlight = runSyncScheduleWindow(ocids, now, onProgress, plan).finally(() => {
    inFlight = null
  })
  return inFlight
}

/**
 * 걸음은 **서로를 죽이지 않는다.**
 *
 * 한 try 로 묶으면 채우기가 던진 순간 굳히기와 캐기가 통째로 안 돈다. 그러면 원장은 다 찼는데
 * 기록이 하나도 없는 상태가 되고, 화면은 그것을 실패로 그린다. 셋은 원장을 사이에 두고 이어질
 * 뿐 서로의 성공을 필요로 하지 않는다. 채우기가 실패해도 **이미 원장에 있는 것으로** 기록을
 * 굳힐 수 있다.
 */
async function runSyncScheduleWindow(
  ocids: readonly string[],
  now: Date,
  onProgress?: WindowProgress,
  plan?: ScheduleWindowPlan,
): Promise<void> {
  const [received] = await Promise.all([
    receiveWindowRecords(now),
    fillScheduleWindow(ocids, now, onProgress, plan).catch(() => undefined),
  ])
  if (!received) return
  await recordBossProfitFromWindow(ocids, now).catch(() => undefined)
  await cleanUpWorldLeapDuplicates(now).catch(() => undefined)
  await moveWorldLeapRecords().catch(() => undefined)
  await resolveDefeatDates(ocids, now).catch(() => undefined)
}

/** 창이 닿는 주의 기록을 다 받았는지. 받지 않은 주는 여기서 받는다. */
async function receiveWindowRecords(now: Date): Promise<boolean> {
  const weeks = weeksBetween(await windowFloorDateKey(now), getKstDateKeyDaysAgo(now, 0))
  return tryFillRecords({ weeks, whole: [] })
}
