/**
 * 설정의 MVP 등급 목록과 ID 이력 상세가 함께 읽는 상태. 두 페이지가 같은 이력을 보여야 해서 스토어에 둔다. 이력은 `save-history.ts` 가 적는다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { create } from 'zustand'

import type { MvpGradeEntry } from '../../lib/mvp/history'
import { getCharacterAccountSightings } from '../../storage/character-accounts'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import { getMvpWeeklyCheckOff, setMvpWeeklyCheckOff } from '../../storage/mvp-grade-prefs'
import { getMvpGradeHistories } from '../../storage/mvp-grades'
import { SAVE_FAILED } from '../manual-save/copy'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { loadAccountIdentities, trackedAccountIdsOf, type AccountIdentity } from './accounts'

export interface MvpGradeAccountView extends AccountIdentity {
  accountId: string
  /** 시작 날짜 오름차순 */
  history: MvpGradeEntry[]
}

interface MvpGradeSettingsState {
  /** 실패를 빈 목록으로 위장하지 않는다. 읽지 못했으면 ID 가 있는지조차 모른다 */
  status: 'idle' | 'loading' | 'ready' | 'failed'
  accounts: MvpGradeAccountView[]
  /** 저장된 값. 서버가 받은 뒤에만 바뀐다 */
  weeklyOff: boolean
  /** 눌렀는데 서버 답을 아직 못 받은 값. 화면이 `weeklyOff` 위에 덮어 그린다. 기다리는 것이 없으면 `null` */
  weeklyOffPending: boolean | null
  /** 추적 캐릭터의 ID 와 이력이 있는 ID 를 읽는다. 추적 ID 가 앞이다. */
  load: () => Promise<void>
  /**
   * `매주 등급 확인` 스위치. 저장값(`isMvpWeeklyCheckOff`)의 반대다. 누른 값은 바로 보이고, 서버가 받지 않으면 되돌리고 토스트를
   * 띄운다. 던지지 않는다.
   */
  setWeeklyCheck: (on: boolean) => Promise<void>
}

/** 스위치의 저장이 하나씩 도는 줄. 겹치면 늦게 끝난 쪽이 먼저 끝난 쪽의 저장을 덮는다 */
let weeklyCheckQueue: Promise<void> = Promise.resolve()

export const useMvpGradeSettingsStore = create<MvpGradeSettingsState>()((set, get) => ({
  status: 'idle',
  accounts: [],
  weeklyOff: false,
  weeklyOffPending: null,

  async load() {
    set({ status: 'loading' })
    try {
      const [tracked, sightings, histories, weeklyOff] = await Promise.all([
        getTrackedCharacterOcids(),
        getCharacterAccountSightings(),
        getMvpGradeHistories(),
        getMvpWeeklyCheckOff(),
      ])
      const withHistory = [...histories].filter(([, entries]) => entries.length > 0).map(([accountId]) => accountId)
      const accountIds = [...new Set([...trackedAccountIdsOf(tracked, sightings), ...withHistory])]
      const identities = await loadAccountIdentities(accountIds)
      set({
        status: 'ready',
        weeklyOff,
        accounts: accountIds.map((accountId) => ({
          accountId,
          summary: identities.get(accountId)?.summary ?? null,
          portraitUrl: identities.get(accountId)?.portraitUrl ?? null,
          history: histories.get(accountId) ?? [],
        })),
      })
    } catch {
      set({ status: 'failed', accounts: [] })
    }
  },

  setWeeklyCheck(on) {
    set({ weeklyOffPending: !on })
    const done = weeklyCheckQueue.then(async () => {
      // 누른 값은 차례가 왔을 때 읽는다. 줄에 설 때 읽으면 끄기, 켜기가 서버에 둘 다 간다.
      const target = get().weeklyOffPending
      if (target === null) return
      try {
        // 저장된 값과 같으면 보낼 것이 없다.
        if (target !== get().weeklyOff) {
          await runManualSave(SAVE_ROUTES.mvpGradeWeeklyCheck, (session) => setMvpWeeklyCheckOff(target, session))
          set({ weeklyOff: target })
        }
      } catch (error) {
        if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
      } finally {
        // 도는 사이 또 눌렀으면 그 값은 뒤에 선 요청 몫이라 남긴다.
        if (get().weeklyOffPending === target) set({ weeklyOffPending: null })
      }
    })
    weeklyCheckQueue = done
    return done
  },
}))
