/**
 * 이 기기에 쓸 수 있는 키가 없는 부계정의 흐린 기록을 누르면 뜨는 모달. 키를 다시 등록하거나 그 계정의 기록을 이 기기에서만 지운다.
 *
 * @example
 * {keyLostMapleId !== null && <KeyLostRecordModal mapleId={keyLostMapleId} onClose={() => setKeyLostMapleId(null)} />}
 *
 * @see docs/foundation/server-sync.md `키 없는 부계정의 기록`
 */
import { useState } from 'react'

import { KeyRoundIcon } from '../components/atoms'
import { NoticeModal } from '../components/organisms/NoticeModal/NoticeModal'
import { useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import {
  discardKeyLostMapleId,
  KEY_LOST_DISCARD_FAILED_MESSAGE,
  KEY_LOST_DISCARD_PENDING_MESSAGE,
} from '@maple-routine/core/features/server-sync/discard'
import { loadKeyRegisterTarget } from '@maple-routine/core/features/server-sync/keyless'
import { useToastStore } from '@maple-routine/core/features/toast/store'

export function KeyLostRecordModal(props: { mapleId: string; onClose: () => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)

  async function register(): Promise<void> {
    setBusy(true)
    const accountKey = await loadKeyRegisterTarget(props.mapleId).catch(() => null)
    setBusy(false)
    props.onClose()
    useAccountManageOpenStore.getState().open({ accountKey, openKeySheet: true })
  }

  async function discard(): Promise<void> {
    setBusy(true)
    const result = await discardKeyLostMapleId(props.mapleId).catch(() => 'failed' as const)
    setBusy(false)
    props.onClose()
    if (result === 'pending') useToastStore.getState().showError(KEY_LOST_DISCARD_PENDING_MESSAGE)
    else if (result === 'failed') useToastStore.getState().showError(KEY_LOST_DISCARD_FAILED_MESSAGE)
  }

  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="primary"
      title="키가 없는 계정의 기록이에요"
      description="이 계정의 API 키가 없거나 유효하지 않아 합계에서 뺐어요."
      action={{ label: 'API 키 등록', onPress: () => void register(), disabled: busy }}
      secondaryAction={{ label: '기록 삭제', onPress: () => void discard(), danger: true, busy, disabled: busy }}
      onClose={props.onClose}
      closeDisabled={busy}
      testId="key-lost-record-modal"
    />
  )
}
