/**
 * 기록을 쓰거나 스케줄 회차가 넥슨에서 받으면 동기화를 깨운다. 네트워크가 되면 입력 직후에 올라가고 거절도 곧바로 온다. 회차가 받을
 * 때마다 서버 기록도 받아, 새로고침 한 번에 넥슨 데이터와 다른 기기의 기록이 함께 최신이 된다.
 *
 * 잇달아 깨우면 모아서 한 번 돈다. 앱을 켜면 스케줄 회차 · 자동 기록 · 강화 수집이 저마다 끝날 때 깨워서, 그때마다 돌면 바뀐 것이 없는
 * 받기가 여러 번 나간다. 앱이 뒤로 가면 타이머가 멈추므로 모으던 것을 바로 돌린다.
 *
 * 웹은 기록을 쓴 알림을 모으지 않는다. 탭을 닫으면 페이지가 곧바로 사라져, 모으던 기록이 다음에 웹을 열 때까지 올라가지 않는다.
 *
 * 판을 올리는 저장 함수는 판 알림으로, 판이 없는 저장 함수와 Preferences 기록은 `noteRecordsWritten` 으로 알린다. 한 저장이 여러 판을
 * 올려도 같은 작업 안의 알림은 한 번으로 모은다. 동기화가 화면을 다시 읽으려고 올린 판은 깨우지 않는다(`wake-guard.ts`).
 */
import { currentAppState, onAppStateChange } from '../../native/app-state'
import { subscribeBossDropRecordsRevision } from '../../storage/boss-drops'
import { subscribeBossProfitRecordsRevision } from '../../storage/boss-profit'
import { subscribeEnhancementTotalsRevision } from '../../storage/enhancement-totals'
import { subscribeIncomeRecordsRevision } from '../../storage/income'
import { subscribeInventoryItemsRevision } from '../../storage/inventory'
import { subscribeRecordsWritten } from '../../storage/server-sync-queue'
import { subscribeSpendRecordsRevision } from '../../storage/spend'
import { subscribeScheduleRoundReceived } from '../schedule-sync/schedule-query'
import { isServerSyncRecent, kickServerSync } from './kick'
import { isServerSyncWakeSilenced } from './wake-guard'

/** 앞 동기화가 시작한 지 이만큼 지나지 않았으면 모은다 */
const RECENT_MS = 10_000
/** 모으는 동안 이만큼 깨움이 없으면 돈다 */
const QUIET_MS = 3_000
/** 깨움이 이어져도 모으기 시작한 지 이만큼이면 돈다 */
const LONGEST_MS = 15_000

/** 기록을 쓴 알림 */
const WRITE_SUBSCRIPTIONS: readonly ((listener: () => void) => () => void)[] = [
  subscribeBossProfitRecordsRevision,
  subscribeBossDropRecordsRevision,
  subscribeIncomeRecordsRevision,
  subscribeSpendRecordsRevision,
  subscribeInventoryItemsRevision,
  subscribeEnhancementTotalsRevision,
  subscribeRecordsWritten,
]

/**
 * 쓰기 알림과 회차의 받음 알림을 구독한다. 셸이 앱이 준비된 뒤 한 번 부른다. 준비 전의 쓰기는 준비될 때의 동기화가 올린다.
 *
 * @param options.gatherWrites `false` 면 기록을 쓴 알림은 모으지 않고 바로 돌림. 회차의 알림은 그대로 모음. 웹 셸이 줌
 * @returns 구독을 전부 떼는 함수
 * @example startServerSyncAfterWrites({ gatherWrites: false })
 */
export function startServerSyncAfterWrites(options: { gatherWrites?: boolean } = {}): () => void {
  const gatherWrites = options.gatherWrites ?? true
  let scheduled = false
  /** 같은 작업 안의 알림 가운데 모으지 않을 쓰기가 있었는지 */
  let runNow = false
  let stopped = false
  let quiet: ReturnType<typeof setTimeout> | null = null
  let longest: ReturnType<typeof setTimeout> | null = null
  const stopGathering = (): void => {
    if (quiet !== null) clearTimeout(quiet)
    if (longest !== null) clearTimeout(longest)
    quiet = null
    longest = null
  }
  const run = (): void => {
    stopGathering()
    void kickServerSync()
  }
  const runOrGather = (): void => {
    if ((longest === null && !isServerSyncRecent(RECENT_MS)) || currentAppState() === 'background') return run()
    if (quiet !== null) clearTimeout(quiet)
    quiet = setTimeout(run, QUIET_MS)
    longest ??= setTimeout(run, LONGEST_MS)
  }
  const wake = (isWrite: boolean): void => {
    if (isServerSyncWakeSilenced()) return
    if (isWrite && !gatherWrites) runNow = true
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      const now = runNow
      runNow = false
      if (stopped) return
      if (now) run()
      else runOrGather()
    })
  }
  const stops = [
    ...WRITE_SUBSCRIPTIONS.map((subscribe) => subscribe(() => wake(true))),
    subscribeScheduleRoundReceived(() => wake(false)),
    onAppStateChange((next) => {
      if (next === 'background' && longest !== null) run()
    }),
  ]
  return () => {
    stopped = true
    stopGathering()
    for (const stop of stops) stop()
  }
}
