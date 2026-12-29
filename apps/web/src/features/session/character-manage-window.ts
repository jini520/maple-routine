/**
 * 캐릭터 관리 창이 열려 있는가. 상단 바 얼굴 · 설정의 캐릭터 관리 행 · 스케줄러와 보스 수입의 캐릭터 선택 단추 · 조회 불가 안내가 같은
 * 창 하나를 보던 페이지 위에 연다. 설정 페이지로 옮겨 가면 보던 페이지를 떠나, 저장한 뒤 그 페이지로 돌아가야 바뀐 캐릭터가 보인다.
 */
import { create } from 'zustand'

interface CharacterManageWindowState {
  readonly open: boolean
  /** 고르개에 골라 둘 메이플 ID. 새 계정을 등록하고 왔을 때만 있다 */
  readonly mapleId: string | null
  show(mapleId?: string): void
  close(): void
}

export const useCharacterManageWindow = create<CharacterManageWindowState>()((set) => ({
  open: false,
  mapleId: null,
  show: (mapleId) => set({ open: true, mapleId: mapleId ?? null }),
  close: () => set({ open: false, mapleId: null }),
}))

/**
 * 보던 페이지 위에 캐릭터 관리 창을 여는 함수
 *
 * @example <button type="button" onClick={openCharacterManage}>캐릭터 선택하기</button>
 */
export function openCharacterManage(): void {
  useCharacterManageWindow.getState().show()
}
