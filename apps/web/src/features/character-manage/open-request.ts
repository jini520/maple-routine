/**
 * 새 계정을 등록한 뒤 메이플 ID 를 고른 채 여는 캐릭터 관리 창. 넥슨 연동은 `/auth/nexon` 에서 끝나 설정 페이지로 돌아온 뒤에 창이 서므로,
 * 요청을 두면 설정 페이지가 창을 열고 닫을 때 비운다.
 *
 * @example useCharacterManageOpenStore.getState().open(mapleId)
 */
import { create } from 'zustand'

interface CharacterManageOpenState {
  /** 고르개에 골라 둘 메이플 ID. 맡긴 것이 없으면 `null` */
  readonly mapleId: string | null
  readonly open: (mapleId: string) => void
  readonly clear: () => void
}

export const useCharacterManageOpenStore = create<CharacterManageOpenState>((set) => ({
  mapleId: null,
  open: (mapleId) => set({ mapleId }),
  clear: () => set({ mapleId: null }),
}))
