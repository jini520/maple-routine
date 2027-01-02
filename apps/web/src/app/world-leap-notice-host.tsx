'use client'

import { useWorldLeapStore } from '@maple-routine/core/features/character-manage/world-leap-store'
import { confirmWorldLeap } from '@maple-routine/core/features/schedule-sync/save-tracked'
import { useState } from 'react'

import { WorldLeapNoticeModal } from '../components/organisms/WorldLeapNoticeModal'

/**
 * 셸이 세우는 월드 이전 안내 창의 자리. 동기화나 캐릭터 관리의 조회가 월드를 옮긴 것으로 보이는 캐릭터를 짚으면 보던 페이지 위에 선다.
 *
 * 서버가 저장을 받지 않으면 `confirmWorldLeap` 이 토스트로 알리고 창은 남는다.
 *
 * @example {isReady ? <WorldLeapNoticeHost /> : null}
 */
export function WorldLeapNoticeHost() {
  const notices = useWorldLeapStore((state) => state.notices)
  const dismiss = useWorldLeapStore((state) => state.dismiss)
  const [saving, setSaving] = useState(false)

  const confirm = async () => {
    setSaving(true)
    try {
      await confirmWorldLeap()
    } finally {
      setSaving(false)
    }
  }

  return notices.length === 0 ? null : (
    <WorldLeapNoticeModal notices={notices} busy={saving} onConfirm={() => void confirm()} onClose={dismiss} />
  )
}
