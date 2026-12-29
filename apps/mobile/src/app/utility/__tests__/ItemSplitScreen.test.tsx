// 아이템 분배 계산기 화면.
//
// 계산 자체의 불변식은 `lib/__tests__/item-split.test.ts` 가 진다. 여기서 보는 것은 **배선**이다.
// 어느 입력이 어느 인자로 가는가, 그리고 결과가 없는 두 자리(1인 파티· 판매가 0)에서 화면이
// 숫자 대신 무엇을 말하는가.

import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { clearFocusedInput, flattenStyle, lastFocusedInput, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { ItemSplitScreen } from '../ItemSplitScreen'
import { transferPerMember } from '@maple-routine/core/lib/cashbook/item-split'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { __resetMesoUnitsForTest, mesoUnitOf } from '@maple-routine/core/features/input-card/meso-unit'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { setClipboardPort } from '@maple-routine/core/native/ports'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))

const mockedUseScreenNavigation = jest.mocked(useScreenNavigation)
const goBack = jest.fn()

beforeEach(() => {
  mockedUseScreenNavigation.mockReturnValue({ goBack } as unknown as ReturnType<
    typeof useScreenNavigation
  >)
})

afterEach(() => {
  jest.clearAllMocks()
})

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

async function typeSalePrice(view: Rendered, digits: string): Promise<void> {
  await act(async () => {
    fireEvent.changeText(view.getByLabelText('판매가'), digits)
  })
}

/** 수수료 줄(`판매` · `분배`)의 세그먼트 조각. 두 줄이 같은 글자(`3%` · `5%`)를 쓴다. */
function feeOption(view: Rendered, row: '판매' | '분배', percent: '3%' | '5%'): AtomElement {
  return within(view.getByTestId(`item-split-fee-${row}`)).getByLabelText(percent)
}

function transferText(view: Rendered): string {
  return view.getByTestId('item-split-transfer').props.children as string
}

function pressableOf(node: AtomElement | null): AtomElement {
  let current = node
  while (current !== null && current.props.role !== 'button') current = current.parent
  if (current === null) throw new Error('누를 수 있는 자리를 찾지 못했다')
  return current
}

describe('ItemSplitScreen: 골격', () => {
  // 판매가 칸이 iOS 에서 키보드에 덮이고, 키보드가 뜬 동안 첫 탭이 먹혔다.
  it('입력 칸이 있는 화면이라 셸이 키보드를 챙긴다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    expect(view.getByTestId('screen-scroll').props.keyboardShouldPersistTaps).toBe('handled')
  })
})

describe('ItemSplitScreen: 결과', () => {
  // 기본값은 **2인**· 판매 3%· 분배 3% 다. ⌊97,000,000,000 / 197⌋.
  //  표의 6인 예시는 `lib/__tests__/item-split.test.ts` 가 고정한다.
  it('판매가 10억을 넣으면 492,385,786 을 보내라고 한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await typeSalePrice(view, '1000000000')

    expect(transferText(view)).toBe('492,385,786')
  })

  // 분배 수수료가 오르면 **더 많이** 보내야 받는 사람 손에 같은 금액이 남는다. 이 방향이
  // 뒤집히면 계산기가 정반대 조언을 하는 것이다.
  it('분배 수수료를 5% 로 올리면 보낼 금액이 는다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(feeOption(view, '분배', '5%'))

    expect(transferText(view)).toBe('497,435,897')
  })

  // 판매 수수료는 정산 대상 자체를 줄이므로 보낼 금액도 준다.
  it('판매 수수료를 5% 로 올리면 보낼 금액이 준다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(feeOption(view, '판매', '5%'))

    expect(transferText(view)).toBe('482,233,502')
  })

  it('파티원 수를 늘리면 1인당 보낼 금액이 준다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('분배 파티원 수 증가'))

    // 3인· 판매 3%· 분배 3%: ⌊97,000,000,000 / 297⌋
    expect(transferText(view)).toBe('326,599,326')
  })
})

