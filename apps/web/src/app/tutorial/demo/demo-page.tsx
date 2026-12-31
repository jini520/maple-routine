import { KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import type { ReactNode } from 'react'

import { CharacterFace } from '../../../components/molecules/CharacterFace'
import { WebFooter } from '../../../components/organisms/WebFooter'
import { WebTopBar } from '../../../components/organisms/WebTopBar'
import { PageFrame } from '../../../components/templates/PageFrame'
import { useDocumentTheme } from '../../../theme/web-theme'
import { InventoryToggle } from '../../inventory/inventory-toggle'
import { noop } from './demo-props'

const FACE = (
  <span className="block size-9 shrink-0 rounded-full">
    <CharacterFace imageUrl={KANG_EUNHO.imageUrl} name={KANG_EUNHO.name} size={36} overFrame />
  </span>
)

/**
 * 데모 화면의 페이지 하나. 실제 페이지와 같은 틀 · 상단 바 · footer 를 로그인한 모양으로 그린다. 공지와 광고는 두지 않는다.
 *
 * 실제 페이지는 문서가 구르지만 데모는 이 상자가 구른다.
 *
 * @param props.pathname 상단 바가 지금 페이지로 보는 주소
 * @param props.inventoryOpen 넓은 폭의 오른쪽 아래에 있는 가방 단추가 열린 모양인가
 * @param props.subMenuOpened 좁은 폭의 접는 2차 메뉴를 편 모양인가
 * @example <DemoPage pathname="/profit"><ProfitView … /></DemoPage>
 */
export function DemoPage({
  pathname,
  inventoryOpen = false,
  subMenuOpened,
  children,
}: {
  readonly pathname: string
  readonly inventoryOpen?: boolean
  readonly subMenuOpened?: boolean
  readonly children: ReactNode
}) {
  const theme = useDocumentTheme()
  return (
    <>
      {/* 표시를 보고 `globals.css` 가 떠 있는 단추와 바닥 고정 영역만큼 끝에 여백을 둔다. */}
      <div data-demo-page className="absolute inset-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <PageFrame
          topBar={
            <WebTopBar pathname={pathname} signedIn theme={theme} onToggleTheme={noop} onSignInPress={noop} accountActions={FACE} subMenuOpened={subMenuOpened} />
          }
          noticeBar={null}
          footer={<WebFooter onOpenReleaseNotes={noop} />}
        >
          {children}
        </PageFrame>
      </div>
      <InventoryToggle open={inventoryOpen} raised={false} onPress={noop} />
    </>
  )
}
