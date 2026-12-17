import { getModalGatePort } from './ports'

/**
 * 떠 있는 네이티브 모달을 모두 닫고 닫힐 때까지 기다리는 함수. iOS 는 모달이 떠 있으면 앱을 다시 띄우거나
 * 알림창을 열 수 없어 그 앞에서 부른다.
 *
 * @example await closeNativeModals()
 */
export function closeNativeModals(): Promise<void> {
  return getModalGatePort().close()
}

/** `closeNativeModals` 로 닫은 모달을 다시 여는 함수. */
export function reopenNativeModals(): void {
  getModalGatePort().reopen()
}
