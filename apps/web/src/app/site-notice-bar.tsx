'use client'

import { pickBannerNotice } from '@maple-routine/core/features/notice/pick-banner-notice'
import { fetchMaspi, type MaspiResponse } from '@maple-routine/core/server/market'
import { useEffect, useState } from 'react'

import { WebNoticeBar } from '../components/organisms/WebNoticeBar'
import { useNoticeFeed } from '../features/notices/NoticeFeedProvider'
import { useNoticeModal } from '../features/notices/NoticeModalProvider'

/**
 * 모든 페이지의 공지 줄. MASPI 는 사이트를 열 때 한 번 받고, 공지는 레이아웃이 받아 둔 앱 공지에서 가장 최근 것을 고른다.
 *
 * 웹에는 `다시 보지 않기` 가 없어 닫은 공지 목록을 비워서 고른다.
 */
export function SiteNoticeBar() {
  const feed = useNoticeFeed()
  const { openDetail } = useNoticeModal()
  const [maspi, setMaspi] = useState<MaspiResponse | null>(null)

  useEffect(() => {
    let alive = true
    void fetchMaspi(null).then((result) => {
      if (alive && result?.kind === 'ok') setMaspi(result.body)
    })
    return () => {
      alive = false
    }
  }, [])

  const notice = feed.app.status === 'ready' ? pickBannerNotice(feed.app.notices, []) : null
  return <WebNoticeBar maspi={maspi} notice={notice} onNoticePress={openDetail} />
}
