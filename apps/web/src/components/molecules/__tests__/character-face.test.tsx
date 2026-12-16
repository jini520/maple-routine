/**
 * 오버 프레임 얼굴. 그림은 CSS 마스크로 자르는데, 마스크는 보이는 모양만 자르고 레이아웃 영역은 줄이지 않는다. 원 아래로 내려간 그림이
 * 스크롤 상자의 스크롤 높이를 늘려 스크롤 끝에 빈 자리가 생기지 않게, 마스크를 건 상자가 넘친 그림을 자르는지 본다.
 */
import { renderToStaticMarkup } from 'react-dom/server'

import { CharacterFace } from '../CharacterFace'

describe('오버 프레임 얼굴', () => {
  it('마스크를 건 상자가 상자 밖으로 넘친 그림을 자른다', () => {
    const markup = renderToStaticMarkup(<CharacterFace imageUrl="https://example.com/a.png" name="아델" overFrame />)
    const maskAt = markup.indexOf('mask:')
    expect(maskAt).toBeGreaterThan(0)

    const tag = markup.slice(markup.lastIndexOf('<span', maskAt), markup.indexOf('>', maskAt) + 1)
    expect(tag).toMatch(/class="[^"]*\boverflow-hidden\b/)
  })
})
