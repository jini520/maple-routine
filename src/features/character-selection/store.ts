/**
 * 페이지마다 고른 캐릭터와 대표 표식을 드는 스토어.
 *
 * 고른 캐릭터는 컨텐츠 스케줄러와 보스 스케줄러가 칸을 하나씩 갖는다. 관리 화면은 그 스케줄러 위에 열렸을 때 같은 칸을 쓴다.
 * 컨텐츠와 보스가 칸을 나눠 갖는 것은 옆 하위로 옮기는 것도 페이지를 떠나는 것이라 캐릭터를 넘기지 않기 때문이다. 저장하지
 * 않으므로 앱을 다시 켜면 첫 캐릭터다. 화면은 `useCharacterSelection` 으로 읽고 쓴다.
 *
 * 대표 표식은 앱 전체에 하나다. today 가 화면 상태로 사본을 들면 캐릭터 관리에서 대표를 바꿔도 당기기 전까지 옛 캐릭터를
 * 그린다.
 *
 * 목록은 여기 없다. 고를 수 있는 것은 화면마다 다르다.
 */

import { create } from 'zustand'

import {
  clearRepresentativeCharacter,
  getRepresentativeCharacter,
  removeLegacyLastSelectedCharacter,
  setRepresentativeCharacter,
} from '../../storage/character-selection'

/** 고른 캐릭터를 따로 드는 페이지. 컨텐츠 스케줄러와 보스 스케줄러다. */
export type SelectionPage = 'content' | 'boss'

const NO_SELECTION: Readonly<Record<SelectionPage, string | null>> = { content: null, boss: null }

export interface CharacterSelectionStore {
  /** 페이지마다 고른 캐릭터. 그 페이지에서 고른 적이 없으면 `null` 이고 화면은 첫 캐릭터를 보인다. */
  selectedOcidByPage: Readonly<Record<SelectionPage, string | null>>
  /**
   * 저장된 대표 ocid. 미지정이면 `null` 이고, 목록의 첫 번째(임시 대표)는 여기 담지 않는다.
   *
   * `null` 만으로는 미지정과 아직 안 읽음이 안 갈린다. 그것은 `isRepresentativeHydrated` 가 가른다.
   */
  representativeOcid: string | null
  /** 대표 표식을 저장소에서 읽었거나 사용자가 썼는가. 참이면 `hydrate()` 가 대표를 다시 읽지 않는다. */
  isRepresentativeHydrated: boolean
  /**
   * 저장된 대표를 메모리로 올리는 적재. 부팅 예열과 스케줄러 훅이 부른다.
   *
   * **이미 읽었으면 저장소를 읽지 않는다.** 화면마다 진입할 때 이 문을 지나는데, 매번 읽어서 덮으면 늦게 도착한 읽기가 방금
   * 바꾼 대표를 되돌린다.
   *
   * 대표 표식을 못 읽으면 삼키고 안 읽음으로 남긴다. 추적 목록 적재가 이것을 기다리므로 던지면 목록까지 함께 실패한다.
   */
  hydrate(): Promise<void>
  /** 그 페이지의 칸에 고른 캐릭터를 두는 자리. 메모리에만 둔다. */
  select(page: SelectionPage, ocid: string): void
  /** 그 페이지의 칸을 비우는 자리. 스케줄러 화면이 언마운트될 때 부른다. */
  clearSelection(page: SelectionPage): void
  /**
   * 대표를 쓰는 자리. 메모리를 먼저 바꾸고 저장소 쓰기를 기다린다. `null` 이면 저장된 대표를 지운다.
   *
   * 추적 목록 저장 **뒤에** 불러야 한다. 목록 저장이 새 목록에 없는 대표를 지운다.
   */
  setRepresentative(ocid: string | null): Promise<void>
  /**
   * 대표를 저장소에서 다시 읽어 메모리를 덮는 자리. 저장소 함수가 대표를 옮긴 뒤(월드 이전 확인)에
   * 부른다. 못 읽으면 든 값을 그대로 둔다.
   */
  reloadRepresentative(): Promise<void>
  /** 고른 캐릭터와 대표를 비우고 저장된 대표를 지우는 자리. 새로 로그인할 때 쓴다. */
  forget(): Promise<void>
}

/** 못 읽으면 `undefined`. 미지정(`null`)과 가르기 위해서다. */
async function readRepresentative(): Promise<string | null | undefined> {
  try {
    return await getRepresentativeCharacter()
  } catch {
    return undefined
  }
}

export const useCharacterSelectionStore = create<CharacterSelectionStore>()((set, get) => ({
  selectedOcidByPage: NO_SELECTION,
  representativeOcid: null,
  isRepresentativeHydrated: false,

  async hydrate() {
    if (get().isRepresentativeHydrated) return
    const representative = await readRepresentative()
    // 기다리는 동안 사용자가 대표를 썼으면 그 값이 이긴다(저장소는 과거, 쓴 값은 현재다).
    if (representative !== undefined && !get().isRepresentativeHydrated) {
      set({ representativeOcid: representative, isRepresentativeHydrated: true })
    }
  },

  select(page, ocid) {
    set((state) => ({ selectedOcidByPage: { ...state.selectedOcidByPage, [page]: ocid } }))
  },

  clearSelection(page) {
    set((state) => ({ selectedOcidByPage: { ...state.selectedOcidByPage, [page]: null } }))
  },

  async setRepresentative(ocid) {
    set({ representativeOcid: ocid, isRepresentativeHydrated: true })
    await (ocid === null ? clearRepresentativeCharacter() : setRepresentativeCharacter(ocid))
  },

  async reloadRepresentative() {
    const representative = await readRepresentative()
    if (representative === undefined) return
    set({ representativeOcid: representative, isRepresentativeHydrated: true })
  },

  async forget() {
    // 비운 것이 곧 읽은 값이다. 하이드레이션이 저장소를 다시 읽지 않게 표시한다.
    set({ selectedOcidByPage: NO_SELECTION, representativeOcid: null, isRepresentativeHydrated: true })
    await clearRepresentativeCharacter()
  },
}))

/** 옛 설치본이 저장해 둔 고른 캐릭터를 지우는 함수. 앱을 켤 때 셸이 부른다. 못 지우면 다음에 켤 때 다시 지운다. */
export async function removeLegacySelection(): Promise<void> {
  await removeLegacyLastSelectedCharacter().catch(() => undefined)
}
