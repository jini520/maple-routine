import { create } from 'zustand'

import { getFigureMotions, setFigureMotions } from '../../storage/figure-motions'
import type { FigureMotion } from '../../types/figure-motion'
import { SAVE_FAILED } from '../manual-save/copy'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { parseFigureMotions } from './config'

export interface FigureMotionStore {
  /** 캐릭터마다 고른 값. 고르지 않은 캐릭터는 없다 */
  motions: Readonly<Record<string, FigureMotion>>
  restoreFromStorage(): Promise<void>
  /**
   * 시트의 `적용`. 서버가 받은 뒤에 위젯이 바뀐다. 받지 않으면 실패 문구를 띄우고 던진다. 다른 기기 때문에 거절된 저장은 문구 없이
   * 던진다.
   */
  save(ocid: string, motion: FigureMotion): Promise<void>
}

export const useFigureMotionStore = create<FigureMotionStore>()((set, get) => ({
  motions: {},

  async restoreFromStorage() {
    set({ motions: parseFigureMotions(await getFigureMotions()) })
  },

  async save(ocid: string, motion: FigureMotion) {
    const motions = { ...get().motions, [ocid]: motion }
    try {
      await runManualSave(SAVE_ROUTES.todayFigureMotion, (session) => setFigureMotions(motions, session))
    } catch (error) {
      if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
      throw error
    }
    set({ motions })
  },
}))
