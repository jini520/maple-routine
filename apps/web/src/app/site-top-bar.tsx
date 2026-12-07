'use client'

import { usePathname } from 'next/navigation'

import { WebTopBar } from '../components/organisms/WebTopBar'
import { applyWebTheme, useDocumentTheme } from '../theme/web-theme'
import { AccountActions, InventoryToggle } from './inventory/account-actions'
import { useWebSession } from './web-shell'

/**
 * 지금 주소와 로그인 상태로 그리는 상단 바. `로그인` 단추와 자물쇠 묶음은 셸의 로그인 창을 연다. 로그인하면 오른쪽 끝에 대표 캐릭터
 * 얼굴이, 수입·지출 2차 메뉴 끝에 인벤토리 알약이 선다. 다크 모드 단추는 설정의 테마 창처럼 고른 테마를 이 브라우저에 남긴다.
 *
 * 저장된 로그인을 읽기 전에는 오른쪽 단추 자리를 비운다. 로그인한 사람에게 `로그인` 단추가 잠깐 보이지 않게 하려는 것이다.
 */
export function SiteTopBar() {
  const pathname = usePathname()
  const { access, openSignIn } = useWebSession()
  const theme = useDocumentTheme()
  return (
    <WebTopBar
      pathname={pathname}
      signedIn={access === 'ready'}
      restoring={access === 'unknown'}
      theme={theme}
      onToggleTheme={() => applyWebTheme(theme === 'dark' ? 'light' : 'dark')}
      onSignInPress={openSignIn}
      accountActions={<AccountActions />}
      inventoryButton={<InventoryToggle />}
    />
  )
}
