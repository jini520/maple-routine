// 웹 고가 드롭 연출에서 그림이 아니면 못 보는 것. 프레임을 모두 미리 깔아 두는 구조, 그림을 받기 전의 모습, 가산 합성이 걸린 자리다.
// 재생 순서와 장 위치는 앱과 같은 core `drop-effect-player.test.ts` · `drop-effect-layout.spec.ts` 가 본다.
import { dropEffectFrames } from '@maple-routine/core/features/drop-effect/drop-effect-layout'
import { renderToStaticMarkup } from 'react-dom/server'

import { DropEffectOverlay } from '../DropEffectOverlay'

const noop = () => {}
const markup = () => renderToStaticMarkup(<DropEffectOverlay itemKey="black_boss_ring_box" onClose={noop} />)

/** 그 층의 여는 태그 */
function layerTag(html: string, layer: string): string {
  const tag = new RegExp(`<div[^>]*data-drop-layer="${layer}"[^>]*>`).exec(html)
  if (tag === null) throw new Error(`${layer} 층이 없다`)
  return tag[0]
}

describe('웹 고가 드롭 연출', () => {
  // 그림을 갈아 끼우면 아직 받지 않은 장에서 그 한 장이 통째로 빈다. 그래서 모든 장을 깔아 두고 한 장만 켠다.
  it('프레임을 모두 미리 깔고, 그림을 다 받기 전에는 한 장도 켜지 않으며 아이템도 없다', () => {
    const html = markup()
    const frames = dropEffectFrames()
    const total = frames.screen.length + frames.pre.length + frames.loop.length + frames.end.length

    expect(total).toBeGreaterThan(0)
    expect(html.match(/data-drop-frame=/g)).toHaveLength(total)
    expect(html.match(/data-drop-frame="[^"]*"[^>]*opacity:1/g)).toBeNull()
    expect(html).not.toContain('data-drop-item')
  })

  // 쌓임 자리(z-index)를 가진 층은 그 안을 따로 섞는다. 블렌드를 그 안의 장에 걸면 배경과 섞이지 않아 검은 사각형이 그대로 보인다.
  it('가산 합성은 쌓임 자리를 가진 층에 걸리고 장에는 걸리지 않는다', () => {
    const html = markup()

    for (const layer of ['pillar', 'screen']) {
      const tag = layerTag(html, layer)
      expect(tag).toContain('mix-blend-mode:screen')
      expect(tag).toMatch(/z-index:\d/)
    }
    expect(html).not.toMatch(/<img[^>]*mix-blend/)
  })
})
