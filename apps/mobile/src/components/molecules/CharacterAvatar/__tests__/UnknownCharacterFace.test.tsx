// 실루엣 머리는 넥슨 룩 얼굴보다 커서 `lib/face-crop` 표로 자르면 머리 안쪽만 잡혀 흰 덩어리가 된다.
import { findAllOfType, flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import { UnknownCharacterFace } from '../UnknownCharacterFace'

describe('UnknownCharacterFace', () => {
  it('실루엣은 머리와 어깨까지 원에 들어오게 자른다', async () => {
    const view = await renderAtom(<UnknownCharacterFace size={36} />)

    // 180px 그림에서 (86, 95) 중심의 60px 박스가 36px 원을 채운다. 배율 0.6.
    expect(flattenStyle(findAllOfType(view.toJSON(), 'Image')[0].props.style)).toMatchObject({
      width: 108,
      height: 108,
      left: -33.6,
      top: -39,
    })
    expect(flattenStyle(findAllOfType(view.toJSON(), 'Image')[0].props.style).transform).toBeUndefined()
  })

  // 요소의 중심을 축으로 뒤집어 원본 x 86 이 94 로 간다. 자리를 그대로 두면 머리가 원 안에서 옆으로 쏠린다.
  it('`mirrored` 면 실루엣을 뒤집고 머리는 원 가운데에 남긴다', async () => {
    const view = await renderAtom(<UnknownCharacterFace size={36} mirrored />)

    const style = flattenStyle(findAllOfType(view.toJSON(), 'Image')[0].props.style)
    expect(style.transform).toEqual([{ scaleX: -1 }])
    expect(style.left).toBeCloseTo(18 - 94 * 0.6)
    expect(style.top).toBe(-39)
  })
})
