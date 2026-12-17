// 소식 창의 틀. 목록 창과 상세 창이 같은 720 창이고, 닫기 X 가 제목 줄 오른쪽에 있는지 본다.
import type { Notice } from '@maple-routine/core/types/notice'
import { renderToStaticMarkup } from 'react-dom/server'

import { NoticeDetailModal } from '../NoticeDetailModal'
import { NoticeListModal } from '../NoticeListModal'

const noop = () => {}

const appNotice: Notice = { id: 'n1', kind: 'app', title: '점검 안내', body: '본문', publishedAt: '2026-11-20T00:00:00.000Z' }

/** 창의 폭 클래스와, 제목 줄 안에서 제목 뒤에 닫기 단추가 오는지 */
function frame(html: string): { width: string | undefined; closeAfterTitle: boolean } {
  const width = /role="dialog"[^>]*class="[^"]*\b(w-\[\d+px\])/.exec(html)?.[1]
  const title = html.indexOf('<h2')
  const close = html.indexOf('aria-label="닫기"')
  const body = html.indexOf('overflow-y-auto')
  return { width, closeAfterTitle: title >= 0 && close > title && close < body }
}

describe('소식 창', () => {
  // 목록과 상세를 오가도 창의 크기와 자리가 그대로여야 한다.
  it('목록 창과 상세 창은 같은 720 창이다', () => {
    const list = renderToStaticMarkup(<NoticeListModal kind="app" feed={{ status: 'ready', notices: [appNotice] }} onOpenDetail={noop} onClose={noop} />)
    const detail = renderToStaticMarkup(<NoticeDetailModal notice={appNotice} lookup={{ status: 'loading' }} onClose={noop} />)

    expect(frame(list).width).toBe('w-[720px]')
    expect(frame(detail).width).toBe(frame(list).width)
  })

  it('닫기 X 는 본문이 아니라 제목 줄의 제목 뒤에 있다', () => {
    const detail = renderToStaticMarkup(<NoticeDetailModal notice={appNotice} lookup={{ status: 'loading' }} onClose={noop} />)

    expect(frame(detail).closeAfterTitle).toBe(true)
  })
})
