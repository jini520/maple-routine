/**
 * 오버 프레임 얼굴. 그림은 CSS 마스크로 자르는데, 마스크는 보이는 모양만 자르고 레이아웃 영역은 줄이지 않는다. 원 아래로 내려간 그림이
 * 스크롤 상자의 스크롤 높이를 늘려 스크롤 끝에 빈 자리가 생기지 않게, 마스크를 건 상자가 넘친 그림을 자르는지 본다.
 *
 * 그림이 없을 때 서는 실루엣은 원본이 넥슨 그림처럼 왼쪽을 봐서, 뒤집는 자리에서는 캐릭터와 함께 뒤집는지 본다.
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

function silhouetteStyle(face: React.JSX.Element): string {
  return /<img[^>]*style="([^"]*)"/.exec(renderToStaticMarkup(face))?.[1] ?? ''
}

describe('그림이 없는 얼굴의 실루엣', () => {
  it('`mirrored` 가 없으면 원본 그대로 왼쪽을 본다', () => {
    const style = silhouetteStyle(<CharacterFace imageUrl={null} name="아델" size={60} />)

    // 배율 1. 머리 중심 x 86 이 원 가운데(30)에 선다.
    expect(style).toContain('left:-56px')
    expect(style).not.toContain('scaleX')
  })

  it('`mirrored` 면 뒤집고 머리는 원 가운데에 남긴다', () => {
    const style = silhouetteStyle(<CharacterFace imageUrl={null} name="아델" size={60} overFrame mirrored />)

    // 뒤집으면 머리 중심이 180 - 86 = 94 로 간다.
    expect(style).toContain('left:-64px')
    expect(style).toContain('transform:scaleX(-1)')
  })
})
