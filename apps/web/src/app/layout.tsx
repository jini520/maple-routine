import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { AnimatedCursor } from '../components/atoms/AnimatedCursor'
import { WebFooter } from '../components/organisms/WebFooter'
import { PageFrame } from '../components/templates/PageFrame'
import { SIGNED_IN_BOOT_SCRIPT } from '../features/session/signed-in-boot'
import { AD_CONFIG } from '../features/ads/ad-config'
import { FRAME_BOOT_SCRIPT } from '../frame/frame-boot'
import { IOS_VIEWPORT_SCRIPT } from '../frame/ios-viewport'
import { NoticeFeedProvider } from '../features/notices/NoticeFeedProvider'
import { latestReleaseNotes } from '../features/notices/release-note-heads'
import { noticePosts } from '../features/posts/post-sources'
import { SEARCH_VERIFICATION, SHARED_OPEN_GRAPH, SITE_NAME, SITE_ORIGIN } from '../navigation/seo'
import { THEME_BOOT_SCRIPT } from '../theme/theme-boot'
import { InventoryPageSlot } from './inventory/inventory-page-slot'
import { SiteAdBanner, SiteAdEnd, SiteAdRails, SiteAdScript } from './site-ads'
import { SiteNoticeBar } from './site-notice-bar'
import { NoticeModalProvider } from './site-notice-modals'
import { SiteTopBar } from './site-top-bar'
import { WebShell } from './web-shell'

import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  openGraph: SHARED_OPEN_GRAPH,
  twitter: { card: 'summary_large_image' },
  verification: SEARCH_VERIFICATION,
}

/**
 * 모든 페이지의 문서. 네 스크립트를 `<head>` 에 그대로 굽는다. 로그인한 채로 둔 브라우저의 `/` 를 그리기 전에 today 로 보내고, 본문을
 * 그리기 전에 라이트 · 다크와 틀의 폭 구간을 건다. 아이폰 · 아이패드에는 입력칸에서 화면이 커지지 않게 `viewport` 를 하나 더 단다.
 *
 * 셸(`WebShell`)이 브라우저 부팅 · 잠금 창 · 로그인 복원 · 주소 막기를 맡는다. 손가락 · 잡기 커서 자리의 움직이는 커서(`AnimatedCursor`)는
 * 셸 밖에 하나 서서 모든 페이지와 창 위를 따라다닌다.
 *
 * 공지는 여기서 한 번 받아 공지 줄 · 비로그인 홈 · 더보기 · 소식 창이 함께 쓴다. 레이아웃은 페이지를 옮겨도 다시 그려지지 않아 다시 받지 않는다.
 * 나눠 주는 자리(`NoticeFeedProvider`)는 셸 밖이다. 셸이 페이지 옆에 그리는 튜토리얼도 더보기를 데모로 보여 준다. 빌드할 때 페이지로 구운
 * 앱 공지의 id 도 함께 나눠 준다. 그 공지는 창이 아니라 페이지로 간다.
 *
 * 맨 위 · 본문 끝 광고 자리는 그 자리의 광고 단위 ID 를 넣고 빌드했을 때만 둔다. 광고를 띄우지 않는 페이지도 맨 위 자리는 비워 둔다.
 *
 * `<html>` 의 `suppressHydrationWarning` 은 그 스크립트가 붙인 `data-theme` · `data-frame` 때문이다. 구운 HTML 에 없던 속성이라, 두지
 * 않으면 React 가 하이드레이션 때 서로 다르다고 경고한다. 스크립트의 `suppressHydrationWarning` 은 Google 광고 스크립트가 React 보다 먼저 돌아
 * `<head>` 에 끼워 넣는 스크립트 때문이다. React 가 그것을 이 스크립트들의 자리로 잡아 내용이 다르다고 경고한다. 스크립트는 한 번 돌고 다시
 * 그려지지 않아 짝이 어긋나도 동작은 같다.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const posted = (await noticePosts()).map(({ id }) => id)
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIGNED_IN_BOOT_SCRIPT }} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: FRAME_BOOT_SCRIPT }} suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: IOS_VIEWPORT_SCRIPT }} suppressHydrationWarning />
      </head>
      <body>
        <SiteAdScript />
        <NoticeFeedProvider releaseNotes={latestReleaseNotes(RELEASE_NOTES)} postedNoticeIds={posted}>
          <WebShell>
            <NoticeModalProvider>
              <PageFrame
                topBar={<SiteTopBar />}
                noticeBar={<SiteNoticeBar />}
                footer={<WebFooter />}
                banner={AD_CONFIG.slots.top === null ? undefined : <SiteAdBanner />}
                rails={<SiteAdRails />}
                endBanner={AD_CONFIG.slots.end === null ? undefined : <SiteAdEnd />}
              >
                <InventoryPageSlot>{children}</InventoryPageSlot>
              </PageFrame>
            </NoticeModalProvider>
          </WebShell>
        </NoticeFeedProvider>
        <AnimatedCursor />
      </body>
    </html>
  )
}
