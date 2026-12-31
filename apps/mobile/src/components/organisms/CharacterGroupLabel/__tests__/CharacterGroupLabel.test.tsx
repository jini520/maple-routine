// 캐릭터 카드 왼쪽의 얼굴 · 이름 열. 폭 40 을 넘는 이름은 두 줄로 나눈다.
import { fireEvent, type RenderResult } from '@testing-library/react-native'

import { __resetTextScaleForTest, setTextScale } from '@maple-routine/core/features/text-size/scale'
import { flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import { __resetNameWidthsForTest } from '../../../molecules/CharacterName/name-widths'
import { CharacterGroupLabel } from '../CharacterGroupLabel'

/** 글자 하나를 `perChar` 폭으로 잰 것처럼 레이아웃 이벤트를 쏜다 */
async function 재기(view: RenderResult, perChar: number): Promise<void> {
  for (const probe of view.queryAllByTestId('character-name-probe', { includeHiddenElements: true })) {
    const width = Array.from(String(probe.props.children)).length * perChar
    await fireEvent(probe, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 15 } } })
  }
}

beforeEach(() => {
  __resetNameWidthsForTest()
  __resetTextScaleForTest()
})

it('네 글자 이름은 한 줄이다', async () => {
  const view = await renderAtom(<CharacterGroupLabel name="가나다라" imageUrl={null} />)
  await 재기(view, 9)

  expect(view.getByTestId('character-name').props.children).toBe('가나다라')
})

// 한 줄로 자르면 다섯 글자 이름부터 끝이 보이지 않는다.
it('열 폭을 넘는 이름은 반에서 나눠 두 줄로 적고, 읽어 주는 이름은 나누지 않는다', async () => {
  const view = await renderAtom(<CharacterGroupLabel name="가나다라마" imageUrl={null} />)
  await 재기(view, 9)

  expect(view.getByTestId('character-name').props.children).toBe('가나다\n라마')
  expect(view.getByTestId('character-name').props.accessibilityLabel).toBe('가나다라마')
})

it('두 줄로도 넘치는 이름은 열 폭에서 자른다', async () => {
  const view = await renderAtom(<CharacterGroupLabel name="가나다라마바사아자차카타" imageUrl={null} />)
  await 재기(view, 9)

  const name = view.getByTestId('character-name')
  expect(name.props.children).toBe('가나다라\n마바사아자차카타')
  expect(name.props.numberOfLines).toBe(2)
  expect(flattenStyle(name.props.style).width).toBe(40)
})

// 열 폭이 글자 크기를 따라 넓어지지 않아서, 배수를 막지 않으면 네 글자 이름도 두 줄이 된다.
it('글자 배수는 1.1 까지만 커진다', async () => {
  const sizeAt = async (scale: number): Promise<unknown> => {
    setTextScale(scale)
    const view = await renderAtom(<CharacterGroupLabel name="가나다라" imageUrl={null} />)
    const { fontSize } = flattenStyle(view.getByTestId('character-name').props.style)
    await view.unmount()
    return fontSize
  }

  expect(await sizeAt(1.3)).toBe(await sizeAt(1.1))
  expect(await sizeAt(1.1)).toBeGreaterThan((await sizeAt(1)) as number)
})
