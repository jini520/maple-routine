'use client'

import { resolveDisplayRepresentative } from '@maple-routine/core/features/character-manage/derivations'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterProfiles, useTrackedOcids } from '@maple-routine/core/features/schedule-sync/use-schedule-queries'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { InventoryButton } from '../../components/atoms/InventoryButton'
import { CharacterFace } from '../../components/molecules/CharacterFace'
import { useInventoryWindowStore } from '../../features/inventory/window-store'
import { CHARACTER_MANAGE_HASH, CHARACTER_MANAGE_HREF } from '../../navigation/settings-links'

/**
 * 로그인했을 때 상단 바 오른쪽의 두 단추. 인벤토리 창을 여닫는 가방과, 캐릭터 관리 창으로 가는 대표 캐릭터 얼굴이다.
 *
 * 얼굴은 앱의 대표 캐릭터이고 정하지 않았으면 캐릭터 관리의 첫 캐릭터다. 머리를 원 밖으로 그린다. 설정 페이지에서 누르면 주소의 꼬리만
 * 바뀌는데, 앱 라우터의 꼬리 이동은 `hashchange` 를 내지 않아 꼬리를 읽는 설정 페이지가 창을 열지 못한다. 그래서 그때는 꼬리를 직접 쓴다.
 *
 * @example <WebTopBar … accountActions={<AccountActions />} />
 */
export function AccountActions() {
  const open = useInventoryWindowStore((state) => state.open)
  const toggle = useInventoryWindowStore((state) => state.toggle)
  const pathname = usePathname()
  const trackedOcids = useTrackedOcids()
  const profiles = useCharacterProfiles()
  const stored = useCharacterSelectionStore((state) => state.representativeOcid)
  const ocid = resolveDisplayRepresentative(trackedOcids ?? [], stored)
  const profile = ocid === null ? undefined : profiles[ocid]

  return (
    <>
      <InventoryButton open={open} onPress={toggle} />
      <Link
        href={CHARACTER_MANAGE_HREF}
        aria-label="캐릭터 관리"
        onClick={(event) => {
          if (pathname !== '/settings/app') return
          event.preventDefault()
          window.location.hash = CHARACTER_MANAGE_HASH
        }}
        className="relative block h-9 w-11 shrink-0 rounded-full bg-panel hover:bg-field"
      >
        <span className="absolute -top-0.5 left-0.5">
          <CharacterFace imageUrl={profile?.imageUrl ?? null} name={profile?.name ?? ''} size={40} overFrame />
        </span>
      </Link>
    </>
  )
}
