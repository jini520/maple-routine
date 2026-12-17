'use client'

import { useSignInPullStore, type SignInPullState } from '@maple-routine/core/features/server-sync/sign-in-pull-progress'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { NexonFinishingWindow } from '../../../components/organisms/SignInWindow'
import { SignInPullWindow } from '../../../components/organisms/SignInPullWindow'
import { LandingBody } from '../../../components/templates/LandingBody'
import { finishNexonReturn, isFreshSignInReturn } from '../../../features/auth/nexon-redirect'
import { useNoticeFeed } from '../../../features/notices/NoticeFeedProvider'
import { useNoticeModal } from '../../site-notice-modals'
import { useWebSession } from '../../web-shell'

/** 마무리하기 전에 세우는 창. 구운 HTML 에서는 어떤 로그인이 돌아왔는지 몰라 막만 깐다 */
type Cover = 'unknown' | 'pull' | 'finishing'

/** 세션을 받기 전의 로그인 뒤 기록 받기 창. 마무리가 시작하면 core 가 같은 상태를 세운다 */
const NEXON_CHECKING: SignInPullState = { phase: 'login', method: 'nexon', received: {}, total: null }

const noop = () => {}

const subscribeNothing = () => () => {}

/**
 * 이 문서가 처음 본 돌아온 로그인. 마무리가 짝을 꺼낸 뒤에도 처음 세운 창을 그대로 두려고 한 번만 본다. 넥슨에서 돌아오는 길은 늘
 * 페이지를 새로 여는 길이라 문서마다 한 번이다.
 */
let seenCover: Cover | null = null

function clientCover(): Cover {
  seenCover ??= isFreshSignInReturn() ? 'pull' : 'finishing'
  return seenCover
}

/**
 * 넥슨에서 돌아온 탭의 화면. 비로그인 홈 위에 창을 세우고, 세션을 받은 뒤 갈 주소로 옮긴다.
 *
 * 저장된 로그인을 읽은 뒤에 마무리한다. 그 전에는 게임 데이터와 기기 변환이 끝나지 않아 받은 로그인으로 할 일이 없다. 마무리는 한 번만
 * 한다. 주소의 `receipt` 와 탭의 짝은 한 번 읽으면 지워지기 때문이다.
 *
 * 로그인 창의 새 로그인은 처음부터 로그인 뒤 기록 받기 창을 세운다. 마무리가 시작하면 셸의 `SignInPullHost` 가 같은 창을 이어 그리고,
 * 이 페이지는 내린다. 빈 브라우저는 게임 데이터를 받느라 마무리가 늦게 시작해, 그사이를 같은 창으로 덮어 창이 바뀌지 않게 한다.
 * 계정 관리의 넥슨 연동과 넥슨 화면에서 그만둔 탭은 기록을 받지 않아 넥슨 로그인 마무리 창을 세운다.
 */
export function NexonReturnPage() {
  const feed = useNoticeFeed()
  const { openDetail, openList } = useNoticeModal()
  const { access, openSignIn } = useWebSession()
  const router = useRouter()
  const started = useRef(false)
  // 그리는 동안 보므로 짝을 꺼내는 아래 마무리보다 먼저다.
  const cover = useSyncExternalStore(subscribeNothing, clientCover, () => 'unknown' as const)
  const pulling = useSignInPullStore((state) => state.phase !== 'idle')
  const [handedOver, setHandedOver] = useState(false)

  // 한 번 넘기면 다시 세우지 않는다. 다 받고 상태를 걷은 뒤 주소를 옮기기 전에 확인 중 창이 다시 서면 뒤로 가는 것처럼 보인다.
  useEffect(
    () =>
      useSignInPullStore.subscribe((state) => {
        if (state.phase !== 'idle') setHandedOver(true)
      }),
    [],
  )

  useEffect(() => {
    if (access === 'unknown' || started.current) return
    started.current = true
    void finishNexonReturn().then((to) => router.replace(to))
  }, [access, router])

  return (
    <>
      <LandingBody feed={feed} onOpenDetail={openDetail} onOpenList={openList} onSignInPress={openSignIn} />
      {pulling || handedOver ? null : cover === 'pull' ? (
        <SignInPullWindow state={NEXON_CHECKING} onRetry={noop} onClose={noop} />
      ) : cover === 'finishing' ? (
        <NexonFinishingWindow />
      ) : (
        <div className="fixed inset-0 z-50 bg-scrim/50" />
      )}
    </>
  )
}
