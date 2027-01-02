'use client'

import { fetchNotice } from '@maple-routine/core/server/notices'
import type { Notice, NoticeKind, NoticeLookup } from '@maple-routine/core/types/notice'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import { NoticeDetailModal } from '../components/organisms/NoticeDetailModal'
import { NoticeListModal } from '../components/organisms/NoticeListModal'
import { CLOSED_NOTICE_MODAL, openedDetail, withDetailLookup, type NoticeModalState } from '../features/notices/notice-modal'
import { useNoticeFeed } from '../features/notices/NoticeFeedProvider'

export interface NoticeModalActions {
  readonly openList: (kind: NoticeKind) => void
  readonly openDetail: (notice: Notice) => void
}

const NoticeModalContext = createContext<NoticeModalActions>({ openList: () => {}, openDetail: () => {} })

/**
 * 소식의 목록 창 · 앱 공지 상세 창을 여닫는 자리. 공지 줄 · 비로그인 홈 · 더보기 · NOTICE 페이지가 같은 창을 연다. 상세 창은 빌드 뒤에
 * 올라와 페이지가 없는 앱 공지만 연다.
 *
 * @example <NoticeModalProvider>{children}</NoticeModalProvider>
 */
export function NoticeModalProvider({ children }: { readonly children: ReactNode }) {
  const feed = useNoticeFeed()
  const [open, setOpen] = useState<NoticeModalState>(CLOSED_NOTICE_MODAL)

  const close = useCallback(() => setOpen(CLOSED_NOTICE_MODAL), [])
  const openList = useCallback((noticeKind: NoticeKind) => setOpen({ kind: 'list', noticeKind }), [])
  const openDetail = useCallback((notice: Notice) => {
    setOpen(openedDetail(notice))
    void fetchNotice(notice.id)
      .catch((): NoticeLookup => ({ status: 'failed' }))
      .then((lookup) => setOpen((current) => withDetailLookup(current, notice.id, lookup)))
  }, [])
  const actions = useMemo(() => ({ openList, openDetail }), [openList, openDetail])

  return (
    <NoticeModalContext.Provider value={actions}>
      {children}
      {open.kind === 'list' ? (
        <NoticeListModal kind={open.noticeKind} feed={feed[open.noticeKind]} onOpenDetail={openDetail} onClose={close} />
      ) : null}
      {open.kind === 'detail' ? <NoticeDetailModal notice={open.notice} lookup={open.lookup} onClose={close} /> : null}
    </NoticeModalContext.Provider>
  )
}

/** 소식 창을 여는 함수 */
export function useNoticeModal(): NoticeModalActions {
  return useContext(NoticeModalContext)
}