describe('ItemSplitScreen: 분배 방식', () => {
  async function typePercent(view: Rendered, text: string): Promise<void> {
    await act(async () => {
      fireEvent.changeText(view.getByLabelText('분배 비율 내 몫'), text)
    })
  }

  // 비율은 `나 : 나머지` 두 쪽이라 파티원 수가 식에 안 들어간다. 그래서 줄째 갈아 끼운다.
  it('비율을 고르면 파티원 수 대신 분배 비율 % 를 50 에서 받고, 기본으로 돌아오면 파티원 수가 그대로다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await press(view.getByLabelText('분배 파티원 수 증가'))

    const split = within(view.getByTestId('item-split-split'))

    await press(split.getByLabelText('비율'))
    expect(view.queryByLabelText('분배 파티원 수 증가')).toBeNull()
    expect(view.getByLabelText('분배 비율 내 몫').props.value).toBe('50')

    await press(split.getByLabelText('기본'))
    expect(view.queryByLabelText('분배 비율 내 몫')).toBeNull()
    expect(view.getByText('3')).toBeTruthy()
  })

  // 비율은 늘 비율이다(사용자 지정). 파티원 수를 바꿔 둔 뒤 50% 를 골라도 그 수로 나누지 않는다.
  it('파티원 수를 3 으로 바꿔 둔 뒤 비율 50% 를 골라도 2명 기준으로 센다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')
    await press(view.getByLabelText('분배 파티원 수 증가'))

    await press(within(view.getByTestId('item-split-split')).getByLabelText('비율'))

    // 2인 · 판매 3% · 분배 3%: ⌊97,000,000,000 / 197⌋
    expect(transferText(view)).toBe('492,385,786')
  })

  it('친 % 로 보낼 금액을 센다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')
    await press(within(view.getByTestId('item-split-split')).getByLabelText('비율'))

    await typePercent(view, '85')

    // 판매 3% · 분배 3% · 내 몫 85000 / 100000 의 보낼 금액이다.
    expect(transferText(view)).toBe(
      (
        transferPerMember({
          salePriceMeso: 1_000_000_000,
          partySize: 2,
          saleFeePercent: 3,
          splitFeePercent: 3,
          myShare: 85_000,
          sharesTotal: 100_000,
        }) ?? 0
      ).toLocaleString(),
    )
  })

  it('넷째 자리와 100 을 넘는 값은 % 칸에 들어가지 않는다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await press(within(view.getByTestId('item-split-split')).getByLabelText('비율'))

    await typePercent(view, '33.333')
    await typePercent(view, '33.3333')
    expect(view.getByLabelText('분배 비율 내 몫').props.value).toBe('33.333')

    await typePercent(view, '101')
    expect(view.getByLabelText('분배 비율 내 몫').props.value).toBe('33.333')
  })

  // 두 줄의 높이가 다르면 세그먼트를 누를 때마다 아래 카드가 위아래로 뛴다.
  it('기본 줄과 비율 줄의 높이가 같다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    const heightOf = (): unknown => flattenStyle(view.getByTestId('item-split-split-body').props.style).height

    const base = heightOf()
    await press(within(view.getByTestId('item-split-split')).getByLabelText('비율'))

    expect(base).toBeDefined()
    expect(heightOf()).toBe(base)
  })
})

describe('ItemSplitScreen: 결과가 없는 두 자리', () => {
  it('판매가가 비어 있으면 숫자 대신 입력을 청한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    expect(view.queryByTestId('item-split-transfer')).toBeNull()
    expect(view.getByText('판매가를 입력하세요')).toBeTruthy()
  })

  // 1인이면 보낼 곳이 없다. `transferPerMember` 가 `null` 을 주는 경우는 이것뿐이다.
  it('파티원이 1인이면 나눌 것이 없다고 말한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('분배 파티원 수 감소'))

    expect(view.queryByTestId('item-split-transfer')).toBeNull()
    expect(view.getByText('혼자서는 나눌 것이 없습니다')).toBeTruthy()
  })
})

describe('ItemSplitScreen: 금액 입력', () => {
  // 칩이 자릿수 눈금이다. 키패드를 두 벌 만들지 않는 대신 이것을 가져왔다.
  it('단위 칩이 금액을 더한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await press(pressableOf(view.getByText('+1억')))
    await press(pressableOf(view.getByText('+1억')))

    expect(view.getByLabelText('판매가').props.value).toBe('200,000,000')
  })

  // 조건부로 그리면 첫 글자를 치는 순간 줄이 생겨 아래 카드가 통째로 밀린다.
  it('단위 줄은 금액이 비어 있어도 자리를 지킨다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    expect(view.getByTestId('item-split-sale-price-units').props.children).toBe(' ')

    await typeSalePrice(view, '100000000')

    expect(view.getByTestId('item-split-sale-price-units').props.children).toBe('1억')
  })

  // 상한을 넘기면 `N × 100` 이 안전 정수를 벗어나 계산이 조용히 틀린다.
  it('상한을 넘는 입력은 상한에서 멈춘다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await typeSalePrice(view, '99999999999999999')

    expect(view.getByLabelText('판매가').props.value).toBe('9,999,999,999,999')
  })
})

describe('ItemSplitScreen: 판매가 단위', () => {
  beforeEach(() => {
    installFakePreferences()
    __resetMesoUnitsForTest()
  })

  it('억으로 친 판매가도 메소로 셈한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await press(view.getByLabelText('억'))
    await typeSalePrice(view, '10')

    expect(transferText(view)).toBe('492,385,786')
  })

  it('끝수를 소수로 친다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await press(view.getByLabelText('억'))
    await typeSalePrice(view, '99.9')

    expect(view.getByLabelText('판매가').props.value).toBe('99.9')
    expect(view.getByTestId('item-split-sale-price-units').props.children).toBe('99억 9천만')
  })

  it('단위를 바꿔도 금액은 그대로다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('억'))

    expect(view.getByLabelText('판매가').props.value).toBe('10')
    expect(transferText(view)).toBe('492,385,786')
  })

  it('고른 단위를 기억한다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await press(view.getByLabelText('만'))

    expect(mesoUnitOf('itemSplit')).toBe('man')
  })
})

