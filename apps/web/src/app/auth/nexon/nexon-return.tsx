'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { NexonFinishingWindow } from '../../../components/organisms/SignInWindow'
import { LandingBody } from '../../../components/templates/LandingBody'
import { finishNexonReturn } from '../../../features/auth/nexon-redirect'
import { useNoticeFeed } from '../../../features/notices/NoticeFeedProvider'
import { useNoticeModal } from '../../site-notice-modals'
import { useWebSession } from '../../web-shell'

/**
 * 넥슨에서 돌아온 탭의 화면. 비로그인 홈 위에 마무리 창을 세우고, 세션을 받은 뒤 갈 주소로 옮긴다.
 *
 * 저장된 로그인을 읽은 뒤에 마무리한다. 그 전에는 게임 데이터와 기기 변환이 끝나지 않아 받은 로그인으로 할 일이 없다. 마무리는 한 번만
 * 한다. 주소의 `receipt` 와 탭의 짝은 한 번 읽으면 지워지기 때문이다.
 */
export function NexonReturnPage() {
  const feed = useNoticeFeed()
  const { openDetail, openList } = useNoticeModal()
  const { access, openSignIn } = useWebSession()
  const router = useRouter()
  const started = useRef(false)

  useEffect(() => {
    if (access === 'unknown' || started.current) return
    started.current = true
    void finishNexonReturn().then((to) => router.replace(to))
  }, [access, router])

  return (
    <>
      <LandingBody feed={feed} onOpenDetail={openDetail} onOpenList={openList} onSignInPress={openSignIn} />
      <NexonFinishingWindow />
    </>
  )
}
