'use client'

import { fetchNotices } from '@maple-routine/core/server/notices'
import { NOTICE_KINDS, type NoticeKind } from '@maple-routine/core/types/notice'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { BANNER_NOTICE_KINDS, FEED_LIMIT, kindFeedOf, LOADING_FEED, ongoingBanners, type KindFeed, type NoticeFeed } from './notice-feed'
import type { ReleaseNoteHead } from './release-note-heads'

/** 디자인 캔버스가 받은 공지 대신 예시를 줄 때만 직접 쓴다 */
export const NoticeFeedContext = createContext<NoticeFeed>(LOADING_FEED)

const LatestReleaseNotesContext = createContext<readonly ReleaseNoteHead[]>([])

const PostedNoticeIdsContext = createContext<ReadonlySet<string>>(new Set())

/** 분류 하나를 받은 결과. 배너 분류는 끝난 글을 뺀다 */
async function receiveKind(kind: NoticeKind): Promise<KindFeed> {
  const notices = await fetchNotices(FEED_LIMIT, [kind]).catch(() => null)
  if (notices === null || !BANNER_NOTICE_KINDS.includes(kind)) return kindFeedOf(notices)
  return kindFeedOf(ongoingBanners(notices, Date.now()))
}

/**
 * 다섯 분류의 공지를 사이트를 열 때 한 번 받아 모든 페이지에 나눠 주는 자리. 레이아웃에 두어 페이지를 옮겨도 다시 받지 않는다.
 *
 * 분류마다 따로 묻는다. 분류 없이 물으면 넥슨 글이 몰린 날 앱 공지가 20건 밖으로 밀린다.
 *
 * 레이아웃이 빌드할 때 뽑은 최근 개발 노트의 버전과 날짜, 페이지로 구운 앱 공지의 id 도 함께 나눠 준다.
 *
 * @example <NoticeFeedProvider releaseNotes={latestReleaseNotes(RELEASE_NOTES)} postedNoticeIds={ids}>{children}</NoticeFeedProvider>
 */
export function NoticeFeedProvider({
  releaseNotes,
  postedNoticeIds,
  children,
}: {
  readonly releaseNotes: readonly ReleaseNoteHead[]
  readonly postedNoticeIds: readonly string[]
  readonly children: ReactNode
}) {
  const [feed, setFeed] = useState<NoticeFeed>(LOADING_FEED)
  const posted = useMemo(() => new Set(postedNoticeIds), [postedNoticeIds])

  useEffect(() => {
    let alive = true
    for (const kind of NOTICE_KINDS) {
      void receiveKind(kind).then((result) => {
        if (alive) setFeed((previous) => ({ ...previous, [kind]: result }))
      })
    }
    return () => {
      alive = false
    }
  }, [])

  return (
    <LatestReleaseNotesContext.Provider value={releaseNotes}>
      <PostedNoticeIdsContext.Provider value={posted}>
        <NoticeFeedContext.Provider value={feed}>{children}</NoticeFeedContext.Provider>
      </PostedNoticeIdsContext.Provider>
    </LatestReleaseNotesContext.Provider>
  )
}

/** 다섯 분류의 조회 결과 */
export function useNoticeFeed(): NoticeFeed {
  return useContext(NoticeFeedContext)
}

/** 최근 개발 노트의 버전과 날짜. 새 것부터다 */
export function useLatestReleaseNotes(): readonly ReleaseNoteHead[] {
  return useContext(LatestReleaseNotesContext)
}

/** 빌드할 때 페이지로 구운 앱 공지의 id. 그 공지는 상세 창이 아니라 페이지로 간다 */
export function usePostedNoticeIds(): ReadonlySet<string> {
  return useContext(PostedNoticeIdsContext)
}
