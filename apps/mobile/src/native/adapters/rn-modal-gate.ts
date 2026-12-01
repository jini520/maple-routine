import type { ModalGatePort } from '@maple-routine/core/native/ports'

import { closeNativeModals, reopenNativeModals } from '../../lib/native-modal-gate'

/** `ModalGatePort` 의 RN 구현. 어느 모달이 떠 있는지는 화면 쪽 `lib/native-modal-gate.ts` 가 든다. */
export const rnModalGatePort: ModalGatePort = {
  close: closeNativeModals,
  reopen: reopenNativeModals,
}
