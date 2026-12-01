'use client'

import { LandingBody } from '../components/templates/LandingBody'
import { useNoticeFeed } from '../features/notices/NoticeFeedProvider'
import { useNoticeModal } from './site-notice-modals'
import { useWebSession } from './web-shell'

/** 비로그인 홈. 소식은 레이아웃이 받아 둔 것을 쓰고, 소식 창과 로그인 창도 레이아웃의 창을 연다 */
export default function HomePage() {
  const feed = useNoticeFeed()
  const { openDetail, openList } = useNoticeModal()
  const { openSignIn } = useWebSession()
  return <LandingBody feed={feed} onOpenDetail={openDetail} onOpenList={openList} onSignInPress={openSignIn} />
}
