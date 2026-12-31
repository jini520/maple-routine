// 모든 페이지 끝의 footer. `안내` 칸이 공지 · 개발 노트 · 자주 묻는 질문 페이지의 입구인지 본다. 크롤러는 모든 페이지의 footer 링크를 따라가
// 세 페이지를 찾는다.
import { GUIDE_URL, PRIVACY_URL } from '@maple-routine/core/constants/links'
import { renderToStaticMarkup } from 'react-dom/server'

import { WebFooter } from '../WebFooter'

it('안내 칸은 다섯 줄이고, 앞의 셋은 웹의 페이지로 같은 탭에서 가는 링크다', () => {
  const html = renderToStaticMarkup(<WebFooter />)
  const guide = html.slice(html.indexOf('>안내</p>'), html.indexOf('>문의 · 버그 제보</p>'))
  const links = [...guide.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map(([, attributes, text]) => [
    text,
    /href="([^"]*)"/.exec(attributes)?.[1],
    attributes.includes('target="_blank"'),
  ])

  expect(links).toEqual([
    ['개발 노트', '/settings/release-notes', false],
    ['NOTICE', '/settings/notices', false],
    ['자주 묻는 질문', '/settings/faq', false],
    ['API 키 발급', GUIDE_URL, true],
    ['개인정보 처리방침', PRIVACY_URL, true],
  ])
})
