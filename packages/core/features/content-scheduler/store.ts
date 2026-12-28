/**
 * 컨텐츠 스케줄러의 화면 상태. 넥슨에서 받은 값은 여기 없다. 그것은 쿼리 캐시가 들고 `useContentSchedule` 이 뷰로
 * 만든다. 여기 남는 것은 기기에만 있는 값(수동 추적)과 화면이 고른 것(탭)뿐이다.
 */
import { create } from 'zustand'

import { isGuildContent } from '../../lib/scheduler/content-category'
import { findContent } from '../../lib/scheduler/contents'
import type { CachedCharacterBasicEntry } from '../../storage/character-basic-cache'
import {
  getManualTrackedContent,
  setManualTrackedContent,
  type ManualTrackedItem,
} from '../../storage/manual-tracked-content'
import type { SaveSession } from '../../storage/save-session'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave } from '../manual-save/run'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { readTrackedOcidsSync } from '../schedule-sync/read-schedule'
import { useTrackingModeStore } from '../tracking-mode/store'
import {
  applyContentManageDraft,
  applySharedManageDraft,
  isContentTracked,
  type ContentManageDraft,
  type SharedManageDraft,
} from './manage-draft'

export type { ContentCharacterView } from './views'

// 스케줄러 화면과 관리 페이지가 함께 쓰는 탭 식별자. 두 화면이 각자 선언하면 그 복제가 각자
// 판단해도 된다 처럼 보인다.
export type ContentTab = 'daily' | 'weekly' | 'shared'

export interface ContentSchedulerState {
  // 수동 모드에서 캐릭터별 추적 항목(멤버십). 값 필드는 여기 두지 않고 표시 시점에 캐시의
  // 동기화 값 또는 템플릿에서 조회한다.
  manualTrackedByOcid: Record<string, ManualTrackedItem[]>
  // 화면 로컬 state 가 아니라 스토어가 소유한다. 관리 페이지가 같은 값을 읽어 보던 탭 그대로 열린다. 컨텐츠 스케줄러를
  // 떠나면 화면이 `resetView` 로 돌린다. 영속화하지 않는다.
  activeTab: ContentTab
  /**
   * 공유 탭이 보여 주는 메이플 ID. `null` 이면 지금 고른 캐릭터의 메이플 ID 로 연다. 고른 캐릭터와 따로 든다. 별칭을 골라도
   * 일일 · 주간 탭으로 돌아갔을 때 보던 캐릭터가 바뀌면 안 된다. 탭처럼 저장하지 않는다.
   */
  selectedMapleId: string | null
}

export interface ContentSchedulerStore extends ContentSchedulerState {
  /** 추적 캐릭터의 기기 값을 읽는다. 수동 모드에서만 멤버십을 읽는다. 자동 모드는 등록 여부로 목록을 정한다. */
  loadLocal(ocids: readonly string[]): Promise<void>
  /** 캐시의 추적 목록으로 `loadLocal`. 설정이 모드를 바꾼 뒤 부른다. */
  reloadLocal(): Promise<void>
  /**
   * 컨텐츠 관리의 초안을 한 번에 저장하는 함수. 쓰기 알림은 끝날 때 한 번이다. 실패하면 던진다.
   *
   * 길드에 가입하지 않은 캐릭터의 길드 컨텐츠는 새로 켜지 않고 나머지만 저장한다.
   *
   * @param shared 공유 탭에서도 바꾼 것이 있을 때의 그 초안과 그 메이플 ID 의 추적 캐릭터. 주면 같은 요청으로 가서 함께 남음
   */
  saveManualContentDraft(ocid: string, draft: ContentManageDraft, shared?: { ocids: readonly string[]; draft: SharedManageDraft }): Promise<void>
  // 보스 수익의 setTab 과 달리 동기다. 그쪽은 탭이 바뀌면 기간을 다시 불러와야 하지만 여기 탭은
  // 이미 받아 둔 데이터를 갈라 보여줄 뿐이라 네트워크가 없다.
  setActiveTab(tab: ContentTab): void
  setSelectedMapleId(mapleId: string): void
  /** 탭과 공유 탭의 메이플 ID 를 처음 값으로 돌리는 자리. 컨텐츠 스케줄러 화면이 언마운트될 때 부른다. */
  resetView(): void
  /**
   * 공유 탭의 초안을 그 메이플 ID 의 추적 캐릭터 모두에 저장하는 함수. 쓰기 알림은 끝날 때 한 번이다. 실패하면 던진다.
   *
   * @param ocids 그 메이플 ID 의 추적 캐릭터. 넘기지 않은 캐릭터의 목록은 읽지도 쓰지도 않는다
   */
  saveManualSharedDraft(ocids: readonly string[], draft: SharedManageDraft): Promise<void>
}

