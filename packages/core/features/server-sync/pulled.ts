/**
 * 이번 실행에서 서버의 기록을 끝까지 받았나. 서버 값이 있어야 답이 나오는 물음(업데이트 뒤 기록 시작일 창)이 이것을 기다린다. 받기 전에
 * 물으면 다른 기기에서 이미 고른 사람에게도 묻고, 그 답이 서버 값을 덮는다.
 */
import { create } from 'zustand'

export interface ServerPullState {
  /** `hasMore` 가 꺼질 때까지 받은 받기가 이번 실행에 한 번이라도 있었다 */
  pulledToEnd: boolean
}

export const useServerPullStore = create<ServerPullState>()(() => ({ pulledToEnd: false }))

export function markServerPulledToEnd(): void {
  if (!useServerPullStore.getState().pulledToEnd) useServerPullStore.setState({ pulledToEnd: true })
}
