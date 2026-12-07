// 모든 페이지의 틀. 본문 밖 여백에 그린 것이 창 밖으로 나가도 페이지가 가로로 넘어가지 않고, 창이 본문보다 좁을 때만 본문을 다 보려고
// 넘어가는지 본다.
import { renderToStaticMarkup } from 'react-dom/server'

import { PageFrame } from '../PageFrame'

/** `w-[1200px]` · `min-w-[1200px]` 같은 글자에서 폭을 꺼낸다 */
function widthOf(classes: readonly string[], prefix: string): number | undefined {
  const name = classes.find((one) => one.startsWith(`${prefix}-[`))
  return name === undefined ? undefined : Number(name.slice(prefix.length + 2, -3))
}

describe('페이지 틀', () => {
  it('바깥 판이 창 밖으로 나간 것을 자르고 본문 폭보다 좁아지지 않아, 가로 스크롤은 창이 본문보다 좁을 때만 생긴다', () => {
    const markup = renderToStaticMarkup(
      <PageFrame topBar={null} noticeBar={null} footer={null}>
        본문
      </PageFrame>,
    )
    const [outer = [], frame = []] = [...markup.matchAll(/<div class="([^"]*)"/g)].map((match) => match[1].split(' '))
    expect(outer).toContain('overflow-x-clip')
    expect(frame).toContain('mx-auto')
    // 바깥 판이 본문보다 좁아질 수 있으면 좁은 창에서 본문 오른쪽이 잘려 넘겨도 볼 수 없다.
    expect(widthOf(frame, 'w')).toBe(1200)
    expect(widthOf(outer, 'min-w')).toBe(widthOf(frame, 'w'))
  })
})
