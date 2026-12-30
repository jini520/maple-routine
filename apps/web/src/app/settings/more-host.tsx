'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { playTutorial, stopTutorial } from '@maple-routine/core/features/tutorial/store'
import { useEffect, useState } from 'react'

import { ContactModal } from '../../components/organisms/ContactModal'
import { StatusStrips } from '../../components/organisms/StatusStrips'
import { TutorialListModal } from '../../components/organisms/TutorialListModal'
import { MoreBody } from '../../components/templates/MoreBody'
import { useNoticeFeed } from '../../features/notices/NoticeFeedProvider'
import { useFrame } from '../../frame/use-frame'
import { useNoticeModal } from '../site-notice-modals'
import { useWebSession } from '../web-shell'

/**
 * 더보기의 배선. 소식은 레이아웃이 받아 둔 것을 쓰고, 소식 창과 개발 노트 창은 레이아웃의 창을 연다. 튜토리얼을 고르는 창과 문의 창만 이 페이지가 연다.
 *
 * 메일 본문 끝 줄은 브라우저 정보다. 앱이 적는 기기 정보처럼 문의를 받는 쪽이 어디서 생긴 일인지 알게 하려는 것이다. 로그인 전에는
 * 톱니가 설정 페이지 대신 로그인 창을 연다. 설정이 로그인해야 여는 주소이기 때문이다.
 */
export function MoreHost() {
  const faq = useFaqSheet('settings')
  const feed = useNoticeFeed()
  const { openDetail, openList, openReleaseNotes } = useNoticeModal()
  const { access, openSignIn } = useWebSession()
  const [contactOpen, setContactOpen] = useState(false)

  const [tutorialsOpen, setTutorialsOpen] = useState(false)
  const layout = useFrame() === 'phone' ? 'narrow' : 'wide'
  // 뒤로 가기로 다른 페이지에 가면 튜토리얼이 그 페이지를 덮는다. 로그인이 풀린 채 두면 다시 로그인했을 때 보던 동작이 뜬다.
  useEffect(() => stopTutorial, [access])

  function play(page: TutorialPage): void {
    // 창이 떠 있는 동안에는 튜토리얼이 보이지 않는다.
    setTutorialsOpen(false)
    if (!playTutorial(page, layout)) useToastStore.getState().showError('튜토리얼을 불러오지 못했습니다')
  }

  return (
    <>
      {/* 로그인 전에는 넥슨 데이터를 부르지 않아 점검과 상관없다. */}
      {access === 'ready' ? <StatusStrips page="more" /> : null}
      <MoreBody
        faq={faq}
        feed={feed}
        onOpenDetail={openDetail}
        onOpenList={openList}
        onOpenTutorials={access === 'ready' ? () => setTutorialsOpen(true) : undefined}
        onOpenReleaseNotes={openReleaseNotes}
        onOpenContact={() => setContactOpen(true)}
        onSignInForSettings={access === 'signedOut' ? openSignIn : undefined}
      />
      {tutorialsOpen ? <TutorialListModal onSelect={play} onClose={() => setTutorialsOpen(false)} /> : null}
      {contactOpen ? <ContactModal deviceLine={`웹 / ${navigator.userAgent}`} onClose={() => setContactOpen(false)} /> : null}
    </>
  )
}
