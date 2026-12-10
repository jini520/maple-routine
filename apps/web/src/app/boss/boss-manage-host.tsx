'use client'

import { useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'

import { BossManageModal } from '../../components/organisms/BossManageModal'

/**
 * 보스 관리 창의 배선. 창이 쓰는 캐릭터 · 스케줄 관리 방법 · 추적 목록 · 파티 설정 · MVP 등급과 저장을 스토어 · 쿼리에서 읽어 넘긴다.
 * 보스 스케줄러와 보스 수입이 같은 창을 열어서 읽는 자리를 하나로 둔다. 창을 열 때만 붙인다. 보스 수입 페이지는 보스 스케줄을 읽지 않기 때문이다
 *
 * @example {managing === null ? null : <BossManageHost ocid={managing} onClose={() => setManaging(null)} />}
 */
export function BossManageHost({ ocid, onClose }: { readonly ocid: string; readonly onClose: () => void }) {
  const { characters } = useBossSchedule()
  const { partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft } = useBossSchedulerStore()
  const { mode } = useTrackingModeStore()
  const gradeContext = useMvpGradeContext()
  return (
    <BossManageModal
      ocid={ocid}
      source={{ characters, mode, gradeContext, partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft }}
      onClose={onClose}
    />
  )
}
