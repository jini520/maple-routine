/**
 * 캐릭터 관리 화면의 상태 한 벌. 앱의 설정 하위 페이지 · 캐릭터 설정 화면과 웹의 온보딩 창이 함께 쓰는 훅.
 *
 * 이 파일은 **조립만** 한다. 일은 셋으로 갈려 있다.
 *
 * - `useAccountRosters` · 메이플 ID 목록과 열어 본 계정의 후보. 네트워크가 전부 그쪽에 있다
 * - `useSelectionDraft` · 저장 전의 목록 순서와 대표
 * - `useKnownProfiles` · 이름·레벨·얼굴 표. 캐시와 이미 받은 후보에서 모은다
 *
 * 여기 남는 것은 **둘 이상에서 나오는 값**이다. 선택된 것과 프로필이 만나 `selectedViews` 가 되고,
 * 후보와 선택된 것이 만나 `candidates` 가 된다.
 *
 * 값 규칙은 `features/character-manage/derivations` 의 순수 함수가 갖는다. 여기서 다시 계산하면
 * 그 규칙을 테스트가 직접 못 문다.
 */
import { useMemo } from 'react'

import {
  buildSelectedCharacterViews,
  type AccountSummaryView,
  type SelectedCharacterView,
} from './derivations'
import { inactiveMapleIdsOf } from '../maple-id/inactive'
import { deactivatedBySaveOf } from './deactivation'
import { useTrackedOcids } from '../schedule-sync/use-schedule-queries'
import type { ScheduleSyncError } from '../schedule-sync/schedule-sync'
import type { CharacterPickerEntry } from '../../types'
import type { NexonCredential } from '../../types/auth'

import { useAccountRosters } from './use-account-rosters'
import { useKnownProfiles } from './use-known-profiles'
import { useSelectionDraft } from './use-selection-draft'

export interface CharacterManageController {
  // 아래 층의 머리
  accounts: AccountSummaryView[]
  /** 메이플 ID → 넥슨 계정 묶음 라벨. 보이는 넥슨 계정이 하나면 비어 있다 */
  accountGroups: Record<string, string>
  portraitByAccountId: Record<string, string | null>
  /** 고른 캐릭터가 하나도 없는 메이플 ID. 드롭다운의 줄에 `비활성화` 배지가 선다 */
  inactiveMapleIds: ReadonlySet<string>
  /** 저장하면 비활성화되는 메이플 ID. 비어 있지 않으면 저장하기 전에 묻는다 */
  deactivatedBySave: string[]
  selectedAccountId: string | null
  isAccountsLoading: boolean
  accountsError: ScheduleSyncError | null
  /** 계정 목록을 부른 자격의 종류. 빈 목록 문구를 가른다 */
  accountsCredentialType: NexonCredential['type'] | null

  // 위 층
  selectedOcids: string[]
  selectedViews: SelectedCharacterView[]
  representativeOcid: string | null

  // 아래 층
  /** 이 계정에서 아직 안 고른 후보. 고른 것은 위로 옮겨간다. */
  candidates: CharacterPickerEntry[]
  /** 이 계정에서 고를 수 있는 캐릭터 수. {전체}개 중 {표시}개 표시 의 앞자리. */
  selectableCount: number
  isRosterLoading: boolean
  rosterError: ScheduleSyncError | null

  /** 저장 활성 조건. 집합 ∪ 순서 ∪ 대표 중 하나라도 다르면 참. */
  isDirty: boolean

  selectAccount: (accountId: string) => void
  addCharacter: (ocid: string) => void
  /** 격자가 준 순서로 선택 목록을 갈아끼우는 문. 순서 변경·추가·해제가 여기로 들어온다. */
  replaceSelection: (ocids: string[]) => void
  removeCharacter: (ocid: string) => void
  /** 끌어 놓았을 때·접근성 액션일 때. 둘 다 `moveOcid` 하나를 통과한다. */
  moveCharacter: (fromIndex: number, toIndex: number) => void
  setRepresentative: (ocid: string) => void
  retryAccounts: () => void
  retryRoster: () => void
}

