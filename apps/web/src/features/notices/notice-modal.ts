/**
 * 소식 창의 상태. 목록 창 · 앱 공지 상세 창 · 개발 노트 창 가운데 하나만 열린다.
 *
 * 상세 창은 목록에서 받은 공지로 먼저 열리고 본문은 뒤에 따로 온다. 그사이 창을 닫거나 다른 공지를 열 수 있어, 온 본문을 지금 창에
 * 넣을지 이 파일이 가린다.
 */
import type { Notice, NoticeKind, NoticeLookup } from '@maple-routine/core/types/notice'

import type { DetailLookup } from './notice-detail'

export type NoticeModalState =
  | { readonly kind: 'none' }
  | { readonly kind: 'list'; readonly noticeKind: NoticeKind }
  | { readonly kind: 'detail'; readonly notice: Notice; readonly lookup: DetailLookup }
  | { readonly kind: 'releaseNotes'; readonly version: string | null }

export const CLOSED_NOTICE_MODAL: NoticeModalState = { kind: 'none' }

/** 공지 하나의 상세 창을 연 상태. 본문은 받는 중이다 */
export function openedDetail(notice: Notice): NoticeModalState {
  return { kind: 'detail', notice, lookup: { status: 'loading' } }
}

/**
 * 받은 본문을 넣은 상태. 그 공지의 상세 창이 아직 열려 있을 때만 넣고, 아니면 지금 상태 그대로다.
 *
 * @param noticeId 본문을 물은 공지
 * @example setState((current) => withDetailLookup(current, notice.id, lookup))
 */
export function withDetailLookup(state: NoticeModalState, noticeId: string, lookup: NoticeLookup): NoticeModalState {
  if (state.kind !== 'detail' || state.notice.id !== noticeId) return state
  return { ...state, lookup }
}
