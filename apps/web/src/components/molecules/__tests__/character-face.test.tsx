/** 그림이 없을 때 서는 실루엣의 방향. 원본이 넥슨 그림처럼 왼쪽을 봐서, 뒤집는 자리에서는 캐릭터와 함께 뒤집는다. */
import { renderToStaticMarkup } from 'react-dom/server'

import { CharacterFace } from '../CharacterFace'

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
