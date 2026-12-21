// 없는 주소의 페이지. Next 의 기본 404(영어 문구, 다크에서도 흰 바탕) 대신 빈 목록 판에 제목과 첫 화면으로 가는 링크를 세우는지 본다.
import { renderToStaticMarkup } from 'react-dom/server'

import NotFound from '../not-found'

describe('없는 주소', () => {
  const markup = renderToStaticMarkup(<NotFound />)

  it('빈 목록 판에 제목과 첫 화면으로 가는 홈으로 링크를 세우고, 설명 줄과 영어 문구는 두지 않는다', () => {
    const links = [...markup.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([, href, label]) => [label, href])

    expect(markup).toContain('bg-panel')
    expect(markup.replace(/<[^>]+>/g, '')).toBe('페이지를 찾을 수 없습니다홈으로')
    expect(links).toEqual([['홈으로', '/']])
    expect(markup).not.toMatch(/could not be found/i)
  })

  it('판이 본문의 남는 높이를 채워, 광고 자리와 폭 구간이 달라도 바닥글 바로 위까지 찬다', () => {
    // 높이 값을 이 페이지에 다시 적으면 상단 바 높이와 맨 위 광고 자리가 다른 빌드 · 폭 구간 가운데 한쪽에서 어긋난다
    expect(markup).toMatch(/^<div class="[^"]*\bflex-1\b/)
    expect(markup).not.toMatch(/min-h-\[calc/)
  })
})
