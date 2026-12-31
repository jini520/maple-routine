import { create } from 'zustand'

import type { WindowPoint } from './window-place'

interface InventoryWindowState {
  readonly open: boolean
  readonly collapsed: boolean
  /** 끌어 옮긴 자리. 옮기기 전이면 `null` 이고 창은 오른쪽 아래에 붙는다 */
  readonly moved: WindowPoint | null
  /** 가계부의 떠 있는 ＋ 가 서 있어 가방 단추가 그 위로 올라가 있다 */
  readonly raised: boolean
  /** 폭 1024 미만의 인벤토리 페이지가 설 칸(`InventoryPageSlot`). 그 페이지에 있는 동안만 있다 */
  readonly pageSlot: HTMLElement | null
  /** 떠 있는 가방 단추. 열려 있으면 닫고, 닫혀 있으면 펼친 채 연다 */
  readonly toggle: () => void
  /** 펼친 채 연다. 열려 있으면 접힘만 푼다 */
  readonly show: () => void
  readonly close: () => void
  readonly setCollapsed: (collapsed: boolean) => void
  readonly moveTo: (point: WindowPoint) => void
  readonly setRaised: (raised: boolean) => void
  readonly setPageSlot: (pageSlot: HTMLElement | null) => void
  /** 로그아웃. 닫고 처음 자리로 돌린다 */
  readonly reset: () => void
}

/**
 * 인벤토리가 열렸는지와, 떠 있는 창이 접혔는지 · 옮긴 자리. 페이지 밖의 셸(`WebShell`)이 창을 세워 페이지를 옮겨도 그대로다. 브라우저에는
 * 남기지 않아 새로 고치면 처음 자리다.
 *
 * @example const open = useInventoryWindowStore((state) => state.open)
 */
export const useInventoryWindowStore = create<InventoryWindowState>((set) => ({
  open: false,
  collapsed: false,
  moved: null,
  raised: false,
  pageSlot: null,
  // 가방을 누른 것은 칸을 보려는 것이라 접어 둔 창도 펼쳐 연다.
  toggle: () => set((state) => (state.open ? { open: false } : { open: true, collapsed: false })),
  show: () => set({ open: true, collapsed: false }),
  close: () => set({ open: false }),
  setCollapsed: (collapsed) => set({ collapsed }),
  moveTo: (moved) => set({ moved }),
  setRaised: (raised) => set({ raised }),
  setPageSlot: (pageSlot) => set({ pageSlot }),
  reset: () => set({ open: false, collapsed: false, moved: null }),
}))
