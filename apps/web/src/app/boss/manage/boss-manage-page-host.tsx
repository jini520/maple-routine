'use client'

import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useState } from 'react'

import { useWebSession } from '../../web-shell'
import { BossManagePage } from '../boss-manage-host'

/** `/boss/manage` 의 배선. 처음에는 추적 차례의 첫 캐릭터를 고르고, 고른 캐릭터는 이 페이지만 든다 */
function BossManagePageContent() {
  const { error, refresh } = useBossSchedule()
  const [chosen, setChosen] = useState<string | null>(null)
  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })
  return <BossManagePage chosen={chosen} onChoose={setChosen} />
}

/** 보스 관리 페이지. 로그인을 마친 뒤에만 그린다 */
export function BossManagePageHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <BossManagePageContent /> : null
}
