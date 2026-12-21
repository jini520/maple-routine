/**
 * 로그인 창이 열려 있는가. 상단 바의 `로그인` · 자물쇠 묶음 · 홈의 `로그인하고 시작하기` · 주소 막기가 같은 창 하나를 연다.
 *
 * 창의 단계(로그인 · API 키 경고 · API 키 입력)는 창 안에서 든다. 닫았다 다시 열면 로그인부터 보인다. 좁은 폭에서 연 로그인 페이지가
 * 방문 기록을 더했으면 닫을 때 걷는다.
 */
import { create } from 'zustand'

import { releasePageEntry } from '../../navigation/back-closes-page'

interface SignInWindowState {
  readonly open: boolean
  show(): void
  close(): void
}

export const useSignInWindow = create<SignInWindowState>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  close: () => {
    releasePageEntry()
    set({ open: false })
  },
}))
