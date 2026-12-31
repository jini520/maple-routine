// 웹 더보기. 소식 블록은 비로그인 홈과 같은 부품이라 그쪽 시험이 본다. 여기서는 더보기가 정한 것을 본다. 제목 줄의 톱니가 설정
// 페이지로 가는지, 튜토리얼 · 개발 노트 · 문의 세 칸에 무엇이 서는지, 개발 노트 카드의 묶음 차례와 배지다. 누르면 하는 일은 `more-host.test.tsx`
// 가 본다.
import { OPEN_CHAT_WEB_URL } from '@maple-routine/core/constants/links'
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED } from '../../../features/notices/notice-feed'
import { latestReleaseNotes } from '../../../features/notices/release-note-heads'
import { ReleaseNoteCard } from '../../molecules/ReleaseNoteCard'
import { MoreBody } from '../../templates/MoreBody'

const noop = () => {}

const NOTES: ReleaseNote[] = ['1.0.9', '1.0.8', '1.0.7', '1.0.6'].map((version, index) => ({
  version,
  date: `2026-09-0${4 - index}`,
  items: [{ category: 'fix', text: `${version} 에서 고친 것` }],
}))

function more({ onPlayTutorial }: { onPlayTutorial?: () => void } = {}): string {
  return renderToStaticMarkup(
    <MoreBody
      faq={null}
      feed={LOADING_FEED}
      releaseNotes={latestReleaseNotes(NOTES)}
      contactDeviceLine="웹 / 테스트 브라우저"
      onOpenDetail={noop}
      onOpenList={noop}
      onPlayTutorial={onPlayTutorial}
    />,
  )
}

/** 이름이 `label` 인 칸 하나의 HTML. 없으면 `null` 이다 */
function column(html: string, label: string): string | null {
  const start = html.indexOf(`<section aria-label="${label}"`)
  return start < 0 ? null : html.slice(start, html.indexOf('</section>', start))
}

describe('더보기', () => {
  it('제목 줄의 톱니는 설정 페이지로 가는 링크다', () => {
    expect(more()).toMatch(/<a [^>]*href="\/settings\/app"[^>]*aria-label="설정"|<a [^>]*aria-label="설정"[^>]*href="\/settings\/app"/)
  })

  // 노트의 글은 버전마다 그 버전의 페이지에만 굽는다. 모든 페이지가 받는 줄에 본문이 섞이면 모든 페이지가 그만큼 무거워진다.
  it('개발 노트 칸은 최근 세 버전의 버전과 날짜를 새 것부터 적고 본문은 싣지 않는다', () => {
    const notes = column(more(), '개발 노트')!

    expect([...notes.matchAll(/>(1\.0\.\d)</g)].map(([, version]) => version)).toEqual(['1.0.9', '1.0.8', '1.0.7'])
    expect(notes).toContain('2026. 9. 4.')
    expect(JSON.stringify(latestReleaseNotes(NOTES))).not.toContain('고친 것')
  })

  // 세 칸 폭을 그대로 두면 로그인 전에 오른쪽이 빈다.
  it('로그인하기 전에는 튜토리얼 칸이 없고 남은 두 칸이 폭을 나눈다', () => {
    const columnsOf = (html: string) => /<div class="([^"]*)"><section aria-label="(?:튜토리얼 다시 보기|개발 노트)"/.exec(html)![1].split(' ')

    expect(column(more({ onPlayTutorial: noop }), '튜토리얼 다시 보기')).toContain('주간 보스 수입 계산기')
    expect(columnsOf(more({ onPlayTutorial: noop }))).toContain('grid-cols-3')
    expect(column(more(), '튜토리얼 다시 보기')).toBeNull()
    expect(columnsOf(more())).toContain('grid-cols-2')
  })
})

describe('개발 노트 카드', () => {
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
  const html = notes.map((note) => renderToStaticMarkup(<ReleaseNoteCard note={note} />)).join('')

  // 노트를 쓰는 사람이 어떤 차례로 적든 카드는 같은 차례여야 한다. 비어 있는 묶음은 제목째 감춘다.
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

describe('문의 · 버그 제보 칸', () => {
  const html = column(more(), '문의 · 버그 제보')!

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
