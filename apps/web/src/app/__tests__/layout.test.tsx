// 모든 페이지의 문서. 셸이 페이지 옆에 따로 그리는 층(튜토리얼)도 소식과 개발 노트를 받는지 본다. 튜토리얼의 데모가 더보기를 그리는데, 그것을 나눠
// 주는 자리가 셸 안쪽이면 층에는 닿지 않아 받는 중 모양만 보인다.
import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { useLatestReleaseNotes } from '../../features/notices/NoticeFeedProvider'
import RootLayout from '../layout'

jest.mock('../globals.css', () => ({}))
jest.mock('../web-shell', () => ({
  WebShell: ({ children }: { children: ReactNode }) => (
    <>
      <MockLayer />
      {children}
    </>
  ),
}))
jest.mock('../../components/templates/PageFrame', () => ({ PageFrame: ({ children }: { children: ReactNode }) => children }))
jest.mock('../inventory/inventory-page-slot', () => ({ InventoryPageSlot: ({ children }: { children: ReactNode }) => children }))
jest.mock('../site-top-bar', () => ({ SiteTopBar: () => null }))
jest.mock('../site-notice-bar', () => ({ SiteNoticeBar: () => null }))
jest.mock('../../features/posts/post-sources', () => ({ noticePosts: async () => [] }))
jest.mock('../site-ads', () => ({ SiteAdScript: () => null, SiteAdBanner: () => null, SiteAdEnd: () => null, SiteAdRails: () => null }))

function MockLayer() {
  return (
    <aside>
      {useLatestReleaseNotes()
        .map(({ version }) => version)
        .join(' ')}
    </aside>
  )
}

it('셸이 페이지 옆에 그리는 층도 최근 개발 노트를 받는다', async () => {
  const html = renderToStaticMarkup(await RootLayout({ children: null }))
  const latest = RELEASE_NOTES.slice(0, 3).map(({ version }) => version)

  expect(html).toContain(`<aside>${latest.join(' ')}</aside>`)
})
