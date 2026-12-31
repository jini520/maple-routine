/**
 * RN `Modal` 이 지금 떠도 되는지를 정하는 문. 앱을 다시 띄우기 직전에 모두 닫고, 혼자 서야 하는 모달이 뜨는 동안 나머지를 내린다.
 *
 * iOS 는 모달이 떠 있는 채 다시 띄우면 그 뷰 컨트롤러가 내용 없이 남아 다시 띄운 앱의 터치를 모두 막는다. 창이 떠 있는 동안 다른 창을
 * 띄우지도 못하고, 먼저 뜬 창이 닫힌 뒤에도 못 띄운 창을 다시 띄우지 않는다. 다른 창을 띄운 창에게 닫으라고 하면 위의 창만 닫히고 그 창은
 * 내용 없이 남아서, 모달 안에서 연 모달부터 차례로 닫는다.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Platform } from 'react-native'

/** 닫혔다는 알림을 기다리는 상한. 알림이 끝내 오지 않아도 다시 띄우기와 혼자 서는 모달이 막히지 않게 하는 값 */
export const NATIVE_MODAL_CLOSE_CAP_MS = 1500

/** 모달 하나의 표. `order` 는 처음 그린 차례라, 모달 안에서 연 모달이 그 모달보다 크다 */
interface ModalToken {
  readonly order: number
}

let open = true
let drawn = 0
const listeners = new Set<() => void>()
/** 그려졌는데 iOS 가 아직 닫았다고 알리지 않은 모달 */
const presented = new Set<ModalToken>()
const waiters = new Set<() => void>()
/** 혼자 서야 하는 모달. 다른 모달이 닫히기를 기다리는 것도 든다 */
const alone = new Set<ModalToken>()
/** 다른 모달이 닫혔다는 알림을 상한까지 기다렸는가 */
let waitedForOthers = false
let othersTimer: ReturnType<typeof setTimeout> | null = null

function emit(): void {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function release(token: ModalToken): void {
  if (!presented.delete(token)) return
  if (!nativeModalsOpen()) emit()
  if (presented.size > 0) return
  for (const done of [...waiters]) done()
}

function othersPresented(): boolean {
  return [...presented].some((token) => !alone.has(token))
}

function standAlone(token: ModalToken): void {
  alone.add(token)
  if (alone.size === 1) {
    othersTimer = setTimeout(() => {
      waitedForOthers = true
      emit()
    }, NATIVE_MODAL_CLOSE_CAP_MS)
  }
  emit()
}

function stopStandingAlone(token: ModalToken): void {
  if (!alone.delete(token) || alone.size > 0) return
  if (othersTimer !== null) clearTimeout(othersTimer)
  othersTimer = null
  waitedForOthers = false
  emit()
}

/** 모달이 지금 떠도 되는지. 다시 띄우기 직전과, 혼자 서는 모달이 있는 동안 거짓이 된다 */
export function nativeModalsOpen(): boolean {
  return open && alone.size === 0
}

/** 닫을 차례를 기다리는지. iOS 에서 그 안에서 연 모달이 아직 닫히지 않은 모달이다 */
function waitsForInner(token: ModalToken): boolean {
  if (Platform.OS !== 'ios' || waitedForOthers || !presented.has(token)) return false
  return [...presented].some((other) => !alone.has(other) && other.order > token.order)
}

/** 혼자 서는 모달이 지금 떠도 되는지. 등록되기 전에는 거짓이라 같은 커밋에 그려진 다른 모달과 함께 뜨지 않는다 */
function mayStandAlone(token: ModalToken): boolean {
  return open && alone.has(token) && (Platform.OS !== 'ios' || waitedForOthers || !othersPresented())
}

/**
 * RN `Modal` 하나를 이 문에 잇는 훅. 돌려준 두 값을 그대로 RN `Modal` 에 넘긴다.
 *
 * @param shown 그 모달을 지금 그리는가. 그리지 않는 모달은 닫기를 기다리게 하지 않는다
 * @param standsAlone 다른 모달을 모두 내리고 혼자 서는가
 * @example const gate = useNativeModalGate(splashDone, props.alone)
 */
export function useNativeModalGate(shown: boolean, standsAlone = false): { visible: boolean; onDismiss: () => void } {
  const [token] = useState<ModalToken>(() => ({ order: (drawn += 1) }))
  const visible = useSyncExternalStore(subscribe, () =>
    standsAlone ? mayStandAlone(token) : nativeModalsOpen() || waitsForInner(token),
  )

  const forget = useCallback(() => release(token), [token])

  useEffect(() => {
    if (!standsAlone) return
    standAlone(token)
    return () => stopStandingAlone(token)
  }, [standsAlone, token])

  useEffect(() => {
    // 닫는 중에는 새로 세지 않는다. 내려갔다는 알림이 풀 몫이다.
    if (!shown) forget()
    else if (visible) presented.add(token)
  }, [shown, visible, forget, token])

  useEffect(() => forget, [forget])

  return { visible, onDismiss: forget }
}

/**
 * 떠 있는 RN `Modal` 을 안쪽부터 모두 내리고, iOS 가 다 닫았다고 알릴 때까지 기다리는 함수. 다시 띄우기 바로 앞에서 부른다.
 *
 * 안드로이드는 기다리지 않는다. 그쪽 모달은 다시 시작과 함께 사라지고 닫혔다는 알림도 오지 않는다.
 */
export function closeNativeModals(): Promise<void> {
  open = false
  emit()
  if (Platform.OS !== 'ios' || presented.size === 0) return Promise.resolve()
  return new Promise<void>((resolve) => {
    const done = (): void => {
      clearTimeout(timer)
      waiters.delete(done)
      resolve()
    }
    const timer = setTimeout(done, NATIVE_MODAL_CLOSE_CAP_MS)
    waiters.add(done)
  })
}

/** 다시 띄우기가 실패해 화면을 되돌릴 때 모달을 다시 그리게 하는 함수. 안 부르면 그 뒤로 어떤 모달도 뜨지 않는다 */
export function reopenNativeModals(): void {
  open = true
  emit()
}

/** 테스트 전용. 문을 열고 센 모달을 비운다. */
export function __resetNativeModalGateForTest(): void {
  open = true
  presented.clear()
  waiters.clear()
  alone.clear()
  if (othersTimer !== null) clearTimeout(othersTimer)
  othersTimer = null
  waitedForOthers = false
}
