/**
 * 월드를 옮긴 것으로 보이는 캐릭터들을 사용자가 답할 때까지 들고 있는 스토어.
 *
 * 판정은 동기화와 캐릭터 관리의 로스터 조회에서 나고, 모달은 앱의 `AppNavigation` 과 웹의 셸이 그린다.
 */
import { create } from 'zustand'

import { removeTrackedCharacter, replaceTrackedCharacter } from '../../storage/character-selection'
import { setManualTrackedContent } from '../../storage/manual-tracked-content'
import { linkWorldLeap } from '../boss-profit/world-leap-link'
import { useCharacterSelectionStore } from '../character-selection/store'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave } from '../manual-save/run'
import type { ManualSeed } from '../tracking-mode/seed'
import type { WorldLeapNotice } from './world-leap'

interface WorldLeapState {
  /** 모달 하나에 함께 설 캐릭터들. 비면 모달이 서지 않는다 */
  notices: readonly WorldLeapNotice[]
  /** 이 실행 동안 다시 묻지 않을 옛 ocid. 기기에 남기지 않아 앱을 다시 켜면 또 묻는다 */
  dismissedOcids: ReadonlySet<string>
  /**
   * 방금 저장한 저장 한 번이 정리한 ocid 들. `to` 가 ocid 면 바꾼 것이고 `null` 이면 목록에서 뺀 것이다.
   *
   * 캐릭터 관리의 초안(`useSelectionDraft`)이 구독한다. 따라가지 않으면 편집하던 초안이 옛 ocid 를 든 채 남아 저장할 때 되살아난다.
   */
  resolved: readonly { from: string; to: string | null }[]
}

interface WorldLeapStore extends WorldLeapState {
  /** 판정이 짚은 캐릭터를 들인다. 이미 섰거나 닫은 캐릭터면 아무 일도 하지 않는다 */
  noticeWorldLeap: (notice: WorldLeapNotice) => void
  /** 모달 닫기. 선 캐릭터를 모두 이 실행 동안 다시 묻지 않는다 */
  dismiss: () => void
  /** 물을 것과 닫은 기록을 모두 비운다. 로그아웃이 부른다 */
  reset: () => void
  /**
   * 주 버튼의 저장. 캐릭터마다 추적 목록의 ocid 를 바꾸거나 빼고 두 ocid 를 이어, 받은 수동 목록과 함께 한 요청으로 보낸다. 서버가
   * 받지 않으면 던지고 아무것도 바뀌지 않는다. 기록은 여기서 옮기지 않는다.
   *
   * 화면은 `confirmWorldLeap` 을 부른다. 넥슨에서 읽는 일을 여기 두면 모듈이 순환한다(`schedule-sync` → `character-roster` → 이 파일).
   *
   * @param notices 저장할 캐릭터. 저장하는 동안 모달에 더해진 캐릭터는 여기에 없어 모달에 남는다
   * @param seeds 수동 모드에서 옮겨간 캐릭터에 채울 목록
   * @returns 바뀐 추적 목록. 바뀐 것이 없으면 `null`
   */
  confirm: (notices: readonly WorldLeapNotice[], seeds?: readonly ManualSeed[]) => Promise<string[] | null>
}

const INITIAL: WorldLeapState = { notices: [], dismissedOcids: new Set(), resolved: [] }

const ocidsOf = (notices: readonly WorldLeapNotice[]): string[] => notices.map((notice) => notice.from.ocid)

export const useWorldLeapStore = create<WorldLeapStore>((set, get) => ({
  ...INITIAL,

  noticeWorldLeap: (notice) => {
    const { notices, dismissedOcids } = get()
    if (dismissedOcids.has(notice.from.ocid) || ocidsOf(notices).includes(notice.from.ocid)) return
    set({ notices: [...notices, notice] })
  },

  dismiss: () =>
    set(({ notices, dismissedOcids }) => ({ notices: [], dismissedOcids: new Set([...dismissedOcids, ...ocidsOf(notices)]) })),

  reset: () => set(INITIAL),

  confirm: async (notices, seeds = []) => {
    const saved = await runManualSave(SAVE_ROUTES.characterWorldLeap, async (session) => {
      let tracked: string[] | null = null
      for (const { kind, from, to } of notices) {
        const changed =
          kind === 'confirmed'
            ? await replaceTrackedCharacter(from.ocid, to.ocid, session)
            : await removeTrackedCharacter(from.ocid, session)
        tracked = changed ?? tracked
        await linkWorldLeap(from.ocid, to.ocid, new Date(), session)
      }
      for (const seed of seeds) await setManualTrackedContent(seed.ocid, seed.items, session)
      return tracked
    })
    // 대표를 옮길지는 저장소가 정했다. 따라오지 않으면 today 가 목록에 없는 옛 ocid 를 대표로 든다.
    if (saved !== null) await useCharacterSelectionStore.getState().reloadRepresentative()

    // 같은 회차에 흐르던 판정이 뒤늦게 와도 다시 서지 않게 닫은 기록에도 넣는다.
    const settled = ocidsOf(notices)
    set((state) => ({
      notices: state.notices.filter((notice) => !settled.includes(notice.from.ocid)),
      dismissedOcids: new Set([...state.dismissedOcids, ...settled]),
      resolved: notices.map(({ kind, from, to }) => ({ from: from.ocid, to: kind === 'confirmed' ? to.ocid : null })),
    }))
    return saved
  },
}))
