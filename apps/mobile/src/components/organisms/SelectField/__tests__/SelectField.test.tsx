/**
 * 라벨–값 줄 모양의 커스텀 드롭다운.
 *
 * **jest 는 레이아웃을 안 잰다**. `measureInWindow` 도 `onLayout` 도 안 오므로 목록은 늘
 * `opacity: 0` 이다(`AccountSelect` 테스트와 같은 사정). 여기서 지키는 것은 **내용과 배선**이고,
 * 어디에 앉는지는 `place-dropdown` 의 순수 함수 테스트가 든다.
 */
import { act, fireEvent } from '@testing-library/react-native'

import { CellButton, Text } from '../../../atoms'
import { renderOverlay } from '../../../__tests__/render-atom'
import { SelectField } from '../SelectField'

const 보기 = [
  { value: null, label: '선택 안함' },
  { value: 'ocid-1', label: '루디' },
  { value: 'ocid-2', label: '아델' },
] as const

async function 그리기(selected: string | null = null, onSelect = jest.fn()) {
  const view = await renderOverlay(
    <SelectField
      label="캐릭터"
      options={보기}
      selected={selected}
      onSelect={onSelect}
      testID="pick"
    />,
  )
  return { view, onSelect }
}

async function 누르기(view: Awaited<ReturnType<typeof renderOverlay>>, testID: string) {
  await act(async () => {
    fireEvent.press(view.getByTestId(testID))
  })
}

describe('SelectField', () => {
  it('고른 것을 줄에 적는다. 안 골랐으면 그 라벨이 곧 값이다', async () => {
    const { view } = await 그리기(null)

    expect(view.getByTestId('pick-trigger')).toHaveTextContent('캐릭터선택 안함')
  })

  // 좁은 글자 하나가 아니라 **줄 전체**가 눌린다.
  it('줄을 누르면 목록이 열린다', async () => {
    const { view } = await 그리기()

    expect(view.queryByTestId('pick-list')).toBeNull()

    await 누르기(view, 'pick-trigger')

    expect(view.getByTestId('pick-list')).toBeTruthy()
    expect(view.getByTestId('pick-trigger').props.accessibilityState?.expanded).toBe(true)
  })

  it('고르면 그 값을 주고 닫는다', async () => {
    const { view, onSelect } = await 그리기()
    await 누르기(view, 'pick-trigger')

    await 누르기(view, 'pick-option-ocid-1')

    expect(onSelect).toHaveBeenCalledWith('ocid-1')
    expect(view.queryByTestId('pick-list')).toBeNull()
  })

  // `null` 도 키가 되어야 한다. 목록의 첫 칸이 대개 그것이다.
  it('**안 고름** 도 고를 수 있다', async () => {
    const { view, onSelect } = await 그리기('ocid-1')
    await 누르기(view, 'pick-trigger')

    await 누르기(view, 'pick-option-')

    expect(onSelect).toHaveBeenCalledWith(null)
  })

  // 스크림이 없다. 잡기만 한다.
  it('바깥을 누르면 닫힌다', async () => {
    const { view } = await 그리기()
    await 누르기(view, 'pick-trigger')

    await 누르기(view, 'pick-backdrop')

    expect(view.queryByTestId('pick-list')).toBeNull()
  })

  // 목록이 갱신되는 순간 고른 값이 사라질 수 있다. 렌더 중에 던지지 않는다.
  it('고른 값이 목록에 없어도 안 죽는다', async () => {
    const { view } = await 그리기('사라진-ocid')

    expect(view.getByTestId('pick-trigger')).toHaveTextContent('캐릭터선택 안함')
  })

  // 심볼 드롭다운이 첫 호출부다. 보기가 든 묶음 이름이 바뀌는 자리마다 라벨 줄이 하나 선다.
  it('보기에 묶음이 있으면 묶음이 바뀌는 자리마다 라벨 줄을 세운다. 라벨은 못 누른다', async () => {
    const view = await renderOverlay(
      <SelectField
        label="심볼"
        options={[
          { value: 'a1', label: '소멸의 여로', group: '아케인 심볼' },
          { value: 'a2', label: '츄츄 아일랜드', group: '아케인 심볼' },
          { value: 'b1', label: '세르니움', group: '어센틱 심볼' },
        ]}
        selected={null}
        onSelect={jest.fn()}
        testID="pick"
      />,
    )
    await 누르기(view, 'pick-trigger')

    const labels = view.getAllByTestId(/^pick-group-/).map((node) => node.props.children)
    expect(labels).toEqual(['아케인 심볼', '어센틱 심볼'])
    expect(view.getByTestId('pick-group-아케인 심볼').props.role).toBeUndefined()
  })
})

// 닫힌 줄에 테두리가 없다(펼친 목록은 jest 가 자리를 안 재서 그려지지 않는다). 높은 줄(`tall`)은 보스 추가처럼 시트 바탕 위에 바로 서는 자리다.
describe('테두리와 높이', () => {
  const styleOf = (view: Awaited<ReturnType<typeof renderOverlay>>) =>
    Object.assign({}, ...[view.getByTestId('pick-trigger').props.style].flat())

  it('닫힌 줄에 테두리가 없고 높이는 40 이상이다', async () => {
    const { view } = await 그리기()

    expect(styleOf(view).borderWidth ?? 0).toBe(0)
    expect(styleOf(view).minHeight).toBe(40)
  })

  it('tall 은 48 이상이다', async () => {
    const view = await renderOverlay(
      <SelectField label="캐릭터" options={보기} selected={null} onSelect={jest.fn()} testID="pick" tall />,
    )

    expect(styleOf(view).borderWidth ?? 0).toBe(0)
    expect(styleOf(view).minHeight).toBe(48)
  })
})

// 상자가 보이는데 안쪽 누르개만 눌리면 상자 여백을 눌렀을 때 아무 일도 없다.
describe('`renderTrigger` 상자의 누르는 자리', () => {
  async function 꾸민상자(disabled: boolean) {
    return await renderOverlay(
      <SelectField
        label="캐릭터"
        options={보기}
        selected={null}
        onSelect={jest.fn()}
        testID="pick"
        boxClassName="rounded-[10px] bg-card-inset px-3 py-2"
        renderTrigger={(open) => (
          <CellButton role="button" aria-label="캐릭터" disabled={disabled} onPress={open}>
            <Text>캐릭터 선택</Text>
          </CellButton>
        )}
      />,
    )
  }

  it('상자의 여백을 누르면 목록이 열린다', async () => {
    const view = await 꾸민상자(false)

    await 누르기(view, 'pick-trigger')

    expect(view.getByTestId('pick-list')).toBeTruthy()
  })

  it('안쪽 누르개가 막히면 상자를 눌러도 목록이 열리지 않는다', async () => {
    const view = await 꾸민상자(true)

    await 누르기(view, 'pick-trigger')

    expect(view.queryByTestId('pick-list')).toBeNull()
  })
})
