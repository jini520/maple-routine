'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { playTutorial, stopTutorial } from '@maple-routine/core/features/tutorial/store'
import { useEffect, useSyncExternalStore } from 'react'

import { MoreBody } from '../../components/templates/MoreBody'
import { useLatestReleaseNotes, useNoticeFeed } from '../../features/notices/NoticeFeedProvider'
import { useFrame } from '../../frame/use-frame'
import { useNoticeModal } from '../site-notice-modals'
import { StatusStripsHost } from '../status-strips-host'
import { useWebSession } from '../web-shell'

const subscribeNothing = () => () => {}

/**
 * 더보기의 배선. 소식은 레이아웃이 받아 둔 것을 쓰고, 소식 창과 개발 노트 창은 레이아웃의 창을 연다.
 *
 * 메일 본문 끝 줄은 브라우저 정보다. 앱이 적는 기기 정보처럼 문의를 받는 쪽이 어디서 생긴 일인지 알게 하려는 것이다. 로그인 전에는
 * 톱니가 설정 페이지 대신 로그인 창을 연다. 설정이 로그인해야 여는 주소이기 때문이다.
 */
export function MoreHost() {
  const faq = useFaqSheet('settings')
  const feed = useNoticeFeed()
  const { openDetail, openList, openReleaseNotes } = useNoticeModal()
  const { access, openSignIn } = useWebSession()
  const releaseNotes = useLatestReleaseNotes()
  // 구운 HTML 은 어느 브라우저가 열지 모른다.
  const deviceLine = useSyncExternalStore(
    subscribeNothing,
    () => `웹 / ${navigator.userAgent}`,
    () => '웹',
  )
  const layout = useFrame() === 'phone' ? 'narrow' : 'wide'
  // 뒤로 가기로 다른 페이지에 가면 튜토리얼이 그 페이지를 덮는다. 로그인이 풀린 채 두면 다시 로그인했을 때 보던 동작이 뜬다.
  useEffect(() => stopTutorial, [access])

  function play(page: TutorialPage): void {
    if (!playTutorial(page, layout)) useToastStore.getState().showError('튜토리얼을 불러오지 못했습니다')
  }

  return (
    <>
      {/* 로그인 전에는 넥슨 데이터를 부르지 않아 점검과 상관없다. */}
      {access === 'ready' ? <StatusStripsHost page="more" /> : null}
      <MoreBody
        faq={faq}
        feed={feed}
        releaseNotes={releaseNotes}
        contactDeviceLine={deviceLine}
        onOpenDetail={openDetail}
        onOpenList={openList}
        onPlayTutorial={access === 'ready' ? play : undefined}
        onOpenReleaseNotes={openReleaseNotes}
        onSignInForSettings={access === 'signedOut' ? openSignIn : undefined}
      />
    </>
  )
}
