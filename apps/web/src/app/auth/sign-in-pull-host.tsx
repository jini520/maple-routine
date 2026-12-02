'use client'

import {
  closeSignInPull,
  retrySignInPull,
  useSignInPullStore,
} from '@maple-routine/core/features/server-sync/sign-in-pull-progress'

import { SignInPullWindow } from '../../components/organisms/SignInPullWindow'

/**
 * 로그인 뒤 기록 받기 창을 core 진행 상태에 잇는 자리. 넥슨 로그인은 돌아온 페이지가 세션을 받기 시작할 때, API 키 로그인은 받기를 시작할
 * 때 core 가 상태를 세우고, 앱을 열거나 로그인이 실패하면 걷는다.
 *
 * @example <SignInPullHost />
 */
export function SignInPullHost() {
  const state = useSignInPullStore()
  if (state.phase === 'idle') return null
  return <SignInPullWindow state={state} onRetry={retrySignInPull} onClose={closeSignInPull} />
}
