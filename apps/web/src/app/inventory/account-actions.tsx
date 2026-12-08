'use client'

import { resolveDisplayRepresentative } from '@maple-routine/core/features/character-manage/derivations'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { CharacterFace } from '../../components/molecules/CharacterFace'
import { CHARACTER_MANAGE_HASH, CHARACTER_MANAGE_HREF } from '../../navigation/settings-links'

/** 얼굴 원의 지름. 상단 바의 다크 모드 · 설정 원(`size-9`)과 같아야 세 칸이 한 줄로 읽힌다 */
const FACE_PX = 36

/**
 * 로그인했을 때 상단 바 오른쪽 끝의 대표 캐릭터 얼굴. 캐릭터 관리 창으로 간다.
 *
 * 얼굴은 앱의 대표 캐릭터이고 정하지 않았으면 캐릭터 관리의 첫 캐릭터다. 원에 맞춰 그리고 머리만 원 밖으로 낸다. 설정 페이지에서 누르면 주소의 꼬리만
 * 바뀌는데, 앱 라우터의 꼬리 이동은 `hashchange` 를 내지 않아 꼬리를 읽는 설정 페이지가 창을 열지 못한다. 그래서 그때는 꼬리를 직접 쓴다.
 *
 * @example <WebTopBar … accountActions={<AccountActions />} />
 */
export function AccountActions() {
  const pathname = usePathname()
  const trackedOcids = useTrackedOcids()
  const profiles = useCharacterProfiles()
  const stored = useCharacterSelectionStore((state) => state.representativeOcid)
  const ocid = resolveDisplayRepresentative(trackedOcids ?? [], stored)
  const profile = ocid === null ? undefined : profiles[ocid]

  return (
    <Link
      href={CHARACTER_MANAGE_HREF}
      aria-label="캐릭터 관리"
      onClick={(event) => {
        if (pathname !== '/settings/app') return
        event.preventDefault()
        window.location.hash = CHARACTER_MANAGE_HASH
      }}
      className="block size-9 shrink-0 rounded-full bg-panel hover:bg-field"
    >
      <CharacterFace imageUrl={profile?.imageUrl ?? null} name={profile?.name ?? ''} size={FACE_PX} overFrame />
    </Link>
  )
}
