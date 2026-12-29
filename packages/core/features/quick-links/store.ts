import { create } from 'zustand'

import { getQuickLinks, setQuickLinks } from '../../storage/quick-links'
import type { QuickLinksConfig } from '../../types/quick-links'
import { SAVE_FAILED } from '../manual-save/copy'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { DEFAULT_QUICK_LINKS, parseQuickLinks } from './config'

export interface QuickLinksStore {
  config: QuickLinksConfig
  restoreFromStorage(): Promise<void>
  /**
   * 편집 시트의 `적용`. 서버가 받은 뒤에 위젯이 바뀐다. 받지 않으면 실패 문구를 띄우고 던진다. 다른 기기 때문에 거절된 저장은 문구
   * 없이 던진다.
   */
  save(config: QuickLinksConfig): Promise<void>
}

export const useQuickLinksStore = create<QuickLinksStore>()((set) => ({
  config: DEFAULT_QUICK_LINKS,

  async restoreFromStorage() {
    set({ config: parseQuickLinks(await getQuickLinks()) ?? DEFAULT_QUICK_LINKS })
  },

  async save(config: QuickLinksConfig) {
    try {
      await runManualSave(SAVE_ROUTES.todayQuickLinks, (session) => setQuickLinks(config, session))
    } catch (error) {
      if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
      throw error
    }
    set({ config })
  },
}))
