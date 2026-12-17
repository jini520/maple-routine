'use client'

import { useAccountManageOpenStore, type AccountManageOpenRequest } from '@maple-routine/core/features/account-manage/open-request'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

/** 계정 관리 창이 서는 설정 페이지 */
const SETTINGS_PATH = '/settings/app'

/**
 * 다른 페이지의 창이 계정 관리를 열어 달라고 맡기면 설정 페이지로 옮기는 셸 부품. 무효 키 알림 · 호출 한도 알림 · 키 없는 기록 창은
 * 어느 페이지에서나 떠서, 앱이 내비게이션에서 화면을 미는 것처럼 셸이 페이지를 옮긴다. 창은 설정 페이지가 맡긴 것을 보고 세운다.
 *
 * 맡긴 것 하나에 한 번만 옮긴다. 설정 페이지에 닿은 뒤 창을 닫지 않고 다른 페이지로 가면 맡긴 것을 비운다. 남기면 다시 옮기거나,
 * 나중에 설정을 열 때 창이 다시 선다.
 *
 * @example <AccountManageRequestRoute />
 */
export function AccountManageRequestRoute() {
  const request = useAccountManageOpenStore((state) => state.request)
  const pathname = usePathname()
  const router = useRouter()
  // 개발 모드의 두 번 부르는 효과에서도 한 번만 옮기려고 맡긴 것을 기억한다.
  const pushedFor = useRef<AccountManageOpenRequest | null>(null)
  const arrivedFor = useRef<AccountManageOpenRequest | null>(null)

  useEffect(() => {
    if (request === null) return
    if (pathname === SETTINGS_PATH) {
      arrivedFor.current = request
      return
    }
    if (arrivedFor.current === request) {
      useAccountManageOpenStore.getState().clear()
      return
    }
    if (pushedFor.current === request) return
    pushedFor.current = request
    router.push(SETTINGS_PATH)
  }, [request, pathname, router])

  return null
}