describe('ItemSplitScreen: 정산 금액 복사', () => {
  /** 클립보드에 들어간 글자. 거절하는 기기에서는 비어 있다. */
  let copied: string[]
  /** 클립보드에 넣으면 OS 가 스스로 알림을 띄우는 기기(안드로이드 13 이상)인지. */
  let announcesCopy: boolean
  /** OS 가 클립보드에 넣기를 거절하는지. */
  let rejects: boolean

  beforeEach(() => {
    copied = []
    announcesCopy = false
    rejects = false
    setClipboardPort({
      setText: async (text) => {
        if (rejects) throw new Error('클립보드 거절')
        copied.push(text)
      },
      announcesCopy: () => announcesCopy,
    })
  })

  function toastMessages(): string[] {
    return useToastStore.getState().toasts.map((toast) => toast.message)
  }

  // 다른 앱의 숫자 칸에 붙여 넣는 값이다. 쉼표나 `메소` 가 섞이면 그 칸이 값을 자르거나 거절한다.
  it('복사 아이콘을 누르면 화면의 정산 금액이 쉼표 없는 숫자로 클립보드에 들어간다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('정산 금액 복사'))

    expect(copied).toEqual([transferText(view).replaceAll(',', '')])
    expect(copied[0]).toMatch(/^[0-9]+$/)
    expect(toastMessages()).toEqual(['정산 금액을 복사했어요'])
  })

  // 안내 문구가 선 자리에는 복사할 금액이 없다.
  it('정산 금액 대신 안내 문구가 나오면 복사 아이콘이 없다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    expect(view.queryByLabelText('정산 금액 복사')).toBeNull()

    await typeSalePrice(view, '1000000000')
    await press(view.getByLabelText('분배 파티원 수 감소'))

    expect(view.queryByLabelText('정산 금액 복사')).toBeNull()
  })

  // 안드로이드 13 이상은 OS 가 복사 알림을 띄운다. 앱까지 띄우면 한 번 누른 것을 두 번 알린다.
  it('OS 가 복사를 알리는 기기에서는 성공 토스트를 띄우지 않는다', async () => {
    announcesCopy = true
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('정산 금액 복사'))

    expect(copied).toHaveLength(1)
    expect(toastMessages()).toEqual([])
  })

  // 실패하면 OS 알림이 뜨지 않는다. 앱이 알리지 않으면 사용자는 붙여 넣을 때에야 실패를 안다.
  it('클립보드에 넣지 못하면 OS 가 복사를 알리는 기기에서도 실패 토스트를 띄운다', async () => {
    announcesCopy = true
    rejects = true
    const view = await renderOverlay(<ItemSplitScreen />)
    await typeSalePrice(view, '1000000000')

    await press(view.getByLabelText('정산 금액 복사'))

    expect(toastMessages()).toEqual(['정산 금액을 복사하지 못했습니다'])
  })
})

// 판매가 상자는 56 인데 입력 칸은 36, % 숫자는 25 높이다. 보이는 상자와 줄 전체가 초점을 넘긴다.
describe('ItemSplitScreen: 누르는 자리', () => {
  beforeEach(clearFocusedInput)

  it('판매가 상자의 여백을 누르면 판매가 칸에 초점이 간다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)

    await press(view.getByTestId('item-split-sale-price-units'))

    expect(lastFocusedInput()?.['aria-label']).toBe('판매가')
  })

  it('`분배 비율` 줄의 이름을 누르면 % 칸에 초점이 간다', async () => {
    const view = await renderOverlay(<ItemSplitScreen />)
    await press(within(view.getByTestId('item-split-split')).getByLabelText('비율'))

    await press(within(view.getByTestId('item-split-split-body')).getByText('분배 비율'))

    expect(lastFocusedInput()?.['aria-label']).toBe('분배 비율 내 몫')
  })
})

describe('ItemSplitScreen 태블릿', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['세로', 820, 1180],
    ['가로', 1180, 820],
  ])('%s는 입력 카드 셋이 왼쪽, 정산 금액이 오른쪽이다', async (_, width, height) => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
    const view = await renderOverlay(<ItemSplitScreen />)
    const inputs = within(view.getByTestId('item-split-inputs'))
    const result = within(view.getByTestId('item-split-result'))

    expect(inputs.getByLabelText('판매가')).toBeTruthy()
    expect(inputs.getByTestId('item-split-split')).toBeTruthy()
    expect(inputs.getByTestId('item-split-fee-분배')).toBeTruthy()
    expect(inputs.queryByText('정산 금액')).toBeNull()
    expect(result.getByText('판매가를 입력하세요')).toBeTruthy()

    await typeSalePrice(view, '1000000000')
    expect(result.getByTestId('item-split-transfer')).toBeTruthy()
  })
})
