'use client'

import { fetchNotice } from '@maple-routine/core/server/notices'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

import { NoticeDetailModal } from '../../components/organisms/NoticeDetailModal'
import { NoticeListModal } from '../../components/organisms/NoticeListModal'
import type { DetailLookup } from './notice-detail'
import { useNoticeFeed } from './NoticeFeedProvider'

/** 열린 창. 목록과 상세 가운데 하나만 연다 */
type OpenModal =
  | { readonly kind: 'none' }
  | { readonly kind: 'list'; readonly noticeKind: NoticeKind }
  | { readonly kind: 'detail'; readonly notice: Notice; readonly lookup: DetailLookup }

export interface NoticeModalActions {
  readonly openList: (kind: NoticeKind) => void
  readonly openDetail: (notice: Notice) => void
}

const NoticeModalContext = createContext<NoticeModalActions>({ openList: () => {}, openDetail: () => {} })

/**
 * 소식의 목록 창 · 앱 공지 상세 창을 여닫는 자리. 공지 줄과 비로그인 홈이 같은 창을 연다.
 *
 * 상세 창은 목록에서 받은 공지로 먼저 열고 본문을 따로 받는다. 받는 사이에 다른 공지를 열었으면 늦게 온 본문은 버린다.
 *
 * @example <NoticeModalProvider>{children}</NoticeModalProvider>
 */
export function NoticeModalProvider({ children }: { readonly children: ReactNode }) {
  const feed = useNoticeFeed()
  const [open, setOpen] = useState<OpenModal>({ kind: 'none' })

  const close = useCallback(() => setOpen({ kind: 'none' }), [])
  const openList = useCallback((noticeKind: NoticeKind) => setOpen({ kind: 'list', noticeKind }), [])
  const openDetail = useCallback((notice: Notice) => {
    setOpen({ kind: 'detail', notice, lookup: { status: 'loading' } })
    void fetchNotice(notice.id)
      .catch((): DetailLookup => ({ status: 'failed' }))
      .then((lookup) => {
        setOpen((current) => (current.kind === 'detail' && current.notice.id === notice.id ? { ...current, lookup } : current))
      })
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
