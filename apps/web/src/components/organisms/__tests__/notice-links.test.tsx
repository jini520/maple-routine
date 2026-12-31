// 앱 공지를 누르는 자리가 어디로 가는지. 빌드할 때 페이지로 구운 공지는 그 글 주소로 가는 링크이고, 빌드 뒤에 올라와 페이지가 없는 공지만
// 상세 창을 여는 단추다. 크롤러는 단추로 여는 창을 읽지 못하고, 링크를 따라가 글을 찾는다.
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { NoticeFeedProvider } from '../../../features/notices/NoticeFeedProvider'
import { NoticeLine } from '../../molecules/NoticeLine'
import { LandingNotices } from '../LandingNotices'
import { WebNoticeBar } from '../WebNoticeBar'

const noop = () => {}

function notice(id: string, kind: NoticeKind = 'app'): Notice {
  return { id, kind, title: `제목 ${id}`, body: '본문', publishedAt: '2026-12-26T00:00:00.000Z' }
}

/** 빌드할 때 `posted-1` 만 구운 사이트에서 그린 HTML */
function render(node: ReactNode): string {
  return renderToStaticMarkup(
    <NoticeFeedProvider releaseNotes={[]} postedNoticeIds={['posted-1']}>
      {node}
    </NoticeFeedProvider>,
  )
}

/** 글자 `text` 를 감싼 가장 가까운 여는 태그 */
function openerOf(html: string, text: string): string {
  const before = html.slice(0, html.indexOf(text))
  return before.slice(Math.max(before.lastIndexOf('<a '), before.lastIndexOf('<button ')))
}

describe('앱 공지', () => {
  it('NOTICE 칸 · 목록 줄 · 공지 줄에서 구운 공지는 그 글 주소로 가는 링크다', () => {
    const feed = { ...LOADING_FEED, app: { status: 'ready' as const, notices: [notice('posted-1')] } }
    const htmls = [
      render(<LandingNotices feed={feed} onOpenDetail={noop} onOpenList={noop} />),
      render(<NoticeLine notice={notice('posted-1')} onOpenDetail={noop} />),
      render(<WebNoticeBar maspi={null} notice={notice('posted-1')} onNoticePress={noop} />),
    ]

    expect(htmls.map((html) => /^<a [^>]*href="([^"]*)"/.exec(openerOf(html, '제목 posted-1'))?.[1])).toEqual([
      '/settings/notices/posted-1',
      '/settings/notices/posted-1',
      '/settings/notices/posted-1',
    ])
    expect(htmls.every((html) => !openerOf(html, '제목 posted-1').includes('target='))).toBe(true)
  })

  it('빌드 뒤에 올라온 공지는 상세 창을 여는 단추다', () => {
    const htmls = [
      render(<NoticeLine notice={notice('later-1')} onOpenDetail={noop} />),
      render(<WebNoticeBar maspi={null} notice={notice('later-1')} onNoticePress={noop} />),
    ]

    expect(htmls.map((html) => openerOf(html, '제목 later-1').startsWith('<button '))).toEqual([true, true])
  })
})

describe('NOTICE 칸의 전체', () => {
  // 앱 공지는 목록이 페이지라 목록 창이 없다. 넥슨 공지는 다른 사이트의 글이라 페이지로 내지 않는다.
  it('NOTICE 는 NOTICE 페이지로 가는 링크이고, 넥슨 분류는 목록 창을 여는 단추다', () => {
    const html = render(<LandingNotices feed={LOADING_FEED} onOpenDetail={noop} onOpenList={noop} />)
    const head = (label: string) => html.slice(html.indexOf(`<section aria-label="${label}"`), html.indexOf('</h2>', html.indexOf(`<section aria-label="${label}"`)) + 200)

    expect(head('NOTICE')).toMatch(/<a [^>]*href="\/settings\/notices"[^>]*>전체<\/a>/)
    expect(head('공지 사항')).toMatch(/<button [^>]*>전체<\/button>/)
    expect(head('업데이트')).toMatch(/<button [^>]*>전체<\/button>/)
  })
})
