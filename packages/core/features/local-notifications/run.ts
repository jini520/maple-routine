/**
 * 로컬 알림 재조정을 저장소 · 네이티브 포트에 잇는 곳.
 *
 * 앱을 켤 때 · 포그라운드로 돌아올 때 · 배경으로 갈 때 · 약속을 저장할 때 · 알림 스위치를 바꿀 때 · 스케줄 회차가 새
 * 데이터를 들 때 · KST 자정 · 추적 목록이나 인증 수단이 바뀔 때 · 백그라운드 태스크가 돌 때 부른다. iOS 는 로컬 알림이 울려도 앱을 깨우지 않아, 넘친 알림은
 * 이 때들에 채운다.
 */
import { focusManager, hashKey } from '@tanstack/react-query'

import {
  cancelLocalNotification,
  getExactAlarmSetting,
  hasNotificationPermission,
  scheduleLocalNotification,
} from '../../native/notifications'
import { subscribeAuthMethods } from '../../storage/api-key'
import {
  getNotificationLedger,
  setNotificationLedger,
  type NotificationLedgerEntry,
} from '../../storage/notification-ledger'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { useResetBoundaryTick } from '../query/reset-timer'
import { planReconcile } from './reconcile'
import { NOTIFICATION_KINDS } from './registry'

/**
 * 한 번 맞춘다. 권한이 없으면 계획은 빈 목록이라 원장에 있는 것을 모두 취소한다.
 *
 * 원장은 예약 · 취소가 끝난 뒤 쓴다. 중간에 죽으면 다음 재조정이 같은 id 로 한 번 더 하고, 그것은 덮어쓰기라 안전하다.
 * 실패한 예약은 원장에 안 적고, 실패한 취소는 원장에 남겨 다음에 다시 한다.
 */
export async function reconcileLocalNotifications(now: Date): Promise<void> {
  const granted = await hasNotificationPermission().catch(() => false)
  // 권한 없이 정확한 알람을 고르면 notifee 가 에러 없이 예약을 건너뛴다. 읽지 못하면 권한 없는 알람이다.
  const exact = granted ? (await getExactAlarmSetting().catch(() => 'disabled' as const)) !== 'disabled' : false
  const planned = granted
    ? (await Promise.all(NOTIFICATION_KINDS.map((kind) => kind.plan(now)))).flat().map((item) => ({ ...item, exact }))
    : []
  const ledger = await getNotificationLedger()
  const { schedule, cancel, keep } = planReconcile(planned, ledger)
  const next: NotificationLedgerEntry[] = [...keep]

  for (const entry of cancel) {
    try {
      await cancelLocalNotification(entry.id)
    } catch {
      next.push(entry)
    }
  }
  for (const { channel, data, ...entry } of schedule) {
    try {
      await scheduleLocalNotification({
        id: entry.id,
        title: entry.title,
        body: entry.body,
        scheduleAt: new Date(entry.fireAt),
        channel,
        data,
        exact,
      })
      next.push(entry)
    } catch {
      // 덮어쓰려던 옛 예약이 OS 에 남아 있을 수 있다. 원장의 옛 줄을 지켜 나중에 지목할 수 있게 한다.
      const previous = ledger.find((old) => old.id === entry.id)
      if (previous !== undefined) next.push(previous)
    }
  }
  await setNotificationLedger(next)
}

let running: Promise<void> | null = null
let again = false

/**
 * 재조정을 요청한다. 돌고 있으면 끝난 뒤 한 번 더 돈다. 둘이 겹쳐 돌면 원장을 서로 덮어 예약을 잃는다.
 *
 * @example void requestNotificationReconcile()
 */
export function requestNotificationReconcile(): Promise<void> {
  if (running !== null) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      // 실패는 삼킨다. 다음 재조정이 같은 계획으로 다시 한다.
      await reconcileLocalNotifications(new Date()).catch(() => undefined)
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

/**
 * 재조정을 다시 부르는 신호를 잇는다. 스케줄 회차나 추적 목록 쿼리가 새 데이터를 들 때 · KST 자정 · 앱이 배경으로 갈 때 · 인증 수단이 바뀔 때.
 * 회차가 바뀌면 남은 것이 바뀌고, 앱 안에서 바꾼 모드 · 직접 적은 완료는 배경으로 갈 때 그날 밤 알림에 들어간다.
 * 메이플 ID 가 비활성화되거나 풀리면, 부계정 키를 등록하거나 키가 무효가 되면 그 캐릭터의 파티 스케줄 알림을 잡거나 거둔다. 복귀는 `AppShell` 이 따로 잇는다.
 *
 * @param reconcile 부를 재조정. 테스트가 바꾼다
 * @returns 구독을 떼는 함수
 */
export function watchReconcileTriggers(reconcile: () => unknown = requestNotificationReconcile): () => void {
  const hashes = [hashKey(queryKeys.scheduleRound()), hashKey(queryKeys.trackedOcids())]
  const stopCache = queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success' && hashes.includes(event.query.queryHash)) reconcile()
  })
  const stopTick = useResetBoundaryTick.subscribe(() => reconcile())
  const stopFocus = focusManager.subscribe((focused) => {
    if (!focused) reconcile()
  })
  const stopAuth = subscribeAuthMethods(() => reconcile())
  return () => {
    stopCache()
    stopTick()
    stopFocus()
    stopAuth()
  }
}
