/**
 * today 공유 컨텐츠 위젯에서 고른 메이플 ID 를 드는 스토어.
 *
 * today 에 있는 동안만 남는다. 페이지를 떠났다 들어오거나 앱을 다시 켜면 첫 메이플 ID 다. 그래서 저장하지 않고, today 화면이
 * 언마운트될 때 `reset` 으로 비운다.
 */
import { create } from 'zustand'

import { removeTodaySharedMapleId } from '../../storage/today-shared-maple-id'

export interface TodaySharedMapleIdStore {
  /** 고른 메이플 ID. 고른 적이 없으면 `null` */
  mapleId: string | null
  select(mapleId: string): void
  reset(): void
}

export const useTodaySharedMapleIdStore = create<TodaySharedMapleIdStore>()((set) => ({
  mapleId: null,

  select(mapleId: string) {
    set({ mapleId })
  },

  reset() {
    set({ mapleId: null })
  },
}))

/** 옛 설치본이 저장해 둔 메이플 ID 를 지우는 함수. 앱을 켤 때 셸이 부른다. 못 지우면 다음에 켤 때 다시 지운다. */
export async function removeLegacySharedMapleId(): Promise<void> {
  await removeTodaySharedMapleId().catch(() => undefined)
}
