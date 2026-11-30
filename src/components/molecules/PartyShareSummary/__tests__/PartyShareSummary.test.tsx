// 파티 분배를 적고 모달로 보내는 줄.
//
// 배지 하나가 상태를 말한다. `솔로` · `파티 3인` · `67%` · `제외` 넷 중 하나이고 `67%` 는 결정석 몫이다.
// 비율이 결정석에만 있어 무엇의 비율인가를 물을 일이 없다.

import { fireEvent, within } from '@testing-library/react-native'

import { flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import { PartyShareSummary } from '../PartyShareSummary'

const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }
const 이대일 = { myShare: 2, sharesTotal: 3, splitFeePercent: 3 }
// 연필은 꾸밈이라 읽히지 않는다. 찾을 때 숨은 요소까지 본다.
const HIDDEN = { includeHiddenElements: true }

describe('PartyShareSummary', () => {
  it('균등이고 둘 이상이면 파티 n인 배지다', async () => {
    const { getByTestId } = await renderAtom(
      <PartyShareSummary label="스우" partySize={3} crystal={EVEN} onPress={jest.fn()} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('파티 3인')
  })

  // 혼자면 인원을 세지 않는다. `파티 1인` 은 파티가 아니다.
  it('혼자면 솔로다', async () => {
    const { getByText } = await renderAtom(
      <PartyShareSummary label="스우" partySize={1} crystal={EVEN} onPress={jest.fn()} />,
    )

    expect(getByText('솔로')).toBeTruthy()
  })

  // 비율을 쓰면 인원이 몫을 못 말한다. 배지가 값 쪽으로 넘어간다.
  it('비율이면 결정석 몫 하나만 적는다', async () => {
    const { getByTestId, queryByText } = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={이대일} onPress={jest.fn()} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('66.667%')
    expect(queryByText('결정석')).toBeNull()
    expect(queryByText('파티 2인')).toBeNull()
  })

  // 두 크기가 같은 수를 말한다. 카드만 반올림하면 같은 비율이 화면마다 다른 수로 보인다(사용자 지정).
  it('sm 도 소수 셋째 자리까지 적는다', async () => {
    const 작은 = await renderAtom(
      <PartyShareSummary
        label="스우"
        partySize={2}
        crystal={이대일}
        size="sm"
        onPress={jest.fn()}
      />,
    )

    expect(작은.getByText('66.667%')).toBeTruthy()
  })

  // 보스 수익 카드는 금액과 한 줄을 나눠 쓴다. 이 줄이 커지면 카드가 통째로 커진다.
  it('sm 은 배지를 줄인다', async () => {
    const 기본 = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={이대일} onPress={jest.fn()} />,
    )
    const 작은 = await renderAtom(
      <PartyShareSummary
        label="스우"
        partySize={2}
        crystal={이대일}
        size="sm"
        onPress={jest.fn()}
      />,
    )

    const 크기 = (view: typeof 기본): number =>
      flattenStyle(view.getByText('66.667%').props.style).fontSize as number

    expect(크기(작은)).toBeLessThan(크기(기본))
  })

  it('고칠 수 없는 행에는 변경이 없다', async () => {
    const { queryByLabelText } = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={EVEN} disabled onPress={jest.fn()} />,
    )

    expect(queryByLabelText('스우 파티 인원과 비율 변경')).toBeNull()
  })

  // 배지가 행의 가장자리에 붙고 `변경` 은 그 안쪽에 선다. 그래야 행마다 값의 자리가 맞는다.
  it('오른쪽에 붙으면 `변경` 이 배지 왼쪽에, 왼쪽에 붙으면 배지 오른쪽에 선다', async () => {
    const 차례 = (view: Awaited<ReturnType<typeof renderAtom>>): string[] =>
      view
        .getByTestId('party-share-summary')
        .children.map((node) => (typeof node !== 'string' && node.props.role === 'button' ? '변경' : '배지'))

    const 오른쪽 = await renderAtom(<PartyShareSummary label="스우" partySize={2} crystal={EVEN} side="end" onPress={jest.fn()} />)
    const 왼쪽 = await renderAtom(<PartyShareSummary label="스우" partySize={2} crystal={EVEN} onPress={jest.fn()} />)

    expect(차례(오른쪽)).toEqual(['변경', '배지'])
    expect(차례(왼쪽)).toEqual(['배지', '변경'])
  })
})

// 보스 관리 카드. `변경` 글자 옆의 배지는 눌러야 할 것으로 안 보였다(사용자). 연필이 배지를 고칠 수 있다는 표시다.
describe('PartyShareSummary: 연필', () => {
  it('`변경` 글자 없이 연필과 배지가 한 버튼이고, 배지를 눌러도 연다', async () => {
    const onPress = jest.fn()
    const view = await renderAtom(
      <PartyShareSummary label="스우" partySize={3} crystal={EVEN} side="end" editMark="pencil" onPress={onPress} />,
    )

    expect(view.queryByText('변경')).toBeNull()
    const button = view.getByLabelText('스우 파티 인원과 비율 변경')
    expect(within(button).getByTestId('party-share-pencil', HIDDEN)).toBeTruthy()
    expect(within(button).getByTestId('party-share-badge')).toHaveTextContent('파티 3인')

    fireEvent.press(within(button).getByText('파티 3인'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  // 배지가 가장자리에 붙고 연필은 그 안쪽이다. `변경` 과 같은 규칙이다.
  it('오른쪽에 붙으면 연필이 배지 왼쪽에, 왼쪽에 붙으면 배지 오른쪽에 선다', async () => {
    const 차례 = (view: Awaited<ReturnType<typeof renderAtom>>): string[] =>
      view
        .getByLabelText('스우 파티 인원과 비율 변경')
        .children.map((node) => (typeof node !== 'string' && node.props.testID === 'party-share-pencil' ? '연필' : '배지'))

    const 오른쪽 = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={EVEN} side="end" editMark="pencil" onPress={jest.fn()} />,
    )
    const 왼쪽 = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={EVEN} editMark="pencil" onPress={jest.fn()} />,
    )

    expect(차례(오른쪽)).toEqual(['연필', '배지'])
    expect(차례(왼쪽)).toEqual(['배지', '연필'])
  })

  it('고칠 수 없는 행에는 연필도 버튼도 없다', async () => {
    const view = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={EVEN} editMark="pencil" disabled onPress={jest.fn()} />,
    )

    expect(view.queryByTestId('party-share-pencil', HIDDEN)).toBeNull()
    expect(view.queryByLabelText('스우 파티 인원과 비율 변경')).toBeNull()
  })
})

describe('PartyShareSummary: `제외`', () => {
  // 숨긴 인원을 적으면 모달에서 고칠 수 없는 값이 배지에 보인다.
  it('분배 방식 `제외` 면 인원 · 비율 대신 `제외` 하나를 적는다', async () => {
    const { getAllByText, getByTestId, queryByText } = await renderAtom(
      <PartyShareSummary label="스우" partySize={2} crystal={{ ...이대일, excluded: true }} onPress={jest.fn()} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('제외')
    expect(getAllByText('제외')).toHaveLength(1)
    expect(queryByText('66.667%')).toBeNull()
  })

  it('한도를 넘긴 처치는 인원 배지 옆에 `제외` 배지를 붙인다', async () => {
    const { getByTestId } = await renderAtom(
      <PartyShareSummary label="스우" partySize={3} crystal={EVEN} overCrystalLimit onPress={jest.fn()} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('파티 3인')
    expect(getByTestId('party-share-over-limit-badge')).toHaveTextContent('제외')
  })
})
