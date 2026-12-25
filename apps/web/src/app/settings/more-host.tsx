'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { replayTutorials } from '@maple-routine/core/features/tutorial/store'
import { useState } from 'react'

import { ContactModal } from '../../components/organisms/ContactModal'
import { MoreBody } from '../../components/templates/MoreBody'
import { useNoticeFeed } from '../../features/notices/NoticeFeedProvider'
import { useNoticeModal } from '../site-notice-modals'
import { useWebSession } from '../web-shell'

/**
 * 더보기의 배선. 소식은 레이아웃이 받아 둔 것을 쓰고, 소식 창과 개발 노트 창은 레이아웃의 창을 연다. 문의 창만 이 페이지가 연다.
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

  function restartTutorials(): void {
    void replayTutorials()
    useToastStore.getState().showSuccess('각 페이지에 들어가면 튜토리얼이 다시 나와요')
  }

  return (
    <>
      <MoreBody
        faq={faq}
        feed={feed}
        onOpenDetail={openDetail}
        onOpenList={openList}
        onReplayTutorials={access === 'ready' ? restartTutorials : undefined}
        onOpenReleaseNotes={openReleaseNotes}
        onOpenContact={() => setContactOpen(true)}
        onSignInForSettings={access === 'signedOut' ? openSignIn : undefined}
      />
      {contactOpen ? <ContactModal deviceLine={`웹 / ${navigator.userAgent}`} onClose={() => setContactOpen(false)} /> : null}
    </>
  )
}
