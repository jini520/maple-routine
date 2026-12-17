// 웹 더보기. 소식 블록은 비로그인 홈과 같은 부품이라 그쪽 시험이 본다. 여기서는 더보기가 정한 것을 본다. 제목 줄의 톱니가 설정
// 페이지로 가는지, `가이드 및 문의` 행의 오른쪽 표시, 개발 노트 창의 묶음 차례와 배지, 문의 창이 어디로 내보내는지다.
import { OPEN_CHAT_WEB_URL } from '@maple-routine/core/constants/links'
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { MoreBody } from '../../templates/MoreBody'
import { ContactModal } from '../ContactModal'
import { ReleaseNotesModal } from '../ReleaseNotesModal'

const noop = () => {}

function more(): string {
  return renderToStaticMarkup(
    <MoreBody faq={null} feed={LOADING_FEED} onOpenDetail={noop} onOpenList={noop} onOpenReleaseNotes={noop} onOpenContact={noop} />,
  )
}

/** 글자 `label` 이 든 단추 하나의 HTML */
function buttonWith(html: string, label: string): string {
  const end = html.indexOf(label)
  if (end < 0) throw new Error(`${label} 이 없다`)
  const start = html.lastIndexOf('<button', end)
  return html.slice(start, html.indexOf('</button>', end))
}

describe('더보기', () => {
  it('제목 줄의 톱니는 설정 페이지로 가는 링크다', () => {
    expect(more()).toMatch(/<a [^>]*href="\/settings\/app"[^>]*aria-label="설정"|<a [^>]*aria-label="설정"[^>]*href="\/settings\/app"/)
  })

  // 창을 여는 행은 셰브런, 사이트를 떠나는 행은 바깥 링크다. 문의는 창을 거쳐 메일이나 오픈채팅으로 나간다.
  it('개발 노트는 셰브런 행이고 문의 · 버그 제보는 바깥 링크 행이다', () => {
    const html = more()

    expect(buttonWith(html, '개발 노트')).toContain('lucide-chevron-right')
    expect(buttonWith(html, '개발 노트')).not.toContain('lucide-external-link')
    expect(buttonWith(html, '문의 · 버그 제보')).toContain('lucide-external-link')
  })
})

describe('개발 노트 창', () => {
  const notes: ReleaseNote[] = [
    {
      version: '1.0.9',
      date: '2026-09-01',
      items: [
        { category: 'fix', text: '고친 것' },
        { category: 'feature', text: '새로 생긴 것', requiresStoreUpdate: true },
        { category: 'improvement', text: '나아진 것' },
      ],
      highlights: ['새로 생긴 것'],
    },
    { version: '1.0.8', date: '2026-08-20', items: [{ category: 'fix', text: '지난 고침' }], highlights: ['지난 고침'] },
  ]
  const html = renderToStaticMarkup(<ReleaseNotesModal notes={notes} onClose={noop} />)

  // 노트를 쓰는 사람이 어떤 차례로 적든 창은 같은 차례여야 한다. 비어 있는 묶음은 제목째 감춘다.
  it('데이터의 차례와 상관없이 기능 · 개선 · 버그 차례로 묶고 빈 묶음은 감춘다', () => {
    const first = html.slice(html.indexOf('1.0.9'), html.indexOf('1.0.8'))

    expect(first.indexOf('기능')).toBeLessThan(first.indexOf('개선'))
    expect(first.indexOf('개선')).toBeLessThan(first.indexOf('버그'))
    expect(first).not.toContain('변경')
    expect(html.indexOf('1.0.9')).toBeLessThan(html.indexOf('1.0.8'))
  })

  // 웹은 쓰는 앱 버전을 모른다. 스토어 표식은 앱 사용자에게 주는 안내라 그 항목에만 붙는다.
  it('사용 중 배지 없이 스토어 업데이트 필요를 그 항목에만 단다', () => {
    expect(html).not.toContain('사용 중')
    expect(html.match(/스토어 업데이트 필요/g)).toHaveLength(1)
    expect(html.indexOf('스토어 업데이트 필요')).toBeGreaterThan(html.indexOf('새로 생긴 것'))
    expect(html.indexOf('스토어 업데이트 필요')).toBeLessThan(html.indexOf('나아진 것'))
  })
})

describe('문의 · 버그 제보 창', () => {
  const html = renderToStaticMarkup(<ContactModal deviceLine="웹 / 테스트 브라우저" onClose={noop} />)

  it('메일은 앱과 같은 제목 · 본문에 웹 줄을 단 mailto 다', () => {
    const href = /href="(mailto:[^"]+)"/.exec(html)?.[1].replaceAll('&amp;', '&')
    if (href === undefined) throw new Error('메일 링크가 없다')
    const query = new URLSearchParams(href.slice(href.indexOf('?') + 1))

    expect(query.get('subject')).toBe('[메이플 루틴 문의]')
    expect(query.get('body')?.endsWith('\n웹 / 테스트 브라우저')).toBe(true)
  })

  it('오픈채팅은 방의 웹 주소를 새 탭으로 연다', () => {
    const tag = new RegExp(`<a [^>]*href="${OPEN_CHAT_WEB_URL}"[^>]*>`).exec(html)?.[0] ?? ''

    expect(tag).toContain('target="_blank"')
    expect(tag).toContain('rel="noopener noreferrer"')
  })
})
