// 공지 · 개발 노트 · 자주 묻는 질문 페이지의 본문. 넓은 폭은 왼쪽 목록 · 오른쪽 글의 두 열이고, 1024 미만은 목록 주소에 목록만, 글 주소에
// 글만 둔다. 폭 구간은 첫 그림 전에 문서에 걸리는 `data-frame` 이라, 구운 HTML 에 두 모양을 모두 두고 `mid:` · `phone:` 로 감추는지 본다.
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'
import { renderToStaticMarkup } from 'react-dom/server'

import { ReleaseNoteCard } from '../../molecules/ReleaseNoteCard'
import { PostPageBody, type PostRow } from '../PostPageBody'

const ROWS: PostRow[] = [
  { href: '/settings/notices/b', title: '새 공지', sub: '2026. 12. 26.' },
  { href: '/settings/notices/a', title: '지난 공지', sub: '2026. 12. 24.' },
]

const BELOW_WIDE = ['mid:hidden', 'phone:hidden']

function page(mode: 'list' | 'post', selectedHref = '/settings/notices/b'): string {
  return renderToStaticMarkup(
    <PostPageBody title="NOTICE" faq={null} listHref="/settings/notices" rows={ROWS} selectedHref={selectedHref} mode={mode} postTitle="새 공지">
      <p>새 공지 본문</p>
    </PostPageBody>,
  )
}

/** 링크마다의 주소와 클래스. 속성의 차례는 보지 않는다 */
function linksOf(html: string): { href: string; classes: string }[] {
  return [...html.matchAll(/<a ([^>]*)>/g)].map(([, attributes]) => ({
    href: /href="([^"]*)"/.exec(attributes)?.[1] ?? '',
    classes: /class="([^"]*)"/.exec(attributes)?.[1] ?? '',
  }))
}

/** `tag` 로 여는 첫 요소의 클래스 */
function classesOf(html: string, tag: string): string[] {
  return (new RegExp(`<${tag}\\b[^>]*class="([^"]*)"`).exec(html)?.[1] ?? '').split(' ')
}

describe('넓은 폭', () => {
  it('목록의 줄은 글 주소로 가는 링크이고, 고른 글의 줄만 accent-soft 바탕이다', () => {
    const rows = (html: string) =>
      linksOf(html)
        .filter(({ href }) => /^\/settings\/notices\/[ab]$/.test(href))
        .map(({ href, classes }) => [href, classes.includes('bg-accent-soft')])

    expect(rows(page('list'))).toEqual([
      ['/settings/notices/b', true],
      ['/settings/notices/a', false],
    ])
    expect(rows(page('post', '/settings/notices/a'))).toEqual([
      ['/settings/notices/b', false],
      ['/settings/notices/a', true],
    ])
  })

  it('목록 주소도 고른 글을 오른쪽에 펴고, 글의 제목은 오른쪽 카드의 머리다', () => {
    const article = page('list').slice(page('list').indexOf('<article'))

    expect(article).toContain('<h2')
    expect(article).toContain('새 공지 본문')
    expect(classesOf(article, 'article')).toEqual(expect.arrayContaining(['bg-panel', 'rounded-[14px]', 'p-6']))
  })
})

describe('1024 미만', () => {
  it('목록 주소는 목록만 보인다', () => {
    const html = page('list')

    expect(classesOf(html, 'article')).toEqual(expect.arrayContaining(BELOW_WIDE))
    expect(classesOf(html, 'nav')).not.toEqual(expect.arrayContaining(['mid:hidden']))
    expect(html).not.toContain('aria-label="뒤로"')
  })

  // 1024 미만의 목록 주소에는 편 글이 없어서, 고른 줄을 칠하면 누르지 않은 글이 골라져 보인다.
  it('목록 주소의 고른 줄은 다른 줄과 같은 바탕이다', () => {
    const selected = linksOf(page('list')).find(({ href }) => href === '/settings/notices/b')

    expect(selected?.classes.split(' ')).toEqual(expect.arrayContaining(['mid:bg-field', 'phone:bg-field']))
    expect(linksOf(page('post')).find(({ href }) => href === '/settings/notices/b')?.classes).not.toContain('mid:bg-field')
  })

  it('글 주소는 목록과 넓은 폭의 제목 줄을 감추고, 목록 주소로 가는 ← 와 글 제목의 제목 줄에 글만 둔다', () => {
    const html = page('post')
    const headers = [...html.matchAll(/<header class="([^"]*)">([^]*?)<\/header>/g)].map(([, classes, inner]) => ({ classes: classes.split(' '), inner }))

    expect(classesOf(html, 'nav')).toEqual(expect.arrayContaining(BELOW_WIDE))
    expect(classesOf(html, 'article')).not.toEqual(expect.arrayContaining(['mid:hidden']))
    // 넓은 폭의 제목 줄(NOTICE)과 카드 머리의 글 제목은 1024 미만에서 감춘다. 좁은 폭의 제목 줄이 글 제목이다.
    expect(headers).toHaveLength(2)
    expect(headers[0].classes).toEqual(expect.arrayContaining(BELOW_WIDE))
    expect(headers[0].inner).toMatch(/>NOTICE<\/h1>/)
    expect(headers[1].classes).toEqual(expect.arrayContaining(['hidden', 'mid:block', 'phone:block']))
    expect(linksOf(headers[1].inner).map(({ href }) => href)).toEqual(['/settings/notices'])
    expect(headers[1].inner).toContain('aria-label="뒤로"')
    expect(headers[1].inner).toMatch(/>새 공지<\/h1>/)
    expect(classesOf(html.slice(html.indexOf('<article')), 'h2')).toEqual(expect.arrayContaining(BELOW_WIDE))
  })
})

describe('개발 노트 카드', () => {
  const note: ReleaseNote = { version: '1.1.0', date: '2026-12-17', items: [{ category: 'fix', text: '고친 것' }] }

  // 1024 미만의 글 주소는 제목 줄이 버전이라, 카드에도 버전을 두면 같은 글자가 두 번 선다.
  it('1024 미만에서는 버전을 감추고 날짜와 묶음만 둔다', () => {
    const html = renderToStaticMarkup(<ReleaseNoteCard note={note} />)

    expect(classesOf(html, 'h2')).toEqual(expect.arrayContaining(BELOW_WIDE))
    expect(html).toContain('2026-12-17')
    expect(html).toContain('고친 것')
  })
})