/** @param initialAccountId 처음 열 메이플 ID. 새 계정을 등록하고 온 화면이 넘긴다 */
export function useCharacterManage(initialAccountId: string | null = null): CharacterManageController {
  // 추적 목록의 진실은 쿼리 캐시 하나다(사본을 만들지 않는다).
  const trackedOcids = useTrackedOcids()
  const draft = useSelectionDraft(trackedOcids)
  const roster = useAccountRosters(initialAccountId)

  // 표에 있어야 하는 것은 위 층이 그리는 캐릭터와 드롭다운 행의 얼굴 둘이다. 얼굴 하나 때문에
  // 프로브를 돌리지는 않는다.
  const needed = useMemo(
    () => [
      ...draft.selectedOcids,
      ...roster.accounts.map((account) => account.representative.ocid),
    ],
    [draft.selectedOcids, roster.accounts],
  )
  const { knownProfiles, unavailableOcids } = useKnownProfiles({
    ocids: needed,
    fallbackEntries: roster.loadedEntries,
  })

  const selectedViews = useMemo(
    () => buildSelectedCharacterViews(draft.selectedOcids, knownProfiles, unavailableOcids),
    [draft.selectedOcids, knownProfiles, unavailableOcids],
  )

  const candidates = useMemo(() => {
    const chosen = new Set(draft.selectedOcids)
    return roster.selectable.filter((entry) => !chosen.has(entry.ocid))
  }, [roster.selectable, draft.selectedOcids])

  const portraitByAccountId = useMemo(
    () =>
      Object.fromEntries(
        roster.accounts.map((account) => [
          account.accountId,
          knownProfiles.get(account.representative.ocid)?.imageUrl ?? null,
        ]),
      ),
    [roster.accounts, knownProfiles],
  )

  const { inactiveMapleIds, deactivatedBySave } = useMemo(() => {
    // 둘 다 읽기 전에는 고른 캐릭터나 그 메이플 ID 를 몰라 모든 줄이 비활성화로 보인다.
    if (trackedOcids === null || roster.mapleIdByOcid.size === 0) return { inactiveMapleIds: new Set<string>(), deactivatedBySave: [] }
    const ownerOf = (ocid: string): string | null => roster.mapleIdByOcid.get(ocid) ?? null
    return {
      inactiveMapleIds: inactiveMapleIdsOf(draft.selectedOcids, ownerOf, roster.accounts.map((account) => account.accountId)),
      deactivatedBySave: deactivatedBySaveOf(trackedOcids, draft.selectedOcids, ownerOf),
    }
  }, [trackedOcids, roster.mapleIdByOcid, roster.accounts, draft.selectedOcids])

  return {
    accounts: roster.accounts,
    accountGroups: roster.accountGroups,
    portraitByAccountId,
    inactiveMapleIds,
    deactivatedBySave,
    selectedAccountId: roster.selectedAccountId,
    isAccountsLoading: roster.isAccountsLoading,
    accountsError: roster.accountsError,
    accountsCredentialType: roster.accountsCredentialType,
    selectedOcids: draft.selectedOcids,
    selectedViews,
    representativeOcid: draft.representativeOcid,
    candidates,
    selectableCount: roster.selectable.length,
    isRosterLoading: roster.isRosterLoading,
    rosterError: roster.rosterError,
    isDirty: draft.isDirty,
    selectAccount: roster.selectAccount,
    addCharacter: draft.addCharacter,
    replaceSelection: draft.replaceSelection,
    removeCharacter: draft.removeCharacter,
    moveCharacter: draft.moveCharacter,
    setRepresentative: draft.setRepresentative,
    retryAccounts: roster.retryAccounts,
    retryRoster: roster.retryRoster,
  }
}
