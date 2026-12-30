/**
 * 시트의 고르는 칸(`SelectRow`).
 *
 * 고른 값은 알약이 아니라 다른 칸의 값과 같은 글자다. 안 골랐으면 그 자리에 자리표시자가 선다.
 */
import { act, fireEvent, within } from '@testing-library/react-native'

import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { resetNexonMaintenanceForTest, useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { Text } from '../../../components/atoms'
import { renderAtom, renderOverlay } from '../../../components/__tests__/render-atom'
import { AmountInput, CharacterField, FieldRow, OwnerField, QuantityStepper, SelectRow, TextField } from '../sheet-fields'

const 보기 = [
  { value: null, label: '선택 안함' },
  { value: 'ocid-1', label: '루디' },
  { value: 'ocid-2', label: '아델' },
]

async function 그리기(selected: string | null, onSelect = jest.fn()) {
  return await renderOverlay(
    <SelectRow
      testID="row"
      label="캐릭터"
      placeholder="캐릭터 선택"
      options={보기}
      selected={selected}
      onSelect={onSelect}
    />,
  )
}

describe('SelectRow', () => {
  it('안 골랐으면 자리표시자가 값 자리에 선다', async () => {
    const view = await 그리기(null)

    expect(view.getByTestId('row-value')).toHaveTextContent('캐릭터 선택')
  })

  it('고른 값의 이름이 값 자리에 글자로 선다', async () => {
    const view = await 그리기('ocid-2')

    expect(view.getByTestId('row-value')).toHaveTextContent('아델')
  })

  it('목록에 없는 값이면 자리표시자로 돌아간다', async () => {
    const view = await 그리기('ocid-9')

    expect(view.getByTestId('row-value')).toHaveTextContent('캐릭터 선택')
  })

  it('칸을 눌러 목록을 열고 보기를 누르면 그 값을 넘긴다', async () => {
    const onSelect = jest.fn()
    const view = await 그리기(null, onSelect)

    await act(async () => {
      fireEvent.press(view.getByTestId('row-open'))
    })
    await act(async () => {
      fireEvent.press(view.getByTestId('row-option-ocid-1'))
    })

    expect(onSelect).toHaveBeenCalledWith('ocid-1')
  })
})

// 이름을 아는 추적 캐릭터만 칸에 선다. 점검 중인 새 기기에는 그런 캐릭터가 없을 수 있다.
describe('캐릭터 칸의 자리표시자', () => {
  const 문구 = 'API 점검이 끝나면 고를 수 있습니다'
  const 루디 = { ocid: 'ocid-1', name: '루디', worldKey: null }

  beforeEach(resetNexonMaintenanceForTest)

  async function 자리표시자(characters: (typeof 루디)[], accounts: { accountId: string; label: string }[] = []): Promise<string[]> {
    const props = { characters, selected: null, onSelect: jest.fn() }
    const view = await renderOverlay(
      <>
        <CharacterField testID="character" {...props} />
        <OwnerField testID="owner" accounts={accounts} {...props} />
      </>,
    )
    return ['character-value', 'owner-value'].map((id) => String(view.getByTestId(id).props.children))
  }

  it('점검 중이고 고를 캐릭터가 하나도 없으면 점검이 끝나면 고를 수 있다고 말한다', async () => {
    useNexonMaintenanceStore.setState({ active: true })

    expect(await 자리표시자([])).toEqual([문구, 문구])
  })

  it('점검이 아니면 고를 캐릭터가 없어도 그대로다', async () => {
    expect(await 자리표시자([])).toEqual(['캐릭터 선택', '캐릭터 선택'])
  })

  it('점검 중이어도 고를 캐릭터가 있으면 그대로다', async () => {
    useNexonMaintenanceStore.setState({ active: true })

    expect(await 자리표시자([루디])).toEqual(['캐릭터 선택', '캐릭터 선택'])
  })

  it('메이플 ID 를 고를 수 있는 칸은 메이플 ID 가 있으면 그대로다', async () => {
    useNexonMaintenanceStore.setState({ active: true })

    expect(await 자리표시자([], [{ accountId: 'account-a', label: '메이플 ID 1' }])).toEqual([문구, '캐릭터 선택'])
  })
})

describe('SelectRow 의 아이콘 · 레벨 · 보유', () => {
  const 엠블럼 = { uri: 'file:///worlds/scania.png', width: 16, height: 16 }
  const decorOf = (value: string) =>
    value === 'ocid-1' ? { icon: 엠블럼, iconSize: 16, level: 294, listNotes: [{ id: 'fragment', name: '솔 에르다 조각', iconAssetId: null, text: '42개', widest: '120개' }] } : { icon: null, iconSize: 16 }

  async function 꾸민줄(selected: string | null) {
    const view = await renderOverlay(
      <SelectRow
        testID="row"
        label="캐릭터"
        placeholder="캐릭터 선택"
        options={보기}
        selected={selected}
        onSelect={jest.fn()}
        decorOf={decorOf}
      />,
    )
    await act(async () => {
      fireEvent.press(view.getByTestId('row-open'))
    })
    return view
  }

  it('닫힌 줄과 목록 줄이 같은 아이콘 · 레벨 · 이름을 세운다', async () => {
    const view = await 꾸민줄('ocid-1')

    expect(view.getByTestId('row-value-icon').props.source).toEqual(엠블럼)
    expect(view.getByTestId('row-value-level')).toHaveTextContent('Lv.294')
    expect(view.getByTestId('row-value')).toHaveTextContent('루디')
    expect(view.getByTestId('row-option-ocid-1-icon').props.source).toEqual(엠블럼)
    expect(view.getByTestId('row-option-ocid-1-level')).toHaveTextContent('Lv.294')
  })

  it('`보유` 는 목록 줄에만 서고 닫힌 줄에는 없다', async () => {
    const view = await 꾸민줄('ocid-1')

    expect(within(view.getByTestId('row-option-ocid-1-note')).getByLabelText('솔 에르다 조각 42개')).toBeTruthy()
    expect(view.queryByTestId('row-value-note')).toBeNull()
  })

  it('아이콘이 없는 값과 `선택 안함` 은 글자만 선다', async () => {
    const view = await 꾸민줄('ocid-2')

    expect(view.queryByTestId('row-value-icon')).toBeNull()
    expect(view.queryByTestId('row-option-ocid-2-icon')).toBeNull()
    expect(view.queryByTestId('row-option--icon')).toBeNull()
    expect(view.getByTestId('row-option-')).toHaveTextContent('선택 안함')
  })
})

// 칸 상자가 44 인데 값 글자 줄(20)만 눌리면 칸 이름이나 위아래를 눌렀을 때 아무 일도 없다.
describe('칸 상자 전체가 누르는 자리다', () => {
  afterEach(() => {
    useInputCardStore.setState({ request: null })
  })

  function 금액칸(disabled = false) {
    return (
      <FieldRow label="금액">
        <AmountInput testID="amount" label="금액" value="" onChange={jest.fn()} disabled={disabled} />
        <Text>메소</Text>
      </FieldRow>
    )
  }

  it.each(['금액', '메소'])('금액 칸의 `%s` 글자를 누르면 그 칸의 입력 카드가 열린다', async (글자) => {
    const view = await renderAtom(금액칸())

    fireEvent.press(view.getByText(글자))

    expect(useInputCardStore.getState().request?.label).toBe('금액')
  })

  it('글자 칸도 칸 이름을 누르면 그 칸의 입력 카드가 열린다', async () => {
    const view = await renderAtom(
      <FieldRow label="내용">
        <TextField testID="name" label="내용" placeholder="내용 입력" value="" onChange={jest.fn()} />
      </FieldRow>,
    )

    fireEvent.press(view.getByText('내용'))

    expect(useInputCardStore.getState().request).toMatchObject({ label: '내용', text: true })
  })

  it('막힌 금액 칸은 칸 이름을 눌러도 카드가 열리지 않는다', async () => {
    const view = await renderAtom(금액칸(true))

    fireEvent.press(view.getByText('금액'))

    expect(useInputCardStore.getState().request).toBeNull()
  })

  // 스테퍼의 − · + 를 살짝 빗나가게 누른 것이 카드를 열면 안 된다(사용자 선택).
  it('스테퍼만 선 칸은 칸 이름을 눌러도 카드가 열리지 않는다', async () => {
    const view = await renderAtom(
      <FieldRow label="수량">
        <QuantityStepper label="수량" value="1" onChange={jest.fn()} max={5} />
      </FieldRow>,
    )

    fireEvent.press(view.getByText('수량'))

    expect(useInputCardStore.getState().request).toBeNull()
  })
})
