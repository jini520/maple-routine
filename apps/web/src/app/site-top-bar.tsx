'use client'

import { usePathname, useRouter } from 'next/navigation'

import { WebTopBar } from '../components/organisms/WebTopBar'

/**
 * 지금 주소로 그리는 상단 바. 로그인을 붙이기 전이라 늘 비로그인으로 그린다.
 *
 * 로그인 단추와 잠긴 묶음은 비로그인 홈 `/` 로 보낸다. 로그인 창이 생기면 그 창을 연다.
 */
export function SiteTopBar() {
  const pathname = usePathname()
  const router = useRouter()
  return <WebTopBar pathname={pathname} signedIn={false} onSignInPress={() => router.push('/')} />
}