const initialState: ContentSchedulerState = {
  manualTrackedByOcid: {},
  activeTab: 'daily',
  selectedMapleId: null,
}

export const useContentSchedulerStore = create<ContentSchedulerStore>()((set, get) => ({
  ...initialState,

  async loadLocal(ocids) {
    if (useTrackingModeStore.getState().mode !== 'manual') {
      set({ manualTrackedByOcid: {} })
      return
    }
    const manualTrackedByOcid = Object.fromEntries(
      await Promise.all(ocids.map(async (ocid) => [ocid, await getManualTrackedContent(ocid)] as const)),
    )
    set({ manualTrackedByOcid })
  },

  reloadLocal() {
    return get().loadLocal(readTrackedOcidsSync() ?? [])
  },

  setActiveTab(tab) {
    set({ activeTab: tab })
  },

  setSelectedMapleId(mapleId) {
    set({ selectedMapleId: mapleId })
  },

  resetView() {
    set({ activeTab: initialState.activeTab, selectedMapleId: initialState.selectedMapleId })
  },

  async saveManualSharedDraft(ocids, draft) {
    const saved = await runManualSave(SAVE_ROUTES.contentSchedulerManage, (session) => writeSharedDraft(ocids, draft, session))
    // 화면의 값은 서버가 받은 뒤에 바꾼다.
    set((state) => ({ manualTrackedByOcid: { ...state.manualTrackedByOcid, ...saved } }))
  },

  async saveManualContentDraft(ocid, draft, shared) {
    const saved = await runManualSave(SAVE_ROUTES.contentSchedulerManage, async (session) => {
      const character = { [ocid]: await writeCharacterDraft(ocid, draft, session) }
      // 그 캐릭터가 공유 탭의 캐릭터에도 들면 방금 쓴 목록에 얹는다. 읽기가 이 저장이 모아 둔 값을 먼저 읽는다.
      return shared === undefined ? character : { ...character, ...(await writeSharedDraft(shared.ocids, shared.draft, session)) }
    })
    set((state) => ({ manualTrackedByOcid: { ...state.manualTrackedByOcid, ...saved } }))
  },
}))

/**
 * 캐릭터 탭의 초안을 저장소의 지금 배열에 얹어 한 번 쓰는 함수. 받기가 넣은 항목을 덮지 않는다. 값 필드는 저장하지 않고, 종류는
 * 화면이 탭으로 정해 넘긴다. 선택할 수 없는 항목은 여기서 막는다. 화면에서만 막으면 다른 호출 경로가 샌다.
 *
 * @returns 쓴 목록
 */
async function writeCharacterDraft(ocid: string, draft: ContentManageDraft, session: SaveSession | undefined): Promise<ManualTrackedItem[]> {
  // 길드 콘텐츠는 길드에 가입한 캐릭터만 진행할 수 있다. guildName이 null일 때만
  // 막는다. undefined는 "미가입"이 아니라 "모름"이라 잠그면 안 된다(같은 이유로 기본 정보가 없어도 통과).
  const guildName = queryClient.getQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid))?.profile.guildName
  const current = await getManualTrackedContent(ocid, session)
  // 이미 추적 중인 길드 콘텐츠는 그대로 둔다. 길드를 나가도 끌 수 있어야 한다.
  const allowed: ContentManageDraft =
    guildName === null
      ? {
          daily: withoutGuildAdds(draft.daily, current, 'daily'),
          weekly: withoutGuildAdds(draft.weekly, current, 'weekly'),
        }
      : draft
  const next = applyContentManageDraft(current, allowed)
  await setManualTrackedContent(ocid, next, session)
  return next
}

/**
 * 공유 탭의 초안을 그 캐릭터들의 지금 배열에 얹어 쓰는 함수. 공유 컨텐츠에는 길드 컨텐츠가 없어 잠글 것이 없다.
 *
 * @returns ocid 마다 쓴 목록
 */
async function writeSharedDraft(
  ocids: readonly string[],
  draft: SharedManageDraft,
  session: SaveSession | undefined,
): Promise<Record<string, ManualTrackedItem[]>> {
  const saved: Record<string, ManualTrackedItem[]> = {}
  for (const ocid of ocids) {
    const next = applySharedManageDraft(await getManualTrackedContent(ocid, session), draft)
    await setManualTrackedContent(ocid, next, session)
    saved[ocid] = next
  }
  return saved
}

/** 새로 켜는 길드 콘텐츠를 뺀 초안 한 종류. */
function withoutGuildAdds(
  draft: ContentManageDraft['daily'],
  current: readonly ManualTrackedItem[],
  kind: 'daily' | 'weekly',
): ContentManageDraft['daily'] {
  return Object.fromEntries(
    Object.entries(draft).filter(
      ([contentKey, tracked]) =>
        tracked !== true || isContentTracked(current, kind, contentKey) || !isGuildContent(findContent(contentKey)),
    ),
  )
}
