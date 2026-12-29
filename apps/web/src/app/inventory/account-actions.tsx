'use client'

import { resolveDisplayRepresentative } from '@maple-routine/core/features/character-manage/derivations'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'

import { CharacterFace } from '../../components/molecules/CharacterFace'
import { openCharacterManage } from '../../features/session/character-manage-window'

/** 얼굴 원의 지름. 상단 바의 다크 모드 · 설정 원(`size-9`)과 같아야 세 칸이 한 줄로 읽힌다 */
const FACE_PX = 36

/**
 * 로그인했을 때 상단 바 오른쪽 끝의 대표 캐릭터 얼굴. 보던 페이지 위에 캐릭터 관리 창을 연다.
 *
 * 얼굴은 앱의 대표 캐릭터이고 정하지 않았으면 캐릭터 관리의 첫 캐릭터다. 원에 맞춰 그리고 머리만 원 밖으로 낸다.
 *
 * @example <WebTopBar … accountActions={<AccountActions />} />
 */
export function AccountActions() {
  const trackedOcids = useTrackedOcids()
  const profiles = useCharacterProfiles()
  const stored = useCharacterSelectionStore((state) => state.representativeOcid)
  const ocid = resolveDisplayRepresentative(trackedOcids ?? [], stored)
  const profile = ocid === null ? undefined : profiles[ocid]

  return (
    <button type="button" aria-label="캐릭터 관리" onClick={openCharacterManage} className="block size-9 shrink-0 rounded-full">
      <CharacterFace imageUrl={profile?.imageUrl ?? null} name={profile?.name ?? ''} size={FACE_PX} overFrame />
    </button>
  )
}
