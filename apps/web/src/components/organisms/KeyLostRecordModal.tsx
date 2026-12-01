'use client'

import { useAccountManageOpenStore } from '@maple-routine/core/features/account-manage/open-request'
import {
  discardKeyLostMapleId,
  KEY_LOST_DISCARD_FAILED_MESSAGE,
  KEY_LOST_DISCARD_PENDING_MESSAGE,
} from '@maple-routine/core/features/server-sync/discard'
import { loadKeyRegisterTarget } from '@maple-routine/core/features/server-sync/keyless'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { KeyRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { NoticeModal } from './NoticeModal'

/**
 * 이 브라우저에 쓸 수 있는 키가 없는 부계정의 흐린 기록을 누르면 뜨는 창. 앱의 `KeyLostRecordModal` 과 같은 글 · 같은 일이다. 키를
 * 다시 등록하러 설정으로 가거나 그 계정의 기록을 이 브라우저에서만 지운다.
 *
 * @example {mapleId === null ? null : <KeyLostRecordModal mapleId={mapleId} onClose={() => setMapleId(null)} />}
 */
export function KeyLostRecordModal({ mapleId, onClose }: { readonly mapleId: string; readonly onClose: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function register(): Promise<void> {
    setBusy(true)
    const accountKey = await loadKeyRegisterTarget(mapleId).catch(() => null)
    setBusy(false)
    onClose()
    // 계정 관리는 설정에 있다. 열 계정과 키 창을 먼저 맡기고 간다.
    useAccountManageOpenStore.getState().open({ accountKey, openKeySheet: true })
    router.push('/settings')
  }

  async function discard(): Promise<void> {
    setBusy(true)
    const result = await discardKeyLostMapleId(mapleId).catch(() => 'failed' as const)
    setBusy(false)
    onClose()
    if (result === 'pending') useToastStore.getState().showError(KEY_LOST_DISCARD_PENDING_MESSAGE)
    else if (result === 'failed') useToastStore.getState().showError(KEY_LOST_DISCARD_FAILED_MESSAGE)
  }

  return (
    <NoticeModal
      icon={KeyRound}
      tone="accent"
      title="키가 없는 계정의 기록이에요"
      description="이 계정의 API 키가 없거나 유효하지 않아 합계에서 뺐어요."
      action={{ label: 'API 키 등록', onClick: () => void register(), disabled: busy }}
      secondary={{ label: '기록 삭제', onClick: () => void discard(), danger: true, busy, disabled: busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}
