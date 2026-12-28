/**
 * 기록 시작일 스토어. 화면이 시작일로 막는 자리(가계부 · 통계의 가장 이른 날)가 읽는 값과, 업데이트한 기기에 한 번 묻는 창을 든다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { create } from 'zustand'

import { bumpBossDropRecordsRevision } from '../../storage/boss-drops'
import { bumpBossProfitRecordsRevision } from '../../storage/boss-profit'
import { getDataStartDate, setDataStartDate } from '../../storage/data-start-date'
import { bumpEnhancementTotalsRevision } from '../../storage/enhancement-totals'
import { redigDefeatDatesAfterEarlierStart } from '../boss-profit/defeat-dates'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useServerPullStore } from '../server-sync/pulled'

export interface DataStartDateStore {
  /** 기록 시작일(KST `YYYY-MM-DD`). 없으면 18개월 하한부터 받고 아무것도 숨기지 않는다 */
  startDateKey: string | null
  /** 업데이트한 기기에 묻는 창이 서 있다 */
  asking: boolean
  /** 부팅 · 받기 뒤에 저장된 값을 다시 읽는다. */
  restoreFromStorage(): Promise<void>
  /**
   * 업데이트한 기기에 물을지 정한다. 이번 실행에서 서버의 기록을 끝까지 받은 뒤 값이 없을 때만 묻는다. 서버 값을 받기 전에 물으면 다른
   * 기기에서 이미 고른 사람에게도 창이 뜨고 그 답이 서버 값을 덮는다.
   */
  evaluateAsk(): Promise<void>
  /**
   * 고른 날을 적고 창을 닫는다. 앞당기면 옛 시작 주 목요일로 적힌 처치일을 다시 캐게 한다. 서버가 받지 않으면 던지고 창은 그대로다.
   * 다른 기기 때문에 거절된 저장만 묻는 창을 닫고 던진다.
   */
  apply(startDateKey: string, now: Date): Promise<void>
}

export const useDataStartDateStore = create<DataStartDateStore>()((set, get) => {
  /** 값을 바꾸고, 바뀌었으면 기록 판을 올린다. 숨기기는 화면이 읽을 때만 걸어서 이미 열린 화면은 판이 올라야 다시 읽는다. */
  function setStartDateKey(startDateKey: string | null, asking?: boolean): void {
    const changed = get().startDateKey !== startDateKey
    set(asking === undefined ? { startDateKey } : { startDateKey, asking })
    if (!changed) return
    bumpBossProfitRecordsRevision()
    bumpBossDropRecordsRevision()
    bumpEnhancementTotalsRevision()
  }

  return {
    startDateKey: null,
    asking: false,

    async restoreFromStorage() {
      setStartDateKey(await getDataStartDate().catch(() => null))
    },

    async evaluateAsk() {
      if (!useServerPullStore.getState().pulledToEnd) return
      const startDateKey = await getDataStartDate().catch(() => null)
      setStartDateKey(startDateKey, startDateKey === null)
    },

    async apply(startDateKey, now) {
      const previous = await getDataStartDate().catch(() => null)
      try {
        // 시작일과 처치일 비우기는 한 요청으로 가서 함께 남는다. 시작일만 남으면 옛 목요일로 적힌 처치일이 다시 캐이지 않는다.
        await runManualSave(SAVE_ROUTES.settingsDataStartDate, async (session) => {
          await setDataStartDate(startDateKey, session)
          if (previous !== null && startDateKey < previous) {
            await redigDefeatDatesAfterEarlierStart(previous, startDateKey, now, session)
          }
        })
      } catch (error) {
        // 다시 눌러도 같은 답이라 묻는 창을 열어 두어도 저장할 수 없다. 받은 뒤의 값으로 다시 잰다.
        if (isSaveRejected(error)) set({ asking: false })
        throw error
      }
      setStartDateKey(startDateKey, false)
    },
  }
})
