'use client'

import { useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'

import { BossManageModal, type BossManageSource } from '../../components/organisms/BossManageModal'

/**
 * 보스 관리가 그리고 저장하는 값. 스케줄 관리 방법 · 추적 목록 · 파티 설정 · MVP 등급과 저장을 스토어에서 읽어 준 캐릭터와 묶는다. 창과
 * 페이지가 같은 자리에서 읽는다.
 *
 * @example const source = useBossManageSource(characters)
 */
export function useBossManageSource(characters: readonly BossCharacterView[]): BossManageSource {
  const { partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft } = useBossSchedulerStore()
  const { mode } = useTrackingModeStore()
  const gradeContext = useMvpGradeContext()
  return { characters, mode, gradeContext, partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft }
}

/**
 * 보스 관리 창의 배선. 보스 스케줄러와 보스 수입이 같은 창을 열어서 읽는 자리를 하나로 둔다. 창을 열 때만 붙인다. 보스 수입 페이지는 보스
 * 스케줄을 읽지 않기 때문이다
 *
 * @example {managing === null ? null : <BossManageHost ocid={managing} onClose={() => setManaging(null)} />}
 */
export function BossManageHost({ ocid, onClose }: { readonly ocid: string; readonly onClose: () => void }) {
  const { characters } = useBossSchedule()
  return <BossManageModal ocid={ocid} source={useBossManageSource(characters)} onClose={onClose} />
}
