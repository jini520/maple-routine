// 수입 기록 시트.
//
// 지출 시트와 **폼이 통째로 다르다**. 1차에서 분류를 고르면 그 분류의 폼(`income/`)이 같은
// 시트에서 열린다.
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, { testID: 'sheet-backdrop', ...props }),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, props),
    // 넘긴 것을 그대로 돌려준다. 시트가 무엇을 넘겼는지는 프롭에서 본다.
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

// 자동 수수료가 읽는 등급 기록. 루디(ocid-1)는 다이아 ID, 아델(ocid-2)은 등급이 없는 ID 다.
jest.mock('@maple-routine/core/features/mvp-grade/fee-context', () => ({
  loadFeeContext: jest.fn(async () => ({
    histories: new Map([['A', [{ startDate: '2026-06-11', grade: 'diamond' }]]]),
    sightings: [
      { ocid: 'ocid-1', name: '루디', accountId: 'A', firstSeenOn: '2026-06-01', lastSeenOn: '2026-09-22' },
      { ocid: 'ocid-2', name: '아델', accountId: 'B', firstSeenOn: '2026-06-01', lastSeenOn: '2026-09-22' },
    ],
    fallbackOcid: 'ocid-1',
  })),
}))

import { NEXT_CORE, NEXT_REGION, seedCoreRegions, ULTIMA_CORE, ULTIMA_POLIS } from '@maple-routine/core/__fixtures__/game-data/core-regions'
import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { IncomeSheet } from '../IncomeSheet'
import { cashbookCategoriesTable } from '@maple-routine/core/lib/cashbook/categories'
import { huntingGroundsTable } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import type { IncomeRecord } from '@maple-routine/core/storage/income'

// 시트는 단계가 바뀌면 `StepVeil` 의 흐림을 300ms 동안 걷는다. 진짜 시계면 그 끝이 케이스가 끝나고
// 언마운트하기 전에 `act` 밖에서 와서 시트를 다시 그린다.
beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

/** 고르개가 실제로 고를 것이 있어야 고르기 전에는 저장이 꺼진다는 말에 뜻이 생긴다. */
const 캐릭터둘 = [
  // 레벨은 사냥 계산기가 쓴다. 둘의 레벨을 갈라 두어야 **창이 캐릭터를
  // 따라 움직이는가** 를 잴 수 있다.
  { ocid: 'ocid-1', name: '루디', level: 294, worldKey: 'scania' },
  { ocid: 'ocid-2', name: '아델', level: 210, worldKey: null },
]

/**
 * 시트를 열고 분류까지 고른다. 시트는 1차에서 분류를 먼저 묻는다.
 *
 * `pick` 에 `null` 을 주면 고르는 단계에서 멈춘다. 1차 시트 자체를 보는 케이스가 그렇다.
 */
async function 그리기(
  overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {},
  pick: 'hunting' | 'sol_erda_fragment' | 'hunt_loot_sale' | 'item_sale' | 'etc' | null = 'hunting',
) {
  const view = await 시트열기(overrides)
  if (pick !== null && overrides.editing === undefined) {
    await act(async () => {
      fireEvent.press(view.getByTestId(`income-sheet-category-${pick}`))
    })
  }
  return view
}

/** 머리의 `변경` 을 눌러 달력을 열고 그 날을 누른다. 보스 직접 완료 시트와 같은 부품이다. */
async function 날짜고르기(view: Awaited<ReturnType<typeof renderOverlay>>, dateKey: string): Promise<void> {
  for (const label of ['적는 날 고르기', dateKey, '확인']) {
    await act(async () => {
      fireEvent.press(view.getByLabelText(label))
    })
  }
}

async function 시트열기(overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {}) {
  return renderOverlay(
    <IncomeSheet
      dateKey="2026-08-23"
      // 오늘. 이 날 뒤로는 못 옮긴다. 앞뒤 이동을 재는 케이스가 있으므로 이틀 뒤로 둔다.
      todayDateKey="2026-08-25"
      // 가계부 화면이 갈 수 있는 가장 이른 날. 화면이 오늘에서 읽어 넘긴다.
      earliestDateKey="2025-02-27"
      characters={캐릭터둘}
      // 메이플 ID 보기는 그것을 보는 케이스만 준다.
      accounts={[]}
      lastPointRate={null}
      // 기본은 **0** 이다. 메획이 테스트가 세는 금액을 흔들지 않는다.
      // 메획이 든 계산은 아래 describe 가 값을 직접 준다.
      loadMesoRate={async () => ({ kind: 'read' as const, percent: 0 })}
      // 기억이 없는 상태가 기본이다. 자동 입력을 보는 케이스만 값을 준다.
      // 체크 셋도 기억이 없는 상태가 기본이다. 전부 꺼진 채 열린다.
      lastHunts={{}}
      // 친 메소 획득량이 없는 상태가 기본이다. 넥슨 값이 그대로 선다.
      typedMesoRates={{}}
      // 보관이 없는 상태가 기본이다. 정산을 보는 케이스만 값을 준다.
      loadFragmentStorage={async () => 0}
      loadHuntCoreStorage={async () => ({})}
      // 가져간 조각이 없는 상태가 기본이다. 최소 개수를 보는 케이스만 값을 준다.
      loadHuntFragmentFloor={async () => 0}
      loadHuntCoreFloors={async () => ({})}
      onSave={jest.fn()}
      onSaveMany={jest.fn()}
      onClose={jest.fn()}
      {...overrides}
    />,
  )
}

async function 이름으로누르기(view: Rendered, label: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(label))
  })
}

async function 아이디로누르기(view: Rendered, testID: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByTestId(testID))
  })
}

/**
 * 금액 칸의 성질(글자·자리표시자·키보드)을 보는 시트.
 *
 * 사냥은 **계산기**라 큰 숫자가 못 치는 합계다. 아이템 판매의 큰 숫자도 합계라 못 친다. `금액` 칸을
 * 직접 치는 분류는 기타 하나뿐이라 기타로 연다.
 */
async function 직접치는시트(): Promise<Rendered> {
  return 그리기({}, 'etc')
}

/**
 * 아이템 판매로 여는 시트. 1차에서 그 카드를 누르고 시작한다.
 */
async function 판매시트(
  overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {},
): Promise<Rendered> {
  return 그리기(overrides, 'item_sale')
}

/** 캐릭터까지 고른 아이템 판매 시트. 수수료 요율이 캐릭터의 ID 등급에서 와서 캐릭터를 골라야 저장된다. */
async function 고른판매시트(
  overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {},
  ocid = 'ocid-1',
): Promise<Rendered> {
  const view = await 판매시트(overrides)
  await 사슬고르기(view, ocid)
  return view
}

/** 수수료 줄의 `자동` 체크박스를 누른다. */
async function 자동누르기(view: Rendered): Promise<void> {
  await act(async () => {
    fireEvent.press(within(view.getByTestId('income-sheet-fee')).getByRole('checkbox'))
  })
}

/** 아이템 판매의 치는 자리는 **판매 대금 칸**이다. 그 칸은 입력 카드로 옮겨갔다. */
async function 대금치기(view: Rendered, text: string): Promise<void> {
  await 칸에치기(view, 'income-sheet-gross', text)
}

/** 아이디로 집은 칸에 치는 도우미. 큰 숫자가 아닌 폼 안의 입력들이다. */
async function 아이디로치기(view: Rendered, testID: string, text: string): Promise<void> {
  // 치는 칸이 입력 카드로 옮겨가는 중이라 두 종류가 섞여 있다. 어느 쪽인지는 `칸에치기` 가 판단한다.
  await 칸에치기(view, testID, text)
}

/**
 * 칸에 값을 넣는다. **칸이 `onChangeText` 를 받는지 보고 넣는 방법을 고른다.**
 *
 * 치는 칸이 입력 카드로 옮겨가는 중이라 두 종류가 섞여 있다. 옮겨간 칸은 줄이 누르개라 카드를
 * 열고 쳐서 확인해야 하고, 아직 안 옮긴 칸(사냥 수동 입력)은 줄에서 바로 친다. 폼이 하나씩
 * 옮겨갈 때 이 도우미는 안 고쳐도 된다.
 */
async function 칸에치기(view: Rendered, testID: string, text: string): Promise<void> {
  if (typeof view.getByTestId(testID).props.onChangeText === 'function') {
    await act(async () => {
      fireEvent.changeText(view.getByTestId(testID), text)
    })
    return
  }
  await 아이디로누르기(view, testID)
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), text)
  })
  await 아이디로누르기(view, 'input-card-confirm')
}

/**
 * 카드로 옮겨간 칸이 **줄에 적고 있는 글자**. 값이 비면 자리표시자가 그 자리에 선다.
 *
 * 그 줄은 이제 누르개라 `props.value` 가 없다. 보이는 글자로 재는 것이 사용자가 보는 것과 같다.
 */
function 줄글자(view: Rendered, testID: string): string {
  const 줄 = view.getByTestId(testID)
  // 아직 안 옮긴 칸은 줄이 곧 입력이다(`칸에치기` 와 같은 `onChangeText` 판단).
  if (typeof 줄.props.onChangeText === 'function') return String(줄.props.value ?? '')
  const 값 = within(줄).getAllByText(/.*/)[0]?.props.children
  if (typeof 값 === 'string') return 값
  return typeof 값 === 'number' ? String(값) : ''
}

/** 메소 획득량 줄에 선 글자. 치는 칸이면 칸의 결과에 `%` 를 붙인다 */
function 메획(view: Rendered): string {
  if (view.queryByTestId('income-sheet-meso-rate-input') !== null) return `${줄글자(view, 'income-sheet-meso-rate-input')}%`
  return String(view.getByTestId('income-sheet-meso-rate').props.children)
}

/**
 *  이전에 적힌 사냥 행. 계산 입력이 없고(`hunt: null`) 사냥터 이름이 `item` 에 글자로
 * 들어 있다. 그 행을 어떻게 여는지가 이다.
 */
const 옛사냥행 = {
  id: 'inc-old',
  ocid: null,
  earnedOn: '2026-08-23',
  category: 'hunting' as const,
  item: '엘리시움',
  itemKey: null,
  mesoAmount: 1_200_000_000,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: false,
  itemKind: null,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  hunt: null,
  quantity: null,
  recordedAt: '2026-08-23T01:00:00.000Z',
}

/** 추적 캐릭터가 속한 메이플 ID 둘. 시트는 화면이 만든 이름을 그대로 세운다. */
const 메이플ID둘 = [
  { accountId: 'maple-a', label: '메이플 ID · 루디' },
  { accountId: 'maple-b', label: '메이플 ID · 아델' },
]

/** 주인을 모르는 옛 기타 기록. 캐릭터도 메이플 ID 도 없다. */
const 옛기타: IncomeRecord = {
  ...옛사냥행,
  id: 'inc-etc',
  category: 'etc',
  item: '이벤트 보상',
  mesoAmount: 12,
  quantity: 1,
}

/** 사냥 계산기의 고르는 줄 셋. 다른 분류는 캐릭터 줄 하나뿐이다. */
const 사슬들 = ['income-sheet-chain', 'income-sheet-region', 'income-sheet-ground'] as const

/**
 * 고르는 줄에서 값 하나를 고른다.
 *
 * 줄마다 목록을 열어 그 값이 있으면 누르고, 없으면 닫고 다음 줄로 간다. 앞 줄을 안 고르면 뒷 줄의
 * 목록은 안내 한 줄뿐이라 차례대로 부를 것.
 */
async function 사슬고르기(view: Rendered, value: string): Promise<void> {
  for (const 사슬 of 사슬들) {
    await 아이디로누르기(view, `${사슬}-open`)
    if (view.queryByTestId(`${사슬}-option-${value}`) !== null) {
      await 아이디로누르기(view, `${사슬}-option-${value}`)
      return
    }
    await 아이디로누르기(view, `${사슬}-backdrop`)
  }
  throw new Error(`고르는 줄에서 ${value} 를 못 찾았다`)
}

/** 펼친 캐릭터 목록 줄의 보유 개수. 그림이 이름을 대신하므로 읽어 주는 이름으로 본다 */
function 목록보유(view: Rendered, value: string): string[] {
  return within(view.getByTestId(`income-sheet-chain-option-${value}-note`))
    .getAllByLabelText(/개$/)
    .map((each) => String(each.props.accessibilityLabel ?? each.props['aria-label']))
}

async function 누르기(view: Rendered, label: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(label))
  })
}

/**
 * 기타가 치는 자리는 **금액 칸**이다. 큰 숫자는 못 친다.
 *
 * 합계는 `금액 × 수량` 이라 이 칸만 치면 수량 1 이 곱해져 친 값이 곧 합계가 된다.
 */
async function 치기(view: Rendered, text: string): Promise<void> {
  await 칸에치기(view, 'income-sheet-unit-price', text)
}

/**
 * `사냥 전리품 판매` 줄을 아직 더하지 않은 서버 표로 여는 묶음. 그 줄이 있으면 고르는 시트가 솔 에르다 조각 카드를 빼서, 조각
 * 정산 폼은 이 표에서만 열린다.
 */
function 전리품판매가없는표로연다(): void {
  const 표 = cashbookCategoriesTable.get()
  beforeEach(() => {
    cashbookCategoriesTable.set({
      ...표,
      cashbookCategories: 표.cashbookCategories.filter((each) => each.key !== 'hunt_loot_sale'),
    })
  })
  afterEach(() => cashbookCategoriesTable.set(표))
}

describe('분류', () => {
  /**
   * 그림은 파일명으로 찾는다. 목록(`assets/generated/items`)은 커밋 시점에 생성되므로, 파일을
   * 더하고 `npm run assets:gen` 을 안 돌리면 셋 중 하나가 조용히 빈 자리가 된다.
   */
  it('타일 넷이 저마다 게임 그림을 든다. 빈 자리가 없다', async () => {
    const view = await 그리기({}, null)

    // 그림은 `aria-hidden` 이라 기본 조회에서 빠진다. 낭독기는 타일 이름만 읽으면 된다.
    const 숨은것 = { includeHiddenElements: true }
    expect(view.getByTestId('income-sheet-category-icon-hunting', 숨은것)).toBeTruthy()
    expect(view.getByTestId('income-sheet-category-icon-hunt_loot_sale', 숨은것)).toBeTruthy()
    expect(view.getByTestId('income-sheet-category-icon-item_sale', 숨은것)).toBeTruthy()
    expect(view.getByTestId('income-sheet-category-icon-etc', 숨은것)).toBeTruthy()
  })

  it('고르면 그 분류의 폼이 서고 제목이 분류 이름을 든다', async () => {
    const view = await 그리기({}, 'hunting')

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('사냥')
    expect(view.queryByTestId('income-sheet-category-hunting')).toBeNull()
  })

  /** 수정으로 열면 기록이 분류를 정했다. 고르는 단계를 건너뛴다. */
  it('수정으로 열면 1차를 건너뛴다', async () => {
    const view = await 그리기({ editing: 옛사냥행 })

    expect(view.queryByTestId('income-sheet-category-hunting')).toBeNull()
    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('사냥')
  })

  // 분류가 첫 칸의 라벨을 바꾼다. **사냥만 빼고**.
  it('분류가 첫 칸의 이름을 바꾼다', async () => {
    expect(
      (await 판매시트()).getByTestId('income-sheet-name-label'),
    ).toHaveTextContent('판매 아이템')
    expect(
      (await 그리기({}, 'etc')).getByTestId('income-sheet-name-label'),
    ).toHaveTextContent('내용')
  })

  // 사냥은 자유 입력이 아니라 **고르개 둘**이다. 그 칸이 아예 안 선다.
  it('사냥에는 이름 칸이 없다. 사냥터는 고르는 것이다', async () => {
    const view = await 그리기({}, 'hunting')

    expect(view.queryByTestId('income-sheet-name-label')).toBeNull()
    expect(view.getByTestId('income-sheet-chain-open')).toBeTruthy()
    expect(view.getByTestId('income-sheet-chain-open')).toBeTruthy()
  })
})

/**
 * 금액은 **OS 숫자 키보드**다. 이 시트는 이름 칸 때문에 어차피 키보드를
 * 부르므로 앱 키패드를 안 부르는 이득이 없다. 배치는 이 다시 짰다: 큰 숫자는 화면에
 * 하나이고 저장 바로 위, 억/만은 그 밑 힌트 한 줄.
 *
 * **치는 자리는 `금액` 칸**이다. 큰 숫자는 그 곱을 그리기만 한다.
 */
describe('금액. OS 숫자 키보드다', () => {

  // 칸은 **친 글자 그대로**다. 콤마는 밑의 큰 숫자가 단위로 대신한다.
  it('친 글자가 그대로 선다', async () => {
    const view = await 직접치는시트()

    await 치기(view, '1200')

    expect(줄글자(view, 'income-sheet-unit-price')).toBe('1,200')
    // 큰 숫자는 `금액 × 수량` 이고 수량 기본값이 1 이라 친 값이 곧 합계다.
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('1200')
  })

  // 붙여넣기·자동완성이 숫자 아닌 것을 들여보낸다. 그것을 걷어야 값이 안 깨진다.
  it('콤마가 섞여 들어와도 값이 안 깨진다', async () => {
    const view = await 직접치는시트()

    await 치기(view, '1,2000')

    expect(줄글자(view, 'income-sheet-unit-price')).toBe('12,000')
  })

  /**
   * **가운데를 고쳐도 칸이 안 비워진다**.
   *
   * 값에서 글자를 다시 만들던 때는 `80000000000` 에서 `8` 을 지운 `0000000000` 이 0 으로 접혀
   * 칸이 통째로 비었다. 처음부터 다시 쳐야 했다.
   */
  it('앞자리를 지워도 나머지가 남는다. 처음부터 다시 안 친다', async () => {
    const view = await 직접치는시트()
    await 치기(view, '80000000000')

    // 커서를 8 뒤에 두고 지운 결과가 이 글자다.
    await 치기(view, '0000000000')

    expect(줄글자(view, 'income-sheet-unit-price')).toBe('0')

    // 그 자리에 6 을 치면 원하던 값이 된다.
    await 치기(view, '60000000000')

    expect(줄글자(view, 'income-sheet-unit-price')).toBe('60,000,000,000')
  })

  // 정리는 **커서가 빠질 때**만 한다. 타건마다 하면 위의 편집이 다시 깨진다.
  it('커서가 빠지면 앞자리 0 을 걷는다', async () => {
    const view = await 직접치는시트()
    await 치기(view, '0000000000')

    await act(async () => {
      fireEvent(view.getByTestId('income-sheet-unit-price'), 'blur')
    })

    expect(줄글자(view, 'income-sheet-unit-price')).toBe('0')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // `0` 을 값으로 두면 그 뒤에 친 숫자가 붙어 자릿수가 하나 는다.
  it('0 이면 칸을 비우고 자리표시자로 `0` 을 둔다', async () => {
    const view = await 직접치는시트()

    // 줄에는 자리표시자가 서고, 카드를 열면 그 칸이 비어 있다.
    expect(줄글자(view, 'income-sheet-unit-price')).toBe('0')
    await 아이디로누르기(view, 'income-sheet-unit-price')
    const 칸 = view.getByTestId('input-card-value')
    expect(칸.props.value).toBe('')
    // 숫자 칸의 자리표시자는 카드가 직접 그린다. 오른쪽 정렬 칸의 `hint` 는 커서를
    // 글자 **왼쪽**에 세워 `|0` 이 된다.
    expect(칸.props.placeholder).toBeUndefined()
    expect(view.getByTestId('input-card-hint')).toHaveTextContent('0')
  })

  /**
   * 빠른 칩은 없다.
   *
   * 폼 안에 두면 저장과 이웃하고, 키보드 위로 내보내면 자리를 못 잡는다(라이브러리 슬롯).
   * 시트 마지막 자식으로 붙여도 마찬가지라 없는 편이 낫다.
   */

  // 큰 숫자는 화면에 **하나**다. 합계 카드도 힌트 줄도 없고, 억/만 환산은
  // 그 숫자가 직접 한다.
  it('합계 카드도 힌트 줄도 없고 큰 숫자가 억/만으로 접힌다', async () => {
    const view = await 직접치는시트()
    await 치기(view, '1200000000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('12억')
    expect(view.queryByTestId('income-sheet-amount-hint')).toBeNull()
  })

  it('금액이 0 이면 저장할 수 없다', async () => {
    const view = await 그리기()

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })
})

/**
 * **아이템 판매는 경매장 수수료를 뗀 값이 수입**이다.
 *
 * 요율은 분배 계산기의 `FeePercent`(3·5, 사용자 확인값)를 그대로 쓰고, 계산도
 * `netProceedsMeso` 를 그대로 부른다. 여기서 다시 짜면 분배 계산기와 1 메소가 어긋난다.
 */
describe('사냥의 조각 판매 수수료', () => {
  it('조각 가격을 안 적어도 수수료 줄이 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 사슬고르기(view, 'ocid-1')
    expect(within(view.getByTestId('income-sheet-fee')).getByLabelText('MVP 다이아')).toBeTruthy()

    await 칸에치기(view, 'income-sheet-fragments', '12')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')

    expect(within(view.getByTestId('income-sheet-fee')).getByLabelText('MVP 다이아')).toBeTruthy()
  })

  it('직접 입력 폼에도 늘 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 이름으로누르기(view, '직접 입력')

    expect(view.getByTestId('income-sheet-fee')).toBeTruthy()
  })
})

describe('판매 수수료', () => {
  // `기타` 에 붙이면 **무엇의 수수료인가** 가 안 읽힌다. 사냥은 조각 몫에만 붙어 판매 대금 칸이 없다.
  it('판매 대금은 아이템 판매에만 서고, 수수료 줄은 기타에 안 선다', async () => {
    const 판매 = await 판매시트()
    expect(판매.getByTestId('income-sheet-gross')).toBeTruthy()
    expect(판매.getByTestId('income-sheet-fee')).toBeTruthy()

    const 사냥 = await 그리기({}, 'hunting')
    expect(사냥.queryByTestId('income-sheet-gross')).toBeNull()
    expect(사냥.getByTestId('income-sheet-fee')).toBeTruthy()

    const 기타 = await 그리기({}, 'etc')
    expect(기타.queryByTestId('income-sheet-gross')).toBeNull()
    expect(기타.queryByTestId('income-sheet-fee')).toBeNull()
  })

  /** 새 기록은 **자동**으로 시작한다. 캐릭터가 속한 ID 의 그 날 등급 명패와 요율이 선다. */
  it('기본이 자동이다. 캐릭터 ID 의 등급 명패와 요율이 선다', async () => {
    const view = await 고른판매시트()
    const 줄 = within(view.getByTestId('income-sheet-fee'))

    expect(줄.getByRole('checkbox').props.accessibilityState?.checked).toBe(true)
    expect(줄.getByLabelText('MVP 다이아')).toBeTruthy()
    expect(줄.getByText('3%')).toBeTruthy()
    expect(줄.queryByTestId('segment')).toBeNull()
  })

  it('캐릭터를 고르기 전에는 자동의 값 자리가 캐릭터를 고르라고 말하고 저장되지 않는다', async () => {
    const onSave = jest.fn()
    const view = await 판매시트({ onSave })
    await 대금치기(view, '1200000000')
    const 줄 = within(view.getByTestId('income-sheet-fee'))

    expect(줄.getByText('캐릭터를 선택해 주세요')).toBeTruthy()
    expect(줄.queryByText('3%')).toBeNull()
    await 이름으로누르기(view, '저장')
    expect(onSave).not.toHaveBeenCalled()

    await 사슬고르기(view, 'ocid-1')
    expect(줄.queryByText('캐릭터를 선택해 주세요')).toBeNull()
    expect(줄.getByText('3%')).toBeTruthy()
  })

  /** 자동을 끄면 방금까지 자동이던 요율을 고른 채 `없음 · 3% · 5%` 가 선다. */
  it('자동을 끄면 그 요율을 고른 세그먼트가 선다', async () => {
    const view = await 고른판매시트()

    await 자동누르기(view)

    expect(view.getByLabelText('3%').props.accessibilityState?.selected).toBe(true)
    expect(view.getByLabelText('없음')).toBeTruthy()
    expect(view.getByLabelText('5%')).toBeTruthy()
  })

  /** 큰 숫자가 적는 것은 **받는 돈**이다. 판매 대금이 아니라 수수료를 뗀 값. */
  it('요율을 고르면 합계가 받는 돈으로 내려간다', async () => {
    const view = await 고른판매시트()
    await 대금치기(view, '1200000000')
    await 자동누르기(view)
    await 누르기(view, '없음')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('12억')

    await 누르기(view, '5%')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('11억 4천만')
  })

  /**
   * **친 대금은 그 자리에 남는다**. 요율을 껐다 켰다 해도 판매 대금이 안 부푼다.
   * 큰 숫자는 앱이 세는 합계라 **못 친다**.
   */
  it('판매 대금은 그 자리에 남고 합계는 못 친다', async () => {
    const view = await 고른판매시트()
    await 대금치기(view, '1200000000')
    await 자동누르기(view)

    await 누르기(view, '5%')
    await 누르기(view, '3%')

    expect(줄글자(view, 'income-sheet-gross')).toBe('1,200,000,000')
    // 못 치는 숫자는 칸이 아니라 글자다. 초기화 버튼도 없다.
    expect(view.getByTestId('income-sheet-amount').props.onChangeText).toBeUndefined()
    expect(view.queryByLabelText('금액 초기화')).toBeNull()
  })

  /**
   * **받는 돈과 뗀 몫을 둘 다 박는다**. 집계는 `mesoAmount` 한 칸만 보고, 판매 대금은
   * 받는 돈 + 뗀 몫 으로 되짚는다.
   */
  it('받는 돈과 뗀 몫을 함께 저장한다. 자동이면 자동으로 적는다', async () => {
    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 대금치기(view, '1200000000')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      ocid: 'ocid-1',
      category: 'item_sale',
      mesoAmount: 1_164_000_000,
      saleFeePercent: 3,
      saleFeeMeso: 36_000_000,
      saleFeeAuto: true,
      itemKind: 'equipment',
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
    })
  })

  it('목록에서 고르면 key 로 저장하고 종류 칸이 숨으며, 특수스킬 반지는 고른 줄의 레벨로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 아이디로누르기(view, 'income-sheet-name')
    await act(async () => {
      fireEvent.changeText(view.getByTestId('input-card-value'), '리스크테이커')
    })
    await 아이디로누르기(view, 'input-card-suggestion-risk_taker_ring@4')

    expect(view.queryByTestId('income-sheet-item-kind')).toBeNull()
    expect(view.getByTestId('income-sheet-name')).toHaveTextContent('리스크테이커 링 Lv.4')
    await 대금치기(view, '1000000')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: 'risk_taker_ring', item: null, ringLevel: 4, itemKind: 'equipment' })
  })

  /**
   * **저장은 내용의 마지막 줄이다.** 키보드가 뜨면 시트가 그 높이만큼 자리를 만들고 스크롤이
   * 끝으로 가서 이 줄이 키보드 위에 온다. 시트 높이 계산은 안 건드린다.
   *
   * 폼이 그 줄의 값을 올리고 자리는 시트가 준다. 올리는 방법이 상태 하나뿐이라, 손잡이까지
   * 상태로 올리면 매 렌더가 부모를 다시 그려 무한 렌더가 된다. 이 테스트가 그 자리를 붙든다.
   * 고리가 나면 `Maximum update depth exceeded` 로 여기서 죽는다.
   */
  it('저장이 고정된 바닥 줄에 선다. 하나뿐이다', async () => {
    const view = await 그리기({}, 'hunting')

    /*
      바닥 줄에 하나뿐이다. **떼어 세우는 것은 키보드가 떠 있을 때뿐**이라(사용자 지정) 여기서는
      그 줄이 내용의 마지막 줄이고, 그래도 자리는 하나다.
    */
    expect(within(view.getByTestId('bottom-sheet-footer')).getAllByLabelText('저장')).toHaveLength(1)
  })

  it('손으로 고른 요율은 수동으로 적는다', async () => {
    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 대금치기(view, '1200000000')
    await 자동누르기(view)
    await 누르기(view, '5%')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ saleFeePercent: 5, saleFeeMeso: 60_000_000, saleFeeAuto: false })
  })

  it('저장을 누르면 폼의 손잡이가 돈다. ref 로 넘긴 최신 것이다', async () => {
    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 대금치기(view, '1200')

    await act(async () => {
      fireEvent.press(view.getByLabelText('저장'))
    })

    expect(onSave).toHaveBeenCalled()
  })

  it('분류를 고르기 전에는 저장이 없다', async () => {
    const view = await 그리기({}, null)

    expect(view.queryByLabelText('저장')).toBeNull()
  })

  // 분류는 1차에서 고른다. 바꾸려면 제목의 되돌아가는 누르개로 1차에 돌아간다.
  it('2차에는 다른 분류로 옮기는 자리가 없다', async () => {
    const view = await 판매시트()

    expect(view.queryByTestId('income-sheet-category-etc')).toBeNull()
    expect(view.queryByTestId('income-sheet-category-hunting')).toBeNull()
  })

})

// 어떤 아이템을 팔았는지 적는 칸. 아이템 구매와 같은 부품이고 칸 카드 아래에 선다.
describe('아이템 판매 · 메모', () => {
  it('메모 칸은 아이템 판매에만 서고, 누르면 맥락 줄이 아이템 이름인 여러 줄 카드가 열리며, 적은 메모로 저장한다', async () => {
    expect((await 그리기({}, 'etc')).queryByLabelText('메모 추가')).toBeNull()

    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 칸에치기(view, 'income-sheet-name', '앱솔랩스 케이프')
    await 이름으로누르기(view, '메모 추가')
    expect(view.getByTestId('input-card-label')).toHaveTextContent('메모')
    expect(view.getByTestId('input-card-context')).toHaveTextContent('앱솔랩스 케이프')
    expect(view.getByTestId('input-card-value').props.placeholder).toBe('메모')
    await act(async () => {
      fireEvent.changeText(view.getByTestId('input-card-value'), '22성 보공 2줄')
    })
    await 아이디로누르기(view, 'input-card-confirm')

    expect(view.getByTestId('income-sheet-memo-body').props.children).toBe('22성 보공 2줄')
    await 대금치기(view, '1000000')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ category: 'item_sale', memo: '22성 보공 2줄' })
  })

  it('수정 시트는 저장된 메모로 열린다', async () => {
    const 판매: IncomeRecord = {
      id: 'inc-memo',
      ocid: 'ocid-1',
      earnedOn: '2026-08-23',
      category: 'item_sale',
      item: '앱솔랩스 케이프',
      itemKey: null,
      mesoAmount: 1_200_000_000,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      itemKind: 'equipment',
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      hunt: null,
      quantity: null,
      recordedAt: '2026-08-23T01:00:00.000Z',
      memo: '22성 보공 2줄',
    }
    const view = await 그리기({ editing: 판매, onDelete: jest.fn() })

    expect(view.getByTestId('income-sheet-memo-body').props.children).toBe('22성 보공 2줄')
  })
})

describe('저장', () => {
  it('분류와 이름과 금액을 넘긴다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'etc')
    await 치기(view, '12')
    await 사슬고르기(view, 'ocid-1')
    await 누르기(view, '저장')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).toEqual({
      ocid: 'ocid-1',
      earnedOn: '2026-08-23',
      category: 'etc',
      item: null,
      itemKey: null,
      mesoAmount: 12,
      // `기타`에는 수수료 줄이 아예 없다. 칸은 `null` 로 나간다.
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      itemKind: null,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      // 계산기가 아니므로 사냥 칸 여섯은 안 실린다.
      hunt: null,
      // `기타`는 금액 × 수량이고 수량 기본값이 1 이다.
      quantity: 1,
    })
  })

  it('저장하면 닫는다', async () => {
    const onClose = jest.fn()
    const view = await 고른판매시트({ onClose })

    await 대금치기(view, '1')
    await 누르기(view, '저장')

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
/**
 * 캐릭터 귀속(사용자 말: *"캐릭터를 선택해서 입력하는 방법을 추가하는게
 * 좋을거 같아"*). 컬럼은 처음부터 있었고 **화면만 없었다**.
 *
 * 모든 분류가 골라야 저장된다. 기타는 캐릭터 뒤에 메이플 ID 를 고를 수 있다.
 */
describe('캐릭터 귀속', () => {
  it('캐릭터 칸은 빈 채로 열린다', async () => {
    const view = await 그리기()

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
  })

  it('고르면 칸에 이름이 서고 자리표시자가 사라진다', async () => {
    const view = await 판매시트()

    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('루디')
    expect(view.getByTestId('income-sheet-chain-value')).not.toHaveTextContent('캐릭터 선택')
  })

  it('고르면 그 캐릭터로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 판매시트({ onSave })

    await 사슬고르기(view, 'ocid-2')
    await 대금치기(view, '1200')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: 'ocid-2' })
  })

  // 고르기 전에 저장하면 주인을 모르는 기록이 생긴다. 메이플 ID 는 캐릭터 뒤에 선다.
  it('기타는 목록에 선택 안함이 없고 캐릭터 뒤에 메이플 ID 가 서며, 고르기 전에는 저장이 꺼진다', async () => {
    const view = await 그리기({ accounts: 메이플ID둘 }, 'etc')
    await 치기(view, '12')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    await 아이디로누르기(view, 'income-sheet-chain-open')
    expect(view.queryByText('선택 안함')).toBeNull()
    // 월드 엠블럼이 `-icon` 을 단 같은 머리의 testID 를 따로 든다.
    expect(
      view
        .getAllByTestId(/^income-sheet-chain-option-(?!.*-icon$)/)
        .map((option) => option.props.testID.slice('income-sheet-chain-option-'.length)),
    ).toEqual(['ocid-1', 'ocid-2', 'account:maple-a', 'account:maple-b'])
  })

  it('기타에서 메이플 ID 를 고르면 캐릭터 없이 그 ID 로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, accounts: 메이플ID둘 }, 'etc')
    await 사슬고르기(view, 'account:maple-b')
    await 치기(view, '12')

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('메이플 ID · 아델')
    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: null, accountId: 'maple-b' })
  })

  // 옮기지 못한 옛 기록이다. 그대로 다시 저장되면 주인을 모르는 기록이 남는다.
  it('주인을 모르는 옛 기타 기록은 빈 칸으로 열리고, 골라야 다시 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 시트열기({ onSave, accounts: 메이플ID둘, editing: 옛기타 })

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(view.getByLabelText('수정').props.accessibilityState?.disabled).toBe(true)
    await 사슬고르기(view, 'ocid-1')
    await 이름으로누르기(view, '수정')
    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: 'ocid-1' })
    expect(onSave.mock.calls[0][0].accountId).toBeUndefined()
  })

  it('메이플 ID 기록을 고치면 그 ID 가 골라진 채 열린다', async () => {
    const view = await 시트열기({ accounts: 메이플ID둘, editing: { ...옛기타, accountId: 'maple-a' } })

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('메이플 ID · 루디')
  })

  // 수수료 요율을 캐릭터가 속한 ID 의 등급에서 찾는다. 계정 단위로 적을 수 없다.
  it('아이템 판매는 캐릭터 목록에 선택 안함이 없다', async () => {
    const view = await 판매시트()
    await 아이디로누르기(view, 'income-sheet-chain-open')

    expect(view.queryByTestId('income-sheet-chain-option-null')).toBeNull()
    expect(view.queryByText('선택 안함')).toBeNull()
  })
})

/**
 * **수정 모드에서는 **무엇인지** 를 못 바꾼다**.
 * 분류를 바꾸면 그 기록은 다른 것 이 된다. 고치는 것이 아니라 새로 적는 것이다.
 */
describe('수정 모드', () => {
  const 판매기록 = {
    id: 'inc-9',
    ocid: null,
    earnedOn: '2026-08-23',
    category: 'item_sale' as const,
    item: '앱솔랩스 케이프',
    itemKey: null,
    mesoAmount: 1_200_000_000,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    itemKind: null,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    // 계산기 이전의 행이다.
    hunt: null,
    quantity: null,
    recordedAt: '2026-08-23T01:00:00.000Z',
  }

  // **제목이 고른 것** 이다. 수입은 고를 것이 분류뿐이라 그것이 곧 제목이다.
  it('제목이 분류이고 칩이 아예 없다', async () => {
    const view = await 그리기({ editing: 판매기록, onDelete: jest.fn() })

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('아이템 판매')
    expect(view.queryByText('수입 수정')).toBeNull()
    expect(view.queryByLabelText('사냥')).toBeNull()
  })

  it('세부는 그대로 고친다. 이름·금액·캐릭터', async () => {
    const view = await 그리기({ editing: 판매기록, onDelete: jest.fn() })

    expect(view.getByTestId('income-sheet-name-label')).toHaveTextContent('판매 아이템')
    expect(줄글자(view, 'income-sheet-gross')).toBe('1,200,000,000')
    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    // 종류 칸이 없던 옛 행은 장비다. 수량이 없어 친 금액이 곧 판매 대금이다.
    expect(
      within(view.getByTestId('income-sheet-item-kind')).getByLabelText('장비').props.accessibilityState
        ?.selected,
    ).toBe(true)
  })

  /**
   * **판매 대금이 정확히 되짚어진다**. 받는 돈 + 뗀 몫 이다. 요율만 들고 역산하면
   * 내림 때문에 1 메소가 어긋나고, 고쳐 저장할 때마다 그 어긋남이 쌓인다.
   */
  it('뗀 몫을 되돌려 친 판매 대금을 세운다', async () => {
    const view = await 그리기({
      editing: { ...판매기록, mesoAmount: 1_140_000_000, saleFeePercent: 5, saleFeeMeso: 60_000_000 },
      onDelete: jest.fn(),
    })

    expect(줄글자(view, 'income-sheet-gross')).toBe('1,200,000,000')
    expect(view.getByLabelText('5%').props.accessibilityState?.selected).toBe(true)
  })

  describe('서버 답을 기다리는 동안', () => {
    const 끝나지않는 = () => new Promise<void>(() => undefined)

    it('수정을 누르면 주 버튼이 스피너를 그리고, 삭제는 눌리지 않는다', async () => {
      // 주인이 빈 기록은 `수정` 이 잠겨 있어 누를 수 없다.
      const view = await 그리기({ editing: { ...판매기록, ocid: 'ocid-1' }, onDelete: jest.fn(), onSave: 끝나지않는 })

      await act(async () => {
        fireEvent.press(view.getByLabelText('수정'))
      })

      expect(view.getByLabelText('수정').props.accessibilityState).toMatchObject({ busy: true, disabled: true })
      expect(view.getByTestId('income-sheet-delete').props.accessibilityState).toMatchObject({ disabled: true, busy: false })
      expect(view.queryByTestId('income-sheet-delete-busy')).toBeNull()
    })

    // 스피너는 누른 것에 선다. 주 버튼에 서면 고친 값이 저장되는 것으로 읽힌다.
    it('삭제를 누르면 스피너가 `삭제` 글자 자리에 서고, 주 버튼은 스피너 없이 잠긴다', async () => {
      const view = await 그리기({ editing: 판매기록, onDelete: 끝나지않는 })

      await act(async () => {
        fireEvent.press(view.getByTestId('income-sheet-delete'))
      })

      expect(view.getByTestId('income-sheet-delete').props.accessibilityState).toMatchObject({ busy: true, disabled: true })
      expect(view.getByTestId('income-sheet-delete-busy')).toBeTruthy()
      expect(view.getByLabelText('수정').props.accessibilityState).toMatchObject({ busy: false, disabled: true })
    })

    // 폼이 올린 저장 줄의 기다림이 시트까지 닿아야 한다. 그사이 닫히면 실패했을 때 친 값이 사라진다.
    it('시트는 끌어 내려도 닫히지 않는다', async () => {
      const view = await 그리기({ editing: 판매기록, onDelete: 끝나지않는 })
      expect(view.getByLabelText('수입 기록').props.enablePanDownToClose).toBe(true)

      await act(async () => {
        fireEvent.press(view.getByTestId('income-sheet-delete'))
      })

      expect(view.getByLabelText('수입 기록').props.enablePanDownToClose).toBe(false)
    })
  })
})

/**
 * **아이템 판매도 종류를 고른다**. 아이템 구매와 같은 세그먼트다.
 *
 * 장비는 하나를 팔아 `판매 대금` 한 칸이고, 소비 · 기타는 `단가` × 치는 `수량` 이다. 수수료는 모든
 * 종류에서 합계에 대해 뗀다.
 */
describe('아이템 판매의 종류', () => {
  /** 종류 칸은 목록에 없는 이름을 쳤을 때만 서므로 이름부터 친다. */
  async function 친판매시트(overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {}): Promise<Rendered> {
    const view = await 고른판매시트(overrides)
    await 칸에치기(view, 'income-sheet-name', '앱솔 무기')
    return view
  }

  async function 종류고르기(view: Rendered, 이름: '장비' | '소비' | '기타'): Promise<void> {
    await act(async () => {
      fireEvent.press(within(view.getByTestId('income-sheet-item-kind')).getByLabelText(이름))
    })
  }

  function 고른종류(view: Rendered, 이름: '장비' | '소비' | '기타'): boolean | undefined {
    return within(view.getByTestId('income-sheet-item-kind')).getByLabelText(이름).props
      .accessibilityState?.selected
  }

  it('새 판매는 장비로 열린다. 금액 칸은 판매 대금이고 수량 칸이 없다', async () => {
    const view = await 친판매시트()

    expect(고른종류(view, '장비')).toBe(true)
    expect(view.getByLabelText('판매 대금')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-quantity')).toBeNull()
  })

  it('소비를 고르면 금액 칸이 단가가 되고 수량 칸이 1 로 선다', async () => {
    const view = await 친판매시트()

    await 종류고르기(view, '소비')

    expect(view.getByLabelText('단가')).toBeTruthy()
    expect(view.queryByLabelText('판매 대금')).toBeNull()
    expect(줄글자(view, 'income-sheet-quantity')).toBe('1')
  })

  it('단가 × 수량에서 수수료를 떼고 종류와 수량을 함께 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 친판매시트({ onSave })
    await 종류고르기(view, '소비')
    await 대금치기(view, '1000000')
    await 아이디로치기(view, 'income-sheet-quantity', '100')

    // 루디의 ID 는 다이아라 자동 수수료가 3% 다.
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('9700만')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'item_sale',
      itemKind: 'consumable',
      quantity: 100,
      mesoAmount: 97_000_000,
      saleFeePercent: 3,
      saleFeeMeso: 3_000_000,
    })
  })

  it('장비는 수량 없이 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 친판매시트({ onSave })
    await 대금치기(view, '1200000000')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKind: 'equipment', quantity: null })
  })

  it('종류를 바꾸면 수량은 1 로 돌아가고 친 금액은 남는다', async () => {
    const view = await 친판매시트()
    await 종류고르기(view, '기타')
    await 대금치기(view, '1000000')
    await 아이디로치기(view, 'income-sheet-quantity', '30')

    await 종류고르기(view, '소비')

    expect(줄글자(view, 'income-sheet-quantity')).toBe('1')
    expect(줄글자(view, 'income-sheet-gross')).toBe('1,000,000')
  })

  it('수정으로 열면 종류 · 수량 · 단가를 되짚는다', async () => {
    const view = await 그리기({
      editing: {
        id: 'inc-c',
        ocid: 'ocid-1',
        earnedOn: '2026-08-23',
        category: 'item_sale',
        item: '파워 엘릭서',
        itemKey: null,
        itemKind: 'consumable',
        mesoAmount: 97_000_000,
        saleFeePercent: 3,
        saleFeeMeso: 3_000_000,
        saleFeeAuto: false,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        hunt: null,
        quantity: 100,
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(고른종류(view, '소비')).toBe(true)
    expect(줄글자(view, 'income-sheet-quantity')).toBe('100')
    expect(줄글자(view, 'income-sheet-gross')).toBe('1,000,000')
  })
})

/**
 * **수입에도 통화가 있다**. 이벤트 보상이 메포·캐시로도 들어온다.
 *
 * 서는 자리는 **`기타` 하나**다: 아이템 판매는 경매장이라 메소이고 사냥도 메소다.
 * 재는 규칙은 지출과 같다. 메포는 시세로 환산해 합계에 들고, 캐시는 안 든다.
 */
describe('통화', () => {
  it('기타에만 통화 줄이 선다', async () => {
    expect((await 그리기()).queryByTestId('income-sheet-currency')).toBeNull()

    const view = await 그리기({}, 'etc')

    expect(view.getByTestId('income-sheet-currency')).toBeTruthy()
  })

  it('메포를 고르면 시세 줄이 서고, 시세가 없으면 저장이 막힌다', async () => {
    const view = await 그리기({}, 'etc')

    await 이름으로누르기(view, '메포')
    await 치기(view, '3000')

    expect(view.getByTestId('income-sheet-rate')).toBeTruthy()
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('메포는 메포 칸에 담기고 시세가 함께 실린다. 메소 칸은 비운다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 }, 'etc')
    await 이름으로누르기(view, '메포')
    await 치기(view, '3000')

    await 사슬고르기(view, 'ocid-1')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: null,
      pointAmount: 3_000,
      pointPer100mMeso: 1_180,
      cashAmount: null,
    })
  })

  /**
   * **큰 숫자는 메소 축이다**(2026-09-09 사용자 보고). 종전에는 메포를 고르면 친 메포가 그대로
   * 서서, 같은 기록이 시트에서는 `3,000 메포` · 가계부 칸에서는 `3억` 으로 보였다. 집계
   * (`incomeMesoOf`)는 처음부터 환산해 세고 있었다.
   *
   * 시세 1,000 은 1억 메소당 1,000 메포다. 3,000 메포면 3억.
   */
  it('메포는 큰 숫자에서 메소로 환산돼 선다', async () => {
    const view = await 그리기({ lastPointRate: 1_000 }, 'etc')
    await 이름으로누르기(view, '메포')
    await 치기(view, '3000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('3억')
    expect(within(view.getByTestId('income-sheet-amount-unit')).getByText('메소')).toBeTruthy()
  })

  /** 곱한 **다음에** 환산한다. 1,500 메포 × 2 = 3,000 메포 = 3억. */
  it('수량까지 곱한 값을 환산한다', async () => {
    const view = await 그리기({ lastPointRate: 1_000 }, 'etc')
    await 이름으로누르기(view, '메포')
    await 치기(view, '1500')

    await 아이디로치기(view, 'income-sheet-quantity', '2')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('3억')
  })

  /** 저장은 안 바뀐다. 환산값을 넣으면 시세가 기록에서 사라져 되짚을 수 없다. */
  it('환산은 그리는 것뿐이다. 저장은 친 메포와 시세 그대로다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_000 }, 'etc')
    await 이름으로누르기(view, '메포')
    await 치기(view, '3000')

    await 사슬고르기(view, 'ocid-1')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: null,
      pointAmount: 3_000,
      pointPer100mMeso: 1_000,
    })
  })

  /** 캐시는 환산하지 않으므로 친 값 그대로 `원` 이다. */
  it('캐시는 환산하지 않고 원 으로 선다', async () => {
    const view = await 그리기({}, 'etc')
    await 이름으로누르기(view, '캐시')
    await 치기(view, '15000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('1만 5000')
    expect(within(view.getByTestId('income-sheet-amount-unit')).getByText('원')).toBeTruthy()
  })

  // 지출 기타와 같은 칩이다. 메소 눈금을 그대로 두면 1만 원짜리를 치는 카드에 `+100억` 이 뜬다.
  it('캐시 금액 카드는 원 눈금 칩을 든다', async () => {
    const view = await 그리기({}, 'etc')
    await 이름으로누르기(view, '캐시')
    await 아이디로누르기(view, 'income-sheet-unit-price')

    const card = within(view.getByTestId('input-card'))
    expect(card.getByText('+1만')).toBeTruthy()
    expect(card.queryByText('+100억')).toBeNull()
  })

  it('캐시는 캐시 칸에 담기고 **환산하지 않는다** 고 말한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'etc')
    await 이름으로누르기(view, '캐시')
    await 치기(view, '15000')

    // `캐시는 메소로 환산하지 않아요` 줄은 걷었다. 캐시가 메소 축에 안
    // 든다는 사실은 저장된 칸(`cashAmount` 만 참)이 말한다.
    expect(view.queryByTestId('income-sheet-amount-hint')).toBeNull()

    await 사슬고르기(view, 'ocid-1')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: null,
      pointAmount: null,
      cashAmount: 15_000,
    })
  })

  /**
   * 기타는 **금액 × 수량**이다. 지출 기타와 같은 식이다.
   *
   * 수량은 `income_records.quantity` 에 박힌다. 안 남기면 그 행을 다시 열 때 되짚을 방법이
   * 없어 수량이 1 로 서고 금액 칸에 총액이 들어간다. 사용자가 안 적은 값을 적은 값처럼 보여 준다.
   */
  describe('금액 × 수량', () => {
    it('수량을 올리면 큰 숫자가 곱이 되고 총액이 저장된다', async () => {
      const onSave = jest.fn()
      const view = await 그리기({ onSave }, 'etc')
      await 치기(view, '30000000')

      await 아이디로치기(view, 'income-sheet-quantity', '2')

      expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('6천만')

      await 사슬고르기(view, 'ocid-1')
      await 이름으로누르기(view, '저장')

      // 통화 칸에는 **곱한 총액**이 들어가고 수량은 자기 칸에 남는다.
      expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 60_000_000, quantity: 2 })
    })

    it('친 수량을 비우면 저장이 막힌다', async () => {
      const view = await 그리기({}, 'etc')
      await 치기(view, '30000000')

      // 안 건드린 기본값은 카드가 빈 칸으로 열려 `비울` 것이 없다. 한 번 친 뒤부터 비울 수 있다.
      await 아이디로치기(view, 'income-sheet-quantity', '2')
      await 아이디로치기(view, 'income-sheet-quantity', '')

      expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    })

    it('수정으로 열면 금액을 되짚는다. `총액 ÷ 수량` 이다', async () => {
      const view = await 그리기({
        editing: {
          id: 'inc-q',
          ocid: null,
          earnedOn: '2026-08-23',
          category: 'etc' as const,
          item: '이벤트 보상',
          itemKey: null,
          mesoAmount: 60_000_000,
          saleFeePercent: null,
          saleFeeMeso: null,
          saleFeeAuto: false,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hunt: null,
          quantity: 2,
          itemKind: null,
          recordedAt: '2026-08-23T05:00:00.000Z',
        },
        onDelete: jest.fn(),
      })

      // 총액(60,000,000)을 그대로 금액 칸에 넣으면 저장 한 번에 1.2억이 된다.
      expect(줄글자(view, 'income-sheet-unit-price')).toBe('30,000,000')
      expect(줄글자(view, 'income-sheet-quantity')).toBe('2')
      expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('6천만')
    })

    // 이 칸이 없던 시절의 행. `quantity` 가 `null` 이라 수량 1 로 열리고 총액이 곧 금액이다.
    it('수량이 없는 옛 행은 수량 1 로 열린다. 금액이 안 바뀐다', async () => {
      const view = await 그리기({
        editing: {
          id: 'inc-old',
          ocid: null,
          earnedOn: '2026-08-23',
          category: 'etc' as const,
          item: '이벤트 보상',
          itemKey: null,
          mesoAmount: 15_000,
          saleFeePercent: null,
          saleFeeMeso: null,
          saleFeeAuto: false,
          pointAmount: null,
          pointPer100mMeso: null,
          cashAmount: null,
          hunt: null,
          quantity: null,
          itemKind: null,
          recordedAt: '2026-08-23T05:00:00.000Z',
        },
        onDelete: jest.fn(),
      })

      expect(줄글자(view, 'income-sheet-unit-price')).toBe('15,000')
      expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('1만 5000')
    })
  })

  it('수정으로 열면 찬 칸이 통화를 되짚는다', async () => {
    const view = await 그리기({
      editing: {
        id: 'inc-9',
        ocid: null,
        earnedOn: '2026-08-23',
        category: 'etc' as const,
        item: '이벤트 보상',
        itemKey: null,
        mesoAmount: null,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        pointAmount: 3_000,
        pointPer100mMeso: 1_180,
        cashAmount: null,
        hunt: null,
        quantity: null,
        itemKind: null,
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(view.getByLabelText('메포').props.accessibilityState?.selected).toBe(true)
    expect(줄글자(view, 'income-sheet-rate')).toBe('1,180')
  })
})

/**
 * 분류마다 **자기 폼**이다.
 *
 * 한 함수가 분류 셋의 상태를 전부 들고 조건문으로 그리던 것이 **분류를 옮겨도 값을 들고 다닌다** 의
 * 원인이었다. 이제 분류가 폼을 가르므로 옮기면 언마운트된다.
 */
describe('분류마다 자기 폼', () => {
  async function 루디고르기(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
  }

  /**
   * 분류를 바꾸는 곳이 1차 시트로 옮겨 갔으므로, 값이 분류를 넘어가는지는 **다시 연 시트가
   * 빈 폼인가**로 잰다. 폼이 분류마다 따로 심기는 성질은 그대로다.
   */
  it('다시 연 시트는 빈 폼이다. 고른 캐릭터가 안 남는다', async () => {
    const 먼저 = await 그리기({}, 'hunting')
    await 루디고르기(먼저)
    expect(먼저.getByTestId('income-sheet-chain-value')).toHaveTextContent('루디')

    const 다시 = await 그리기({}, 'hunting')

    expect(다시.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
  })

  it('다른 분류를 열면 그 분류의 값도 비어 있다', async () => {
    const view = await 그리기({}, 'etc')

    expect(view.getByLabelText('메소').props.accessibilityState?.selected).toBe(true)
  })
})

/**
 * 사냥 분류는 **계산기**다.
 *
 * 나머지 분류는 얼마 벌었나 를 사람이 알지만 사냥 메소는 맵이 정해지면 셀 수 있는 값이라 앱이
 * 낸다. 그래서 이 분류에서만 줄이 여럿 서고 큰 숫자가 **못 치는 합계**가 된다.
 */
describe('사냥 계산기', () => {
  /** 사냥 분류를 열고 탈라하트 밤의 길 3(lv.294· 40마리)까지 고르는 도우미. */
  /** 캐릭터 → 지역 → 사냥터. 앞을 안 고르면 뒤에 못 간다. 루디는 294 로 밤의 길 3 과 같다. */
  async function 밤의길3(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart')
    await 사슬고르기(view, 'tallahart_road_of_night_3')
  }

  async function 루디고르기(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
  }

  it('지역 목록이 **±20 안의 몬스터가 있는** 것만 선다', async () => {
    const view = await 그리기({}, 'hunting')
    // 루디는 294. 탈라하트(몬스터 290-294)는 들고 츄츄 아일랜드(210-219)는 안 든다.
    await 루디고르기(view)
    await 아이디로누르기(view, 'income-sheet-region-open')

    expect(view.getByTestId('income-sheet-region-option-tallahart')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-region-option-chew_chew')).toBeNull()
    // **적힌 범위로 재지 않는다**(사용자 지적). 소멸의 여로는 200-290 이라 겹침으로
    // 재면 떴는데, 거기 몬스터는 200-209 라 lv.294 가 골라도 0 이 나온다.
    expect(view.queryByTestId('income-sheet-region-option-road_of_vanishing')).toBeNull()
  })

  /** 목록 끝이 곧 지금 갈 만한 곳이다. 참조표 차례로 세우면 그것이 맨 아래에 묻힌다. */
  it('지역은 높은 데가 먼저 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view)
    await 아이디로누르기(view, 'income-sheet-region-open')

    const 보기들 = view
      .getAllByTestId(/^income-sheet-region-option-/)
      .map((each) => each.props.testID as string)

    // 첫 칸은 `선택 안함`(값이 `null` 이라 이름이 빈 글자다). 그다음이 가장 높은 지역이다.
    expect(보기들[0]).toBe('income-sheet-region-option-')
    expect(보기들[1]).toBe('income-sheet-region-option-tallahart')
  })

  /**
   * **캐릭터를 고르기 전에는 지역에 못 간다**(2026-09-20 사용자 지시). 줄이 갈라져도 지역 줄의 목록은
   * 안내 한 줄뿐이다. 사냥터 줄도 지역을 고르기 전에는 그렇다.
   */
  it('캐릭터를 안 고르면 지역 목록에 못 간다', async () => {
    const view = await 그리기({}, 'hunting')
    await 아이디로누르기(view, 'income-sheet-region-open')

    expect(view.getByText('캐릭터를 먼저 고르세요')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-region-option-tallahart')).toBeNull()
  })

  it('지역을 안 고르면 사냥터 목록에 못 간다', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view)
    await 아이디로누르기(view, 'income-sheet-ground-open')

    expect(view.getByText('지역을 먼저 고르세요')).toBeTruthy()
  })

  it('사냥 캐릭터 목록에 `선택 안함` 이 없다', async () => {
    const view = await 그리기({}, 'hunting')
    await 아이디로누르기(view, 'income-sheet-chain-open')

    expect(view.getByTestId('income-sheet-chain-option-ocid-1')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-chain-option-')).toBeNull()
  })

  /**
   * **안내 줄은 걷었다**.
   *
   * 캐릭터를 고르면 레벨 차이가 반영돼요 한 줄이 계산기 한가운데 상시로 서 있었다. 캐릭터
   * 고르개가 바로 위에 **비어 있는 채로** 있으므로 그 사실은 이미 화면에 있고, 문장은 자리만
   * 차지했다(시트가 82vh 를 넘기던 그 자리다).
   */

  it('기억이 없는 캐릭터로 바꾸면 지역 · 사냥터가 **풀린다**', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 3')

    await 사슬고르기(view, 'ocid-2')

    // 풀린 증거는 자리표시자다. 두 줄이 다시 자기 이름을 든다.
    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
  })

  /**
   * 고른 단계의 `선택 안함` 은 **되돌리기**다(2026-09-20 사용자 지시). 그 단계와 뒤 단계가
   * 걷히고 자리표시자가 그 이름을 되찾아 다시 고를 수 있게 된다.
   */
  it('지역을 `선택 안함` 으로 되돌리면 지역과 사냥터만 풀린다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await 아이디로누르기(view, 'income-sheet-region-open')
    await 아이디로누르기(view, 'income-sheet-region-option-')

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('루디')
    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
  })

  it('사냥터를 `선택 안함` 으로 되돌리면 사냥터만 풀린다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await 아이디로누르기(view, 'income-sheet-ground-open')
    await 아이디로누르기(view, 'income-sheet-ground-option-')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('탈라하트')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
  })

  /**
   * 안 고른 단계에서는 걷을 것이 없다. 종전에는 그 한 번으로 단계가 만진 것이 되어, 알약도
   * 안 서면서 자리표시자에서 이름만 사라졌다.
   */
  it('안 고른 단계에서 `선택 안함` 을 눌러도 이름이 안 사라진다', async () => {
    const view = await 그리기()
    await 루디고르기(view)

    await 아이디로누르기(view, 'income-sheet-region-open')
    await 아이디로누르기(view, 'income-sheet-region-option-')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
  })

  it('지역을 옮기면 사냥터가 풀린다. 남의 맵으로 계산이 돌지 않는다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    // 오디움은 루디(294)의 바닥(274)에 걸쳐 목록에 남는다.
    await 사슬고르기(view, 'odium')

    // 걷힌 것이 자리표시자로 되돌아오는 것이 곧 알림이다. 고른 이름이 사라진다.
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
  })

  it('사냥터를 고르면 **획득 메소가 선다**. 사용자가 준 그 예시다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    // 기본은 1소재(30분)· 효율 100%· 버프 없음· 캐릭터 미선택(페널티 0).
    // 294 × 7.5 × 40 × 8 × 30 = 21,168,000
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 21,168,000')
  })

  /** 따로 서던 줄은 없다. 셋이 사냥터 칸 둘째 줄의 캡슐 하나에 선다. 여는 누르개 밖이다. */
  it('고른 사냥터의 포스 · 레벨 · 마릿수가 사냥터 칸 캡슐에 선다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    const 캡슐 = view.getByTestId('income-sheet-ground-summary')
    expect(캡슐).toHaveTextContent('700lv.29440마리')
    expect(within(view.getByTestId('income-sheet-ground-open')).queryByTestId('income-sheet-ground-summary')).toBeNull()
    // 읽어 주는 이름은 그림이 있든 없든 온전한 말이다.
    expect(within(캡슐).getByLabelText('어센틱 포스 700')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-ground-detail')).toBeNull()
  })

  /** 캡슐을 걷으면 사냥터를 고르는 순간 칸이 높아져 아래 줄이 밀린다. */
  it('사냥터를 안 골랐으면 캡슐의 세 값이 - 로 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view)
    await 사슬고르기(view, 'tallahart')

    expect(view.getByTestId('income-sheet-ground-summary')).toHaveTextContent('-lv.--마리')
  })

  it('소재를 치면 메소가 그만큼 는다. 하나가 30분이다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await 칸에치기(view, 'income-sheet-sojae', '2')

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('2')
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 42,336,000')
  })

  // 0 소재를 돌았다는 말은 성립하지 않는다. 메소가 0 이라 저장이 꺼진다.
  it('친 소재를 비우면 저장이 꺼진다', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    await 루디고르기(view)

    // 안 건드린 기본값은 카드가 빈 칸으로 열려 `비울` 것이 없다. 한 번 친 뒤부터 비울 수 있다.
    await 칸에치기(view, 'income-sheet-sojae', '2')
    await 칸에치기(view, 'income-sheet-sojae', '')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  /**
   * 기본값 1 은 앱이 넣은 값이라 카드에 안 싣는다. 고치려고 누른 사람이 매번 그 1 을 지우고
   * 다시 쳐야 했다(사용자 지적 2026-10-05).
   */
  it('안 건드린 소재는 카드가 빈 칸으로 열린다. 줄에는 1 이 서 있다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('1')
    await 아이디로누르기(view, 'income-sheet-sojae')

    expect(view.getByTestId('input-card-value').props.value).toBe('')
  })

  it('스테퍼를 눌러 바꾼 뒤에는 카드가 그 값을 들고 연다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await act(async () => {
      fireEvent.press(view.getByLabelText('소재 증가'))
    })
    await 아이디로누르기(view, 'income-sheet-sojae')

    expect(view.getByTestId('input-card-value').props.value).toBe('2')
  })

  /**
   * 소재 카드에는 설명 줄 없이 `+10` · `+5` · `+1` 칩이 선다.
   *
   * 소재는 한 번에 여러 개를 적는 일이 많다. 칩은 같은 시트의 다른 개수 칩처럼 큰 것이 왼쪽이다(사용자 지정 2026-12-23).
   */
  it('소재 카드에는 설명 줄이 없고 +10 · +5 · +1 칩이 이 차례로 선다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await 아이디로누르기(view, 'income-sheet-sojae')

    expect(view.queryByTestId('input-card-context')).toBeNull()
    expect(view.getByTestId('input-card-chips')).toHaveTextContent('+10+5+1')
  })

  it('소재 카드의 칩을 누르면 그만큼 더한다', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    await 아이디로누르기(view, 'income-sheet-sojae')

    await act(async () => {
      fireEvent.press(view.getByText('+5'))
    })
    await 아이디로누르기(view, 'input-card-confirm')

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('5')
  })

  // 소재는 스테퍼이고 가운데 숫자를 누르면 친다. 0 소재는 뜻이 없어 1 에서 멈춘다.
  it('소재 스테퍼는 하나씩 오르내리고 1 에서 멈춘다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    expect(view.getByLabelText('소재 감소').props.accessibilityState?.disabled).toBe(true)
    await act(async () => {
      fireEvent.press(view.getByLabelText('소재 증가'))
    })

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('2')
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 42,336,000')
    expect(view.getByLabelText('소재 감소').props.accessibilityState?.disabled).toBe(false)
  })

  /**
   * **효율 조각은 맵이 정한다**. 고르는 것은 몇
   * 마리를 놓치나 이고 %는 그 결과다. 40마리에서 하나를 놓치면 98%, 22마리면 95% 다.
   */
  it('효율 조각이 **맵의 마릿수**에서 나온다', async () => {
    const view = await 그리기()
    await 밤의길3(view) // 40마리

    expect(view.getByLabelText('100%')).toBeTruthy()
    expect(view.getByLabelText('98%')).toBeTruthy() // 39/40
    expect(view.getByLabelText('95%')).toBeTruthy() // 38/40
    expect(view.getByLabelText('93%')).toBeTruthy() // 37/40
    expect(view.getByLabelText('90%')).toBeTruthy() // 36/40
    // 옛 고정 조각(85%)은 40마리에서 나오지 않는다.
    expect(view.queryByLabelText('85%')).toBeNull()
  })

  it('맵을 바꾸면 조각 글자가 다시 계산된다. 고른 조각은 그대로다', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    await 누르기(view, '95%') // 40마리에서 둘을 놓친다

    // `성문으로 가는 길 1` 은 34마리. 둘을 놓치면 32/34 = 94% 다.
    await 사슬고르기(view, 'odium')
    await 사슬고르기(view, 'odium_road_to_castle_gate_1')

    expect(view.getByLabelText('94%').props.accessibilityState?.selected).toBe(true)
    expect(view.getByTestId('income-sheet-killed-mobs')).toHaveTextContent('32')
  })

  it('놓친 만큼 덜 잡는다. 요약 줄의 마릿수가 준다 (사용자 지정)', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    expect(view.getByTestId('income-sheet-killed-mobs')).toHaveTextContent('40')

    await 누르기(view, '95%') // 둘을 놓친다 → 38마리

    expect(view.getByTestId('income-sheet-killed-mobs')).toHaveTextContent('38')
    // 21,168,000 × 38/40
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 20,109,600')
  })

  /**
   * 사냥터 차례는 레벨 차이가 적은 순, 같으면 마릿수가 많은 순이다. 참조표 순서를 그대로
   * 쓰면 지금 갈 만한 곳 이 한가운데 묻힌다.
   */
  it('사냥터가 **레벨 차이 · 마릿수** 순으로 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view) // 294
    await 사슬고르기(view, 'odium')
    await 아이디로누르기(view, 'income-sheet-ground-open')

    const 이름들 = view
      .getAllByTestId(/^income-sheet-ground-option-/)
      .map((each) => each.props.testID.replace('income-sheet-ground-option-', ''))

    // 오디움은 몬스터가 270-274 이고 루디는 294. 274 짜리가 가장 가깝다.
    // 첫 칸은 `선택 안함`(값이 `null` 이라 이름이 빈 글자다).
    expect(이름들.slice(0, 5)).toEqual([
      '',
      'odium_laboratory_behind_locked_door_3', // 274 · 39마리
      'odium_laboratory_behind_locked_door_4', // 274 · 39마리
      'odium_laboratory_behind_locked_door_2', // 273-274 · 39마리
      'odium_laboratory_behind_locked_door_1', // 273 · 34마리
    ])
    // 참조표에서 맨 앞이던 `성문으로 가는 길 1`(270)은 뒤로 밀린다.
    expect(이름들.indexOf('odium_road_to_castle_gate_1')).toBeGreaterThan(10)
  })

  describe('인기 사냥터', () => {
    const 원래표 = huntingGroundsTable.get()
    const 인기 = 'odium_laboratory_behind_locked_door_4'
    beforeEach(() => {
      huntingGroundsTable.set({
        ...원래표,
        huntingGrounds: 원래표.huntingGrounds.map((each) => (each.key === 인기 ? { ...each, isPopular: true } : each)),
      })
    })
    afterEach(() => huntingGroundsTable.set(원래표))

    /** 인기는 사냥터를 고를 때 쓰는 정보라 목록에만 선다(사용자 지정 2026-11-12). */
    it('인기 사냥터 줄에만 왕관이 서고, 고른 뒤 닫힌 사냥터 칸에는 서지 않는다', async () => {
      const view = await 그리기({}, 'hunting')
      await 루디고르기(view)
      await 사슬고르기(view, 'odium')
      await 아이디로누르기(view, 'income-sheet-ground-open')

      expect(within(view.getByTestId(`income-sheet-ground-option-${인기}`)).getByTestId('popular-mark')).toBeTruthy()
      expect(view.getAllByTestId('popular-mark')).toHaveLength(1)

      await 아이디로누르기(view, `income-sheet-ground-option-${인기}`)

      expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('잠긴 문 뒤 실험실 4')
      expect(view.queryByTestId('popular-mark')).toBeNull()
    })
  })

  /**
   * 효율 줄은 **언제나 선다**(사용자 지정 2026-09-29). 사냥터를 고를 때 줄이 생기면 아래가 밀린다.
   * 사냥터 전에는 %를 정할 마릿수가 없어 40마리 기준 글자를 흐리게 적고 못 누른다.
   */
  it('사냥터를 고르기 전에도 효율 줄이 서고, 40마리 기준 글자로 꺼져 있다', async () => {
    const view = await 그리기({}, 'hunting')

    expect(view.getByTestId('income-sheet-efficiency')).toBeTruthy()
    for (const 글자 of ['100%', '98%', '95%', '93%', '90%']) {
      expect(view.getByLabelText(글자).props.accessibilityState?.disabled).toBe(true)
    }
    expect(view.getByLabelText('100%').props.accessibilityState?.selected).toBe(true)
  })

  it('사냥터를 고르면 그 맵의 글자로 바뀌고 눌린다', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view)
    await 사슬고르기(view, 'odium')
    await 사슬고르기(view, 'odium_road_to_castle_gate_1') // 34마리

    expect(view.getByLabelText('97%').props.accessibilityState?.disabled).not.toBe(true)
    await 누르기(view, '97%')
    expect(view.getByLabelText('97%').props.accessibilityState?.selected).toBe(true)
  })

  /**
   * **거는 자리가 둘로 갈린다**:
   *
   *   (기본 100% + 템메획 + 유니온의 부 + 어빌/유니온/스킬) × 재획비(1.2배)
   *
   * 유니온의 부는 합산 통 안이고 재획비는 그 결과 전체에 곱한다. 는 둘을 한 통에 넣어
   * ×1.7 을 냈는데, 그 값이 정정으로 갈렸다.
   */
  it('유니온의 부는 통 안, 재획비는 통 밖이다. 둘을 켜면 ×1.8', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    await 누르기(view, '유니온의 부')
    await 누르기(view, '소형 재물 획득의 비약')

    // 21,168,000 × 1.5 × 1.2 = 38,102,400 (한 통에 넣으면 35,985,600 이 된다)
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 38,102,400')
  })

  it('재획비만 켜면 ×1.2 가 걸린다. 다만 칩엔 수를 안 적는다', async () => {
    const view = await 그리기()
    await 밤의길3(view)
    await 누르기(view, '소형 재물 획득의 비약')

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 25,401,600')
    // **칩은 그림이다**. 증가율은 이미 아는 값이라 안 적는다.
    expect(view.getByLabelText('소형 재물 획득의 비약')).toHaveTextContent('')
    expect(view.getByLabelText('유니온의 부')).toHaveTextContent('')
  })

  it('칩은 **그림**이고 이름은 읽어 주는 라벨로만 남는다', async () => {
    const view = await 그리기()
    await 밤의길3(view)

    for (const [id, label] of [
      ['union', '유니온의 부'],
      ['potion', '소형 재물 획득의 비약'],
    ]) {
      // 번들 에셋이 실제로 실린다. 파일명이 어긋나면 칩이 조용히 빈다.
      // 그림은 `aria-hidden` 이라(이름은 누르개가 든다) 기본 쿼리에서 숨겨진다.
      expect(
        view.getByTestId(`income-sheet-boost-icon-${id}`, { includeHiddenElements: true }).props
          .source,
      ).toBeTruthy()
      // 이름은 **읽어 주는 라벨**로만 남는다(글자로는 안 그린다).
      expect(view.getByLabelText(label)).toHaveTextContent('')
    }
  })

  it('레벨 차이가 벌어지면 깎인다', async () => {
    const view = await 그리기({}, 'hunting')
    // 루디는 294. 몬스터가 24 낮으니 20% 에 5·6·7·8 을 더해 −46% 다. 오디움은 루디의 바닥
    // (274)에 걸쳐 있어 목록에 남는다. 남으면서 가장 많이 깎이는 자리다.
    await 루디고르기(view)
    await 사슬고르기(view, 'odium')
    await 사슬고르기(view, 'odium_road_to_castle_gate_1')

    // 페널티가 없으면 270 × 7.5 × 34 × 8 × 30 = 16,524,000 이고, 거기에 54% 가 걸린다.
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 8,922,960')
  })

  it('적는 날을 2026-11-19 로 옮기면 새 페널티 표로 다시 세고 지역 목록이 좁아진다', async () => {
    const view = await 그리기({ dateKey: '2026-11-18', todayDateKey: '2026-11-19' }, 'hunting')
    // 루디는 294. 어둠이 내리는 나무줄기 1 은 288 이라 몬스터가 6 낮다.
    await 루디고르기(view)
    await 사슬고르기(view, 'carcion')
    await 사슬고르기(view, 'carcion_darkening_tree_trunk_1')

    // 전날은 옛 표라 페널티가 없다. 288 × 7.5 × 40 × 8 × 30 = 20,736,000
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 20,736,000')

    await 날짜고르기(view, '2026-11-19')

    // 새 표는 차이 6 에서 -50% 다.
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 10,368,000')
    // 아래 끝이 294 - 10 = 284 로 좁아진다. 도원경은 몬스터가 279 까지라 빠진다.
    await 아이디로누르기(view, 'income-sheet-region-open')
    expect(view.getByTestId('income-sheet-region-option-arteria')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-region-option-dowonkyung')).toBeNull()
  })

  it('**큰 숫자는 합계이고 못 친다**', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 밤의길3(view)

    // 조각 12개 × 800만 = 9,600만
    await 칸에치기(view, 'income-sheet-fragments', '12')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')

    // `readOnly` 면 `AmountFigure` 가 입력이 아니라 글자를 그린다. `금액` 칸도 초기화도 없다.
    expect(view.queryByLabelText('금액')).toBeNull()
    expect(view.queryByLabelText('금액 초기화')).toBeNull()

    // 그 합계가 얼마인지는 **저장이 넘기는 값**이 말한다: 21,168,000 + 96,000,000 − 조각 몫의 수수료 3%(2,880,000).
    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 114_288_000, saleFeeMeso: 2_880_000 })
  })

  /**
   * **조각은 스테퍼가 아니라 치는 칸이다**(사용자 지적). 30분에 10개 내외라
   * 8소재면 80개가 넘는데, 스테퍼로는 여든 번을 눌러야 한다.
   */
  it('조각을 한 번에 친다. 스테퍼 버튼이 없다', async () => {
    const view = await 그리기({}, 'hunting')

    await 칸에치기(view, 'income-sheet-fragments', '83')

    expect(줄글자(view, 'income-sheet-fragments')).toBe('83')
    expect(view.queryByLabelText('솔 에르다 조각 증가')).toBeNull()
  })

  // 붙여넣기가 숫자 아닌 것을 들여보낸다. 조각 가격과 같은 규칙을 쓴다.
  it('조각 칸도 콤마가 섞여 들어와 값이 안 깨진다', async () => {
    const view = await 그리기({}, 'hunting')

    await 칸에치기(view, 'income-sheet-fragments', '1,2340')

    expect(줄글자(view, 'income-sheet-fragments')).toBe('12,340')
  })

  /**
   * **조각은 곁다리다**(2026-09-09 사용자 지시). 이 기록의 본체는 획득 메소이고, 계산기에서
   * 그것은 사냥터가 정한다. 사냥터 없이 조각만 적힌 행은 사냥 기록이 아니다.
   */
  it('사냥터를 안 고르면 조각을 적어도 저장이 안 된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 칸에치기(view, 'income-sheet-fragments', '1')
    await 칸에치기(view, 'income-sheet-fragment-price', '1000000')
    await 이름으로누르기(view, '저장')

    expect(onSave).not.toHaveBeenCalled()
  })

  it('사냥터를 고르면 저장이 켜진다. 조각은 거기에 더해진다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 밤의길3(view)
    await 칸에치기(view, 'income-sheet-fragments', '1')
    await 칸에치기(view, 'income-sheet-fragment-price', '1000000')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ item: '밤의 길 3', itemKey: 'tallahart_road_of_night_3' })
  })

  it('아무것도 안 고르면 저장이 안 된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 이름으로누르기(view, '저장')

    expect(onSave).not.toHaveBeenCalled()
  })

  /**
   * **계산 입력을 함께 남긴다**. 없으면 수정 시트가 빈 계산기로 열려 만지는 순간
   * 금액이 덮인다.
   */
  it('저장이 계산 입력 여섯을 함께 넘긴다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 밤의길3(view)
    await 루디고르기(view)
    await 누르기(view, '90%') // 40마리에서 넷을 놓친다
    await 누르기(view, '유니온의 부')
    await 칸에치기(view, 'income-sheet-sojae', '2')
    await 칸에치기(view, 'income-sheet-fragments', '35')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'hunting',
      // 사냥터는 `itemKey` 에 key, `item` 에 그때 이름. key 가 전역 유일이라 지역이 따라온다.
      item: '밤의 길 3',
      itemKey: 'tallahart_road_of_night_3',
      ocid: 'ocid-1',
      hunt: {
        // **그때의** 레벨이다. 캐릭터가 레벨업해도 이 기록의 금액은 안 흔들린다.
        characterLevel: 294,
        missedMobs: 4,
        boosts: ['union'],
        sojae: 2,
        fragments: 35,
        fragmentPrice: 8_000_000,
      },
    })
  })

  it('수정으로 열면 **저장해 둔 것이 그대로 선다**', async () => {
    const view = await 그리기({
      editing: {
        id: 'inc-h',
        ocid: 'ocid-1',
        earnedOn: '2026-08-23',
        category: 'hunting' as const,
        item: '밤의 길 3',
        itemKey: 'tallahart_road_of_night_3',
        mesoAmount: 50_000_000,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        itemKind: null,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        quantity: null,
        hunt: {
          mode: 'calculator' as const,
          characterLevel: 294,
          missedMobs: 3,
          boosts: ['union', 'potion'],
          sojae: 3,
          fragments: 7,
          fragmentPrice: 8_000_000,
          mesoRate: 161,
          unionTier: 3,
        },
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('탈라하트')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 3')
    // 저장된 것은 **셋을 놓쳤다** 이고, 40마리 맵이라 글자가 93% 로 선다.
    expect(view.getByLabelText('93%').props.accessibilityState?.selected).toBe(true)
    expect(view.getByTestId('income-sheet-killed-mobs')).toHaveTextContent('37')
    // 켜고 끄는 것이라 **체크박스**다. 상태가 `selected` 가 아니라 `checked` 다.
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(true)
    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('3')
    expect(줄글자(view, 'income-sheet-fragments')).toBe('7')
    expect(줄글자(view, 'income-sheet-fragment-price')).toBe('8,000,000')
  })

  // 계산기로 적힌 기록은 계산기로 열린다. 모드를 고르는 칸은 안 뜬다.
  it('계산기로 적힌 기록은 계산기로 열리고, 모드를 못 바꾼다', async () => {
    const view = await 그리기({
      editing: {
        ...옛사냥행,
        item: '밤의 길 3',
        itemKey: 'tallahart_road_of_night_3',
        hunt: {
          mode: 'calculator' as const,
          characterLevel: 294,
          missedMobs: 0,
          boosts: [],
          sojae: 2,
          fragments: 0,
          fragmentPrice: 0,
          mesoRate: 0,
          unionTier: 3,
        },
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('income-sheet-chain-open')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-hunt-mode')).toBeNull()
  })
})

/**
 * 사냥 **수동 입력**.
 *
 * 계산기는 사냥터 하나에 머무는 것을 전제하고 그 사냥터가 참조표 안에 있어야 한다. 그 밖의 사냥은
 * 획득 메소를 사람이 친다.
 */
/**
 * 사냥은 **같은 자리를 반복해서 적는다**. 캐릭터를 고르면 그 캐릭터가 마지막에 쓴 지역 · 사냥터 ·
 * 켠 아이템이 선다(이슈 #567). 기억이 한 벌이던 때는 다른 캐릭터를 고르면 엉뚱한 사냥터가 들어왔다.
 *
 * 기억이 있으면 덮어쓰고, 없거나 되살릴 수 없으면 비운다(사용자 결정 2026-09-29).
 */
describe('캐릭터를 고르면 그 캐릭터의 마지막 사냥이 선다', () => {
  const 기억 = {
    'ocid-1': { groundKey: 'tallahart_road_of_night_3', boosts: ['union'], unionTier: 3 as const },
    'ocid-2': { groundKey: 'chew_chew_colorful_forest_1', boosts: [], unionTier: 3 as const },
  }

  it('지역 · 사냥터 · 켠 아이템이 한 번에 선다', async () => {
    const view = await 그리기({ lastHunts: 기억 }, 'hunting')

    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('탈라하트')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 3')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(true)
    expect(view.getByLabelText('소형 재물 획득의 비약').props.accessibilityState?.checked).toBe(false)
    // 21,168,000 × 1.5. 되살린 사냥터와 아이템으로 금액까지 선다.
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 31,752,000')
  })

  it('다른 캐릭터로 바꾸면 그 캐릭터의 기억으로 덮어쓴다', async () => {
    const view = await 그리기({ lastHunts: 기억 }, 'hunting')
    await 사슬고르기(view, 'ocid-1')

    await 사슬고르기(view, 'ocid-2')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('츄츄 아일랜드')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('알록달록 숲지대 1')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
  })

  it('손으로 고친 사냥터도 캐릭터를 바꾸면 덮어쓴다', async () => {
    const view = await 그리기({ lastHunts: 기억 }, 'hunting')
    await 사슬고르기(view, 'ocid-2')
    await 사슬고르기(view, 'chew_chew_colorful_forest_2')

    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 3')
  })

  it('기억이 없는 캐릭터로 바꾸면 지역 · 사냥터 · 켠 아이템을 비운다', async () => {
    const view = await 그리기({ lastHunts: { 'ocid-1': 기억['ocid-1'] } }, 'hunting')
    await 사슬고르기(view, 'ocid-1')

    await 사슬고르기(view, 'ocid-2')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
  })

  // 고른 것이 그대로인데 손으로 고친 사냥터가 덮이면 안 된다.
  it('같은 캐릭터를 다시 고르면 아무것도 안 바뀐다', async () => {
    const view = await 그리기({ lastHunts: 기억 }, 'hunting')
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart_road_of_night_4')
    await 누르기(view, '유니온의 부')

    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 4')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
  })

  /**
   * 창의 바닥이 몬스터 레벨 −20 이라 20 이상 레벨업하면 지난 지역이 목록에서 빠진다. 그 값을
   * 세우면 목록에 없는 값을 든 줄이 되어 이름도 자리표시자도 안 선다. 아델은 210 이다.
   */
  it.each([
    ['그 레벨로 못 가는 지역', 'tallahart_road_of_night_3'],
    ['참조표에서 사라진 사냥터', 'lost_hunting_ground'],
  ])('%s면 비운다', async (_, groundKey) => {
    const view = await 그리기({ lastHunts: { 'ocid-2': { groundKey, boosts: ['union'], unionTier: 3 as const } } }, 'hunting')

    await 사슬고르기(view, 'ocid-2')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
    expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
  })

  /**
   * 아이템을 지우거나 `id` 를 바꾸면 기억한 글자가 아무것도 안 가리킨다. 그대로 세우면 화면에는
   * 아무 체크도 없는데 새 기록에는 그 글자가 박힌다.
   */
  it('참조표에 없는 아이템 id 는 안 세운다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      onSave,
      lastHunts: { 'ocid-1': { groundKey: 'tallahart_road_of_night_3', boosts: ['union', 'ghost'], unionTier: 3 as const } },
    })
    await 사슬고르기(view, 'ocid-1')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0].hunt).toMatchObject({ boosts: ['union'] })
  })

  it('캐릭터를 고르기 전에는 아무것도 안 선다', async () => {
    const view = await 그리기({ lastHunts: 기억 }, 'hunting')

    expect(view.getByTestId('income-sheet-region-value')).toHaveTextContent('지역 선택')
    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
  })

  describe('수정으로 연 기록', () => {
    const 수정기록 = {
      ...옛사냥행,
      id: 'inc-edit',
      ocid: 'ocid-1',
      item: '밤의 길 4',
      itemKey: 'tallahart_road_of_night_4',
      hunt: {
        mode: 'calculator' as const,
        characterLevel: 294,
        missedMobs: 0,
        boosts: [],
        sojae: 1,
        fragments: 0,
        fragmentPrice: 0,
        mesoRate: 0,
        unionTier: 3 as const,
      },
    }

    // 옛 기록을 열어 보기만 해도 금액이 달라지면 안 된다.
    it('열 때는 기록에 박힌 값이 선다', async () => {
      const view = await 그리기({ lastHunts: 기억, editing: 수정기록, onDelete: jest.fn() })

      expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('밤의 길 4')
      expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(false)
    })

    it('캐릭터를 바꾸면 그 캐릭터의 기억으로 덮어쓴다', async () => {
      const view = await 그리기({ lastHunts: 기억, editing: 수정기록, onDelete: jest.fn() })

      await 사슬고르기(view, 'ocid-2')

      expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('알록달록 숲지대 1')
      expect(view.getByLabelText('수정').props.accessibilityState?.disabled).not.toBe(true)
    })

    it('기억이 없는 캐릭터로 바꾸면 비우고 수정이 꺼진다', async () => {
      const view = await 그리기({ lastHunts: {}, editing: 수정기록, onDelete: jest.fn() })

      await 사슬고르기(view, 'ocid-2')

      expect(view.getByTestId('income-sheet-ground-value')).toHaveTextContent('사냥터 선택')
      expect(view.getByLabelText('수정').props.accessibilityState?.disabled).toBe(true)
    })
  })
})

/**
 * 유니온의 부는 1 · 2 · 3단계가 10 · 20 · 30분 간다(사용자 제공). 1소재(30분)마다 하나를 쓰므로 사냥 전체로
 * 보면 +50% × (단계 분 ÷ 30) 이 통 안에 든다.
 */
describe('유니온의 부 단계', () => {
  async function 밤의길3(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart')
    await 사슬고르기(view, 'tallahart_road_of_night_3')
  }
  const 단계 = (view: Rendered, 이름: string) => view.getByLabelText(이름).props.accessibilityState

  it('유니온의 부를 안 켜면 꺼져 있고, 켜면 눌린다', async () => {
    const view = await 그리기({}, 'hunting')
    expect(단계(view, '1단계')?.disabled).toBe(true)

    await 누르기(view, '유니온의 부')

    expect(단계(view, '1단계')?.disabled).not.toBe(true)
  })

  // 21,168,000 × (1 + 50% × 10/30) = 24,696,000. 메소 획득량 줄도 같은 값으로 센다.
  it('1단계면 10분 몫만 든다. 메소 획득량 줄도 그 값이다', async () => {
    const view = await 그리기({}, 'hunting')
    await 밤의길3(view)
    await 누르기(view, '유니온의 부')
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 31,752,000')

    await 누르기(view, '1단계')

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 24,696,000')
    expect(메획(view)).toBe('16%')
  })

  it('고른 단계를 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 밤의길3(view)
    await 누르기(view, '유니온의 부')
    await 누르기(view, '2단계')

    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0].hunt).toMatchObject({ boosts: ['union'], unionTier: 2 })
  })

  it('캐릭터를 고르면 그 캐릭터가 마지막에 고른 단계가 선다. 기억이 없으면 3단계다', async () => {
    const view = await 그리기(
      { lastHunts: { 'ocid-1': { groundKey: 'tallahart_road_of_night_3', boosts: ['union'], unionTier: 1 } } },
      'hunting',
    )

    await 사슬고르기(view, 'ocid-1')
    expect(단계(view, '1단계')?.selected).toBe(true)

    await 사슬고르기(view, 'ocid-2')
    expect(단계(view, '3단계')?.selected).toBe(true)
  })

  it('수정으로 열면 기록의 단계가 선다', async () => {
    const view = await 그리기({
      editing: {
        ...옛사냥행,
        ocid: 'ocid-1',
        item: '밤의 길 3',
        itemKey: 'tallahart_road_of_night_3',
        hunt: {
          mode: 'calculator' as const,
          characterLevel: 294,
          missedMobs: 0,
          boosts: ['union'],
          sojae: 1,
          fragments: 0,
          fragmentPrice: null,
          mesoRate: 0,
          unionTier: 2,
        },
      },
      onDelete: jest.fn(),
    })

    expect(단계(view, '2단계')?.selected).toBe(true)
    expect(단계(view, '2단계')?.disabled).not.toBe(true)
  })
})

describe('사냥 수동 입력', () => {
  async function 직접입력켜기(view: Rendered): Promise<void> {
    await 이름으로누르기(view, '직접 입력')
  }

  // 계산기와 같은 스테퍼라 카드도 같다.
  it('소재 카드는 계산기와 같다. 설명 줄이 없고 +10 · +5 · +1 칩이 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 직접입력켜기(view)

    await 아이디로누르기(view, 'income-sheet-sojae')

    expect(view.queryByTestId('input-card-context')).toBeNull()
    expect(view.getByTestId('input-card-chips')).toHaveTextContent('+10+5+1')
  })

  // 사냥을 적는 방법이 셋이라 체크 하나로는 못 고른다. 다른 칸과 같은 줄 모양으로 칸 판 맨 위에 둔다(사용자 선택 2026-12-21).
  it('입력 방식 줄은 칸 판의 첫 줄이고 간편 입력으로 시작한다', async () => {
    const view = await 그리기({}, 'hunting')

    const 줄 = view.getByTestId('income-sheet-hunt-mode')
    expect(within(줄).getByText('입력 방식')).toBeTruthy()
    expect(['간편 입력', '핸즈', '직접 입력'].map((이름) => within(줄).getByLabelText(이름).props.accessibilityState?.selected)).toEqual([
      true,
      false,
      false,
    ])
    // 캐릭터 줄보다 앞이다.
    const 차례 = view.getAllByTestId(/^income-sheet-(hunt-mode|chain-open)$/).map((node) => node.props.testID)
    expect(차례).toEqual(['income-sheet-hunt-mode', 'income-sheet-chain-open'])
  })

  it('켜면 계산기 줄이 걷히고 획득 메소가 치는 칸이 된다', async () => {
    const view = await 그리기({}, 'hunting')
    expect(view.getByTestId('income-sheet-chain-open')).toBeTruthy()

    await 직접입력켜기(view)

    expect(view.queryByTestId('income-sheet-meso-line')).toBeNull()
    expect(view.queryByTestId('income-sheet-meso-line')).toBeNull()
    expect(view.queryByTestId('income-sheet-efficiency')).toBeNull()
    // 같은 자리·같은 라벨인데 못 치던 줄이 치는 칸이 된다.
    expect(view.getByTestId('income-sheet-hunt-meso').props.editable).not.toBe(false)
  })

  // 계산기와 같은 소재 스테퍼다. 직접 입력 기록도 소재로 세야 하루 목록과 통계가 계산기 기록과 같은 말로 센다(사용자 지시 2026-11-30).
  it('소재 스테퍼가 캐릭터 줄 바로 아래, 획득 메소 줄 위에 서고 1 에서 시작해 1 에서 멈춘다', async () => {
    const view = await 그리기({}, 'hunting')
    await 직접입력켜기(view)

    const tree = JSON.stringify(view.toJSON())
    expect(tree.indexOf('"income-sheet-chain')).toBeGreaterThan(-1)
    expect(tree.indexOf('"income-sheet-chain')).toBeLessThan(tree.indexOf('"income-sheet-sojae"'))
    expect(tree.indexOf('"income-sheet-sojae"')).toBeLessThan(tree.indexOf('"income-sheet-hunt-meso"'))
    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('1')
    expect(view.getByLabelText('소재 감소').props.accessibilityState?.disabled).toBe(true)

    await act(async () => {
      fireEvent.press(view.getByLabelText('소재 증가'))
    })

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('2')
  })

  it('수정으로 연 직접 입력 기록은 저장된 소재 수로 선다', async () => {
    const view = await 그리기({
      editing: { ...옛사냥행, ocid: 'ocid-1', hunt: { mode: 'manual', typedMeso: 1_200_000_000, sojae: 4, fragments: 0, fragmentPrice: null } },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('income-sheet-sojae')).toHaveTextContent('4')
  })

  it('합계는 친 메소 + 조각 × 가격이다', async () => {
    const view = await 그리기({}, 'hunting')
    await 직접입력켜기(view)

    await 아이디로치기(view, 'income-sheet-hunt-meso', '1000000000')
    await 칸에치기(view, 'income-sheet-fragments', '83')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('16억 6400만')
  })

  it('조각을 안 넣으면 친 메소가 곧 합계다', async () => {
    const view = await 그리기({}, 'hunting')
    await 직접입력켜기(view)

    await 아이디로치기(view, 'income-sheet-hunt-meso', '500000000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('5억')
  })

  // `약` 은 **미리 세어 둔 값**이라는 뜻이다. 친 값에 붙이면 아무것도 안 가른다.
  it('합계에 `약` 이 안 붙는다', async () => {
    const view = await 그리기({}, 'hunting')
    await 직접입력켜기(view)

    await 아이디로치기(view, 'income-sheet-hunt-meso', '500000000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('5억')
    expect(view.getByTestId('income-sheet-amount')).not.toHaveTextContent('약')
  })

  /** 여기서도 조각은 곁다리다. 본체는 사람이 치는 획득 메소다(2026-09-09 사용자 지시). */
  it('획득 메소를 안 치면 조각을 적어도 저장이 안 된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 직접입력켜기(view)

    await 칸에치기(view, 'income-sheet-fragments', '83')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')
    await 이름으로누르기(view, '저장')

    expect(onSave).not.toHaveBeenCalled()
  })

  it('저장하면 수동으로 적힌 행이 되고 사냥터 이름은 비어 있다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 직접입력켜기(view)

    await 사슬고르기(view, 'ocid-1')
    await 칸에치기(view, 'income-sheet-sojae', '4')
    await 아이디로치기(view, 'income-sheet-hunt-meso', '1000000000')
    await 칸에치기(view, 'income-sheet-fragments', '83')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')
    await 이름으로누르기(view, '저장')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'hunting',
        item: null,
        itemKey: null,
        // 10억 + 83 × 800만 − 조각 몫의 수수료 3%(19,920,000)
        mesoAmount: 1_644_080_000,
        saleFeePercent: 3,
        saleFeeMeso: 19_920_000,
        saleFeeAuto: true,
        itemKind: null,
        // 소재 수는 기록의 수량이 아니라 사냥 입력에 든다. 계산기 기록과 같다.
        quantity: null,
        hunt: {
          mode: 'manual',
          typedMeso: 1_000_000_000,
          sojae: 4,
          fragments: 83,
          fragmentPrice: 8_000_000,
        },
      }),
    )
  })

  /**
   *  이전에 적힌 사냥 행. 조각이 없어 **합계가 곧 획득 메소**라
   * 되짚는 것이지 지어내는 것이 아니다.
   */
  it('옛 사냥 기록은 수동 입력으로 열리고 저장된 금액이 선다', async () => {
    const view = await 그리기({ editing: 옛사냥행, onDelete: jest.fn() })

    expect(view.queryByTestId('income-sheet-meso-line')).toBeNull()
    expect(줄글자(view, 'income-sheet-hunt-meso')).toBe('1,200,000,000')
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('12억')
    // 모드는 기록이 정했다. 바꾸는 칸이 없다.
    expect(view.queryByTestId('income-sheet-hunt-mode')).toBeNull()
  })

  // 칸이 없다는 것과 값을 지운다는 것은 다르다. 목록이 그 이름을 적고 있다.
  it('옛 행을 고쳐 저장해도 사냥터 이름이 안 지워진다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ editing: 옛사냥행, onDelete: jest.fn(), onSave })

    // 옛 행은 캐릭터가 비어 있다. 사냥 기록은 캐릭터를 골라야 다시 저장된다.
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-hunt-meso', '900000000')
    await 이름으로누르기(view, '수정')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        item: '엘리시움',
        itemKey: null,
        mesoAmount: 900_000_000,
        // 소재 줄을 안 건드리면 1소재다. 목록이 이 기록을 1소재로 적던 것과 같다.
        hunt: { mode: 'manual', typedMeso: 900_000_000, sojae: 1, fragments: 0, fragmentPrice: null },
      }),
    )
  })
})

describe('사냥 핸즈', () => {
  async function 핸즈고르기(view: Rendered): Promise<void> {
    await 이름으로누르기(view, '핸즈')
  }

  // 칩은 소재만 받았다. 시간은 몇 시간 단위라 하나씩 오르내리는 스테퍼로 충분하다.
  it('시간 카드에는 칩이 없다', async () => {
    const view = await 그리기({}, 'hunting')
    await 핸즈고르기(view)

    await 아이디로누르기(view, 'income-sheet-hours')

    expect(view.getByTestId('input-card-value')).toBeTruthy()
    expect(view.queryByTestId('input-card-chips')).toBeNull()
  })

  /** 루디(294) · 메획 165. 핸즈 혜택 50 을 더해 215% 다. 294 × 7.5 × 310마리 × 60분 × 3.15 */
  const 루디한시간 = 129_190_950

  // 핸즈는 사냥터를 고르지 않고 쓴 시간만큼 사냥한다. 소형 재물 획득의 비약과 유니온의 부도 안 걸린다.
  it('핸즈를 고르면 지역 · 사냥터 · 사냥 효율 · 소비 줄이 걷히고 메소 획득량과 시간이 한 줄에 선다', async () => {
    const view = await 그리기({}, 'hunting')
    await 핸즈고르기(view)

    for (const testID of ['income-sheet-region', 'income-sheet-ground', 'income-sheet-efficiency', 'income-sheet-boost-line', 'income-sheet-sojae']) {
      expect(view.queryByTestId(testID)).toBeNull()
    }
    expect(view.getByTestId('income-sheet-hunt-mode')).toBeTruthy()
    expect(within(view.getByTestId('income-sheet-meso-line')).getByTestId('income-sheet-hours')).toHaveTextContent('1')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('캐릭터를 고르면 메획에 핸즈 혜택을 더해 적고, 시간만큼 센 메소를 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, loadMesoRate: async () => ({ kind: 'read' as const, percent: 165 }) }, 'hunting')
    await 핸즈고르기(view)
    await 사슬고르기(view, 'ocid-1')

    expect(메획(view)).toBe('215%')
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent(`약 ${루디한시간.toLocaleString()}`)

    await 칸에치기(view, 'income-sheet-hours', '3')
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent(`약 ${(루디한시간 * 3).toLocaleString()}`)
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('약 3억 8757만 2850')

    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'hunting',
      ocid: 'ocid-1',
      itemKey: null,
      quantity: null,
      mesoAmount: 루디한시간 * 3,
      hunt: { mode: 'hands', characterLevel: 294, hours: 3, mesoRate: 165, fragments: 0, fragmentPrice: null },
    })
  })

  it('핸즈로 적은 기록은 핸즈 폼으로 열리고 입력 방식 줄이 없다', async () => {
    const 핸즈기록: IncomeRecord = {
      ...옛사냥행,
      id: 'inc-hands',
      ocid: 'ocid-1',
      item: null,
      itemKey: null,
      quantity: null,
      mesoAmount: 루디한시간 * 2,
      hunt: { mode: 'hands', characterLevel: 294, hours: 2, mesoRate: 165, fragments: 0, fragmentPrice: null },
    }
    const loadMesoRate = jest.fn(async () => ({ kind: 'read' as const, percent: 0 }))
    const view = await 그리기({ editing: 핸즈기록, loadMesoRate, onDelete: jest.fn() })

    expect(view.queryByTestId('income-sheet-hunt-mode')).toBeNull()
    expect(view.getByTestId('income-sheet-hours')).toHaveTextContent('2')
    // 그때의 메획으로 다시 센다. 지금 메획을 읽으면 옛 기록의 금액이 열 때마다 달라진다.
    expect(메획(view)).toBe('215%')
    expect(loadMesoRate).not.toHaveBeenCalled()
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('약 2억 5838만 1900')
  })
})

/**
 * 조각 가격 칸을 비우면 그 조각이 캐릭터 보관에 든다(2026-09-17 사용자 지정). 체크박스로 고르던 것을
 * 칸이 대신한다.
 *
 * 빈 칸과 0 은 다르다. 빈 칸은 가격을 안 적은 것이라 `null` 로 저장되고, 0 은 0 메소에 판 기록이다.
 */
describe('조각 가격을 비우면 보관', () => {
  전리품판매가없는표로연다()

  async function 밤의길3(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart')
    await 사슬고르기(view, 'tallahart_road_of_night_3')
  }

  function 사냥기록(hunt: NonNullable<IncomeRecord['hunt']>, mesoAmount: number): IncomeRecord {
    return {
      ...옛사냥행,
      id: 'inc-stored',
      ocid: 'ocid-1',
      item: hunt.mode === 'calculator' ? '밤의 길 3' : null,
      itemKey: hunt.mode === 'calculator' ? 'tallahart_road_of_night_3' : null,
      mesoAmount,
      hunt,
    }
  }

  function 계산기(fragments: number, fragmentPrice: number | null): NonNullable<IncomeRecord['hunt']> {
    return {
      mode: 'calculator',
      characterLevel: 294,
      missedMobs: 0,
      boosts: [],
      sojae: 1,
      fragments,
      fragmentPrice,
      mesoRate: 0,
      unionTier: 3,
    }
  }

  // 수정에서는 `입력 방식` 줄도 안 선다. 방식을 바꾸면 앱이 센 합계가 사람이 친 값으로 둔갑한다.
  it('수정으로 열면 입력 방식 줄이 없다', async () => {
    const view = await 그리기({ editing: 사냥기록(계산기(40, null), 21_168_000), onDelete: jest.fn() })

    expect(view.queryByTestId('income-sheet-hunt-mode')).toBeNull()
  })

  // 정산의 `개당 가격` 도 조각 개당 값이다. 이름이 달라도 넣는 값이 같아서 눈금을 맞춘다.
  it('조각 정산의 개당 가격도 같은 칩을 든다', async () => {
    const view = await 그리기({}, 'sol_erda_fragment')

    await 아이디로누르기(view, 'income-sheet-settle-price')

    const card = within(view.getByTestId('input-card'))
    expect(card.getByText('+1만')).toBeTruthy()
    expect(card.getByText('+100만')).toBeTruthy()
    expect(card.queryByText('+1억')).toBeNull()
  })

  // 손으로 적는 폼은 칩을 아예 안 넘기고 있었다. 같은 이름의 칸이 두 폼에서 다르게 선다.
  it('손입력 폼의 같은 칸도 같은 칩을 든다', async () => {
    const view = await 그리기({}, 'hunting')
    await 이름으로누르기(view, '직접 입력')

    await 아이디로누르기(view, 'income-sheet-fragment-price')

    const card = within(view.getByTestId('input-card'))
    expect(card.getByText('+1만')).toBeTruthy()
    expect(card.getByText('+100만')).toBeTruthy()
  })

  it('계산기에서 가격을 비우면 조각 값이 합계에서 빠지고 가격이 null 로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 밤의길3(view)
    await 칸에치기(view, 'income-sheet-fragments', '12')

    await 이름으로누르기(view, '저장')
    // 밤의 길 3 · 1소재의 메소 21,168,000 만 선다. 조각 12개는 개수로만 남는다.
    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 21_168_000,
      hunt: { fragments: 12, fragmentPrice: null },
    })
    expect('fragmentsDeferred' in onSave.mock.calls[0][0].hunt).toBe(false)
  })

  it('수동 입력에서 가격을 비우면 합계가 친 메소뿐이다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 이름으로누르기(view, '직접 입력')
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-hunt-meso', '1000000000')
    await 칸에치기(view, 'income-sheet-fragments', '83')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('10억')
    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 1_000_000_000,
      hunt: { mode: 'manual', typedMeso: 1_000_000_000, sojae: 1, fragments: 83, fragmentPrice: null },
    })
  })

  // 0 은 적은 값이다. 커서가 빠질 때 빈 칸으로 접히면 보관으로 둔갑한다.
  it('0 을 치면 커서가 빠져도 `0` 이 남고 0 으로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 밤의길3(view)
    await 칸에치기(view, 'income-sheet-fragments', '12')
    await 칸에치기(view, 'income-sheet-fragment-price', '000')
    await act(async () => {
      fireEvent(view.getByTestId('income-sheet-fragment-price'), 'blur')
    })

    expect(줄글자(view, 'income-sheet-fragment-price')).toBe('0')
    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 21_168_000,
      hunt: { fragments: 12, fragmentPrice: 0 },
    })
  })

  it('친 가격을 지우면 다시 null 이다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 밤의길3(view)
    await 칸에치기(view, 'income-sheet-fragments', '12')
    await 칸에치기(view, 'income-sheet-fragment-price', '8000000')
    await 칸에치기(view, 'income-sheet-fragment-price', '')

    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 21_168_000, hunt: { fragmentPrice: null } })
  })

  /** 둘을 같게 그리면 연 기록을 저장만 해도 보관에 들고 난다. */
  it('수정으로 열면 안 적은 가격은 빈 칸으로 서고 그대로 저장하면 null 로 남는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ editing: 사냥기록(계산기(40, null), 21_168_000), onDelete: jest.fn(), onSave })

    expect(줄글자(view, 'income-sheet-fragment-price')).toBe('미입력 시 보관')
    await 이름으로누르기(view, '수정')
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 21_168_000, hunt: { fragments: 40, fragmentPrice: null } })
  })

  it('수정으로 열면 가격 0 은 `0` 으로 서고 그대로 저장하면 0 으로 남는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ editing: 사냥기록(계산기(40, 0), 21_168_000), onDelete: jest.fn(), onSave })

    expect(줄글자(view, 'income-sheet-fragment-price')).toBe('0')
    await 이름으로누르기(view, '수정')
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 21_168_000, hunt: { fragments: 40, fragmentPrice: 0 } })
  })

  it('판 가격이 적힌 기록을 열어 가격을 지우면 보관으로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      editing: 사냥기록({ mode: 'manual', typedMeso: 500_000_000, sojae: 1, fragments: 10, fragmentPrice: 7_000_000 }, 570_000_000),
      onDelete: jest.fn(),
      onSave,
    })
    expect(줄글자(view, 'income-sheet-fragment-price')).toBe('7,000,000')

    await 칸에치기(view, 'income-sheet-fragment-price', '')
    await 이름으로누르기(view, '수정')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 500_000_000,
      hunt: { mode: 'manual', typedMeso: 500_000_000, sojae: 1, fragments: 10, fragmentPrice: null },
    })
  })
  /**
   * 수정으로 연 사냥 기록의 조각을 정산 · 헥사 강화가 가져갔으면 그보다 줄일 수 없다. 화면이 그 기록으로 센 최소 개수를
   * 넘기고, 조각 개수 카드가 그것을 보이고 막는다. 저장을 누른 뒤에야 막힌 것을 알지 않게 하려는 것이다.
   */
  describe('최소 개수', () => {
    const 수동 = { mode: 'manual', typedMeso: 500_000_000, sojae: 1, fragments: 100, fragmentPrice: null } as const

    async function 조각카드열기(view: Rendered): Promise<void> {
      await 아이디로누르기(view, 'income-sheet-fragments')
    }

    it.each([
      ['계산기', () => 사냥기록(계산기(100, null), 21_168_000)],
      ['수동', () => 사냥기록(수동, 500_000_000)],
    ])('%s 폼은 조각 개수 카드의 설명 줄에 최소 개수를 세우고, 그보다 적으면 입력이 안 눌린다', async (_폼, 기록) => {
      const editing = 기록()
      const loadHuntFragmentFloor = jest.fn(async () => 60)
      const view = await 그리기({ editing, onDelete: jest.fn(), loadHuntFragmentFloor })

      await 조각카드열기(view)

      expect(loadHuntFragmentFloor).toHaveBeenCalledWith(editing)
      expect(view.getByTestId('input-card-context')).toHaveTextContent('솔 에르다 조각 · 최소 60개')
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '59')
      })
      await 아이디로누르기(view, 'input-card-confirm')
      expect(줄글자(view, 'income-sheet-fragments')).toBe('100')

      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '60')
      })
      await 아이디로누르기(view, 'input-card-confirm')
      expect(줄글자(view, 'income-sheet-fragments')).toBe('60')
    })

    it('최소 개수가 0 이면 설명 줄은 그대로다', async () => {
      const view = await 그리기({ editing: 사냥기록(수동, 500_000_000), onDelete: jest.fn() })

      await 조각카드열기(view)

      expect(view.getByTestId('input-card-context')).toHaveTextContent(/^솔 에르다 조각$/)
    })

    it('새 기록은 최소 개수를 읽지 않는다', async () => {
      const loadHuntFragmentFloor = jest.fn(async () => 60)
      const view = await 그리기({ loadHuntFragmentFloor }, 'hunting')
      await 이름으로누르기(view, '직접 입력')

      await 조각카드열기(view)

      expect(loadHuntFragmentFloor).not.toHaveBeenCalled()
      expect(view.getByTestId('input-card-context')).toHaveTextContent(/^솔 에르다 조각$/)
    })

    // 조각이 보관에 드는지, 어느 캐릭터 · 날짜에 드는지가 달라지면 연 기록으로 센 최소 개수가 맞지 않는다. 막히는지는 저장이 본다.
    it.each([
      ['조각 가격을 채우면', (view: Rendered) => 칸에치기(view, 'income-sheet-fragment-price', '7000000')],
      ['캐릭터를 바꾸면', (view: Rendered) => 사슬고르기(view, 'ocid-2')],
      ['날짜를 바꾸면', (view: Rendered) => 날짜고르기(view, '2026-08-22')],
    ])('%s 최소 개수가 서지 않고 그보다 적어도 입력이 눌린다', async (_바꾼것, 바꾸기) => {
      const view = await 그리기({ editing: 사냥기록(수동, 500_000_000), onDelete: jest.fn(), loadHuntFragmentFloor: async () => 60 })

      await 바꾸기(view)
      await 조각카드열기(view)

      expect(view.getByTestId('input-card-context')).toHaveTextContent(/^솔 에르다 조각$/)
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '10')
      })
      await 아이디로누르기(view, 'input-card-confirm')
      expect(줄글자(view, 'income-sheet-fragments')).toBe('10')
    })
  })
})

/**
 * 사냥 기록은 캐릭터를 골라야 저장된다(2026-09-16 사용자 지정). 솔 에르다 조각 보관이 캐릭터별이라
 * 캐릭터 없는 사냥 기록의 조각은 갈 곳이 없다.
 */
describe('사냥 기록의 캐릭터', () => {
  it('수동 입력은 획득 메소를 쳐도 캐릭터가 없으면 저장이 꺼진다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, 'hunting')
    await 이름으로누르기(view, '직접 입력')
    await 아이디로치기(view, 'income-sheet-hunt-meso', '1000000000')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    await 사슬고르기(view, 'ocid-2')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).not.toBe(true)
  })

  it('수동 입력의 캐릭터 목록에 `선택 안함` 이 없다', async () => {
    const view = await 그리기({}, 'hunting')
    await 이름으로누르기(view, '직접 입력')

    await 아이디로누르기(view, 'income-sheet-chain-open')

    expect(view.getByTestId('income-sheet-chain-option-ocid-1')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-chain-option-')).toBeNull()
  })

  it('캐릭터 없이 적힌 옛 사냥 기록은 캐릭터가 빈 채 열리고 저장이 꺼져 있다', async () => {
    const view = await 그리기({ editing: 옛사냥행, onDelete: jest.fn() })

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(view.getByLabelText('수정').props.accessibilityState?.disabled).toBe(true)
  })
})

/**
 * 솔 에르다 조각 정산(이슈 #441). 사냥에서 가격을 비워 보관한 조각을 판 날에 적는다.
 *
 * 보관은 캐릭터별이고 고른 날까지 쌓인 것만 센다. 시트는 저장소를 모르므로 화면이 넘긴 함수로 읽는다.
 */
describe('솔 에르다 조각 정산', () => {
  전리품판매가없는표로연다()

  function 정산시트(overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {}): Promise<Rendered> {
    return 그리기(overrides, 'sol_erda_fragment')
  }

  const 정산기록: IncomeRecord = {
    ...옛사냥행,
    id: 'inc-settle',
    ocid: 'ocid-1',
    category: 'sol_erda_fragment',
    item: null,
    mesoAmount: 400_000_000,
    quantity: 50,
  }

  it('캐릭터 목록에 `선택 안함` 이 없다', async () => {
    const view = await 정산시트()

    await 아이디로누르기(view, 'income-sheet-chain-open')

    expect(view.getByTestId('income-sheet-chain-option-ocid-1')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-chain-option-')).toBeNull()
  })

  it('캐릭터를 고르기 전에는 보관 줄이 비고 저장이 꺼져 있다', async () => {
    const loadFragmentStorage = jest.fn(async () => 120)
    const view = await 정산시트({ loadFragmentStorage })

    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('-')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('캐릭터를 고르면 그 캐릭터의 고른 날까지 보관을 센다', async () => {
    const loadFragmentStorage = jest.fn(async () => 120)
    const view = await 정산시트({ loadFragmentStorage })

    await 사슬고르기(view, 'ocid-1')

    expect(loadFragmentStorage).toHaveBeenCalledWith('ocid-1', '2026-08-23', undefined)
    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('120개')
  })

  it('판 개수 × 개당 가격에서 판매 수수료를 뗀 것이 금액이고 판 날에 적힌다', async () => {
    const onSave = jest.fn()
    const view = await 정산시트({ onSave, loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')

    await 아이디로치기(view, 'income-sheet-settle-count', '50')
    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')

    // 4억에서 다이아 요율 3% 를 뗀다
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('3억 8800만')
    await 이름으로누르기(view, '저장')
    expect(onSave).toHaveBeenCalledWith({
      ocid: 'ocid-1',
      earnedOn: '2026-08-23',
      category: 'sol_erda_fragment',
      item: null,
      itemKey: null,
      mesoAmount: 388_000_000,
      saleFeePercent: 3,
      saleFeeMeso: 12_000_000,
      saleFeeAuto: true,
      itemKind: null,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      quantity: 50,
      hunt: null,
    })
  })

  // `모두` 는 판 개수를 보관 개수로 바꾼다. 친 값에 더하지 않는다.
  it('판 개수 카드의 모두 칩이 보관 개수를 넣는다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-settle-count', '5')

    await 아이디로누르기(view, 'income-sheet-settle-count')
    await act(async () => {
      fireEvent.press(view.getByText('모두'))
    })
    await 아이디로누르기(view, 'input-card-confirm')

    expect(줄글자(view, 'income-sheet-settle-count')).toBe('120')
  })

  // 보관을 모르면 넣을 값이 없다.
  it('캐릭터를 고르기 전에는 모두 칩이 없다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => 120 })

    await 아이디로누르기(view, 'income-sheet-settle-count')

    expect(view.queryByText('모두')).toBeNull()
  })

  it('판 개수가 보관을 넘기면 저장이 꺼진다. 보관만큼은 팔 수 있다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')

    await 아이디로치기(view, 'income-sheet-settle-count', '121')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)

    await 아이디로치기(view, 'income-sheet-settle-count', '120')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).not.toBe(true)
  })

  it('판 개수가 비면 저장이 꺼진다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')

    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // 조각을 직접 쓴 사람이 보관만 줄인다(사용자 지정 2026-11-04).
  it('개당 가격을 비워도 0 메소로 정산해 보관을 줄인다', async () => {
    const onSave = jest.fn()
    const view = await 정산시트({ onSave, loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-settle-count', '50')

    await 이름으로누르기(view, '저장')

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ mesoAmount: 0, saleFeeMeso: 0, quantity: 50 }))
  })

  /**
   * 0 으로 맞추지 않아 오차가 드러난다. 무엇이 막고 있는지는 그 수가 말하므로 없다는 문구를
   * 따로 안 적는다. 바로 위 줄이 같은 말을 한 번 더 하던 자리다.
   */
  it('보관이 0 이하면 저장이 꺼진다. 마이너스도 그대로 보이고 문구는 안 선다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => -5 })
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-settle-count', '1')
    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')

    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('-5개')
    expect(view.queryByText('보관 중인 조각이 없습니다')).toBeNull()
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  /** 못 읽은 것을 0 으로 읽으면 보관이 있는데도 없다는 말이 된다. */
  it('보관을 못 읽으면 개수 자리가 비고 저장이 꺼진다', async () => {
    const view = await 정산시트({ loadFragmentStorage: async () => null })
    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('-')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('날짜를 바꾸면 보관을 다시 센다', async () => {
    const loadFragmentStorage = jest.fn(async (_ocid: string, dateKey: string) =>
      dateKey === '2026-08-22' ? 30 : 120,
    )
    const view = await 정산시트({ loadFragmentStorage })
    await 사슬고르기(view, 'ocid-1')

    await 날짜고르기(view, '2026-08-22')

    expect(loadFragmentStorage).toHaveBeenCalledWith('ocid-1', '2026-08-22', undefined)
    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('30개')
  })

  it('캐릭터를 바꾸면 그 캐릭터의 보관을 센다', async () => {
    const loadFragmentStorage = jest.fn(async (ocid: string) => (ocid === 'ocid-2' ? 40 : 80))
    const view = await 정산시트({ loadFragmentStorage })
    await 사슬고르기(view, 'ocid-1')
    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('80개')

    await 사슬고르기(view, 'ocid-2')

    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('40개')
  })

  it('수수료 줄이 자동으로 선다. 끄면 없음으로 직거래를 적는다', async () => {
    const onSave = jest.fn()
    const view = await 정산시트({ onSave, loadFragmentStorage: async () => 120 })
    await 사슬고르기(view, 'ocid-1')
    await 아이디로치기(view, 'income-sheet-settle-count', '50')
    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')

    expect(within(view.getByTestId('income-sheet-fee')).getByLabelText('MVP 다이아')).toBeTruthy()
    await 자동누르기(view)
    await 누르기(view, '없음')
    await 이름으로누르기(view, '저장')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ mesoAmount: 400_000_000, saleFeePercent: null, saleFeeMeso: null, saleFeeAuto: false }),
    )
  })

  // 받은 돈만으로 나누면 수수료를 뗀 기록의 단가가 낮게 선다.
  it('수정으로 열면 단가를 받은 돈과 뗀 몫을 더해 되짚는다', async () => {
    const view = await 그리기({
      editing: { ...정산기록, mesoAmount: 388_000_000, saleFeePercent: 3, saleFeeMeso: 12_000_000, saleFeeAuto: true },
      onDelete: jest.fn(),
      loadFragmentStorage: async () => 50,
    })

    expect(줄글자(view, 'income-sheet-settle-price')).toBe('8,000,000')
  })

  /** 지금 보관만 보면 보관을 다 판 기록은 열어서 저장만 해도 막힌다. */
  it('수정으로 열면 이 기록을 뺀 보관을 세고 판 개수와 단가를 되짚는다', async () => {
    const onSave = jest.fn()
    const loadFragmentStorage = jest.fn(async () => 50)
    const view = await 그리기({ editing: 정산기록, onDelete: jest.fn(), onSave, loadFragmentStorage })

    expect(view.getByTestId('income-sheet-title')).toHaveTextContent('솔 에르다 조각')
    expect(loadFragmentStorage).toHaveBeenCalledWith('ocid-1', '2026-08-23', 'inc-settle')
    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('50개')
    expect(줄글자(view, 'income-sheet-settle-count')).toBe('50')
    expect(줄글자(view, 'income-sheet-settle-price')).toBe('8,000,000')

    await 이름으로누르기(view, '수정')
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ mesoAmount: 400_000_000, quantity: 50, category: 'sol_erda_fragment' }),
    )
  })

  /** 여러 캐릭터에 나눠 모은 조각을 한 번에 정산한다. 보관이 캐릭터별이라 저장은 캐릭터마다 한 줄이다. */
  describe('모든 캐릭터', () => {
    /** 루디(ocid-1)는 다이아 3%, 아델(ocid-2)은 등급이 없어 일반 5% 다. */
    const 둘다있음 = async (ocid: string): Promise<number> => (ocid === 'ocid-1' ? 120 : 40)

    it('새 정산의 캐릭터 목록 맨 앞에 서고, 수정으로 열면 없다', async () => {
      const view = await 정산시트()
      await 아이디로누르기(view, 'income-sheet-chain-open')
      expect(view.getByTestId('income-sheet-chain-option-all')).toHaveTextContent(/^모든 캐릭터/)

      const editing = await 그리기({ editing: 정산기록, onDelete: jest.fn(), loadFragmentStorage: async () => 50 })
      await 아이디로누르기(editing, 'income-sheet-chain-open')
      expect(editing.queryByTestId('income-sheet-chain-option-all')).toBeNull()
    })

    it('목록 줄 오른쪽에 모든 캐릭터의 보유를 더한 값이 선다', async () => {
      const view = await 정산시트({ loadFragmentStorage: 둘다있음 })

      await 아이디로누르기(view, 'income-sheet-chain-open')

      expect(목록보유(view, 'all')).toEqual(['솔 에르다 조각 160개'])
    })

    it('판 개수는 보관을 더한 값으로 서고 칠 수 없다', async () => {
      const view = await 정산시트({ loadFragmentStorage: 둘다있음 })

      await 사슬고르기(view, 'all')

      expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('160개')
      expect(view.getByTestId('income-sheet-settle-count')).toHaveTextContent('160')
      await 아이디로누르기(view, 'income-sheet-settle-count')
      expect(view.queryByTestId('input-card-confirm')).toBeNull()
    })

    it('보관이 있는 캐릭터마다 그 캐릭터의 등급 요율로 한 줄씩 저장한다', async () => {
      const onSaveMany = jest.fn()
      const view = await 정산시트({ onSaveMany, loadFragmentStorage: 둘다있음 })
      await 사슬고르기(view, 'all')
      await 아이디로치기(view, 'income-sheet-settle-price', '1000000')

      expect(view.getByTestId('income-sheet-fee')).toHaveTextContent(/메이플 ID 별 수수료 적용/)
      // 1억 2천에서 3% · 4천만에서 5% 를 뗀다
      expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('1억 5440만')
      await 이름으로누르기(view, '저장')
      expect(onSaveMany).toHaveBeenCalledWith([
        expect.objectContaining({ ocid: 'ocid-1', category: 'sol_erda_fragment', quantity: 120, mesoAmount: 116_400_000, saleFeePercent: 3, saleFeeMeso: 3_600_000, saleFeeAuto: true }),
        expect.objectContaining({ ocid: 'ocid-2', category: 'sol_erda_fragment', quantity: 40, mesoAmount: 38_000_000, saleFeePercent: 5, saleFeeMeso: 2_000_000, saleFeeAuto: true }),
      ])
    })

    it('수동으로 고른 요율은 모든 캐릭터에 같고, 보관이 0 이하인 캐릭터는 적지 않는다', async () => {
      const onSaveMany = jest.fn()
      const view = await 정산시트({ onSaveMany, loadFragmentStorage: async (ocid) => (ocid === 'ocid-1' ? 120 : -5) })
      await 사슬고르기(view, 'all')
      await 자동누르기(view)
      await 누르기(view, '없음')

      expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('120개')
      await 이름으로누르기(view, '저장')
      expect(onSaveMany).toHaveBeenCalledWith([
        expect.objectContaining({ ocid: 'ocid-1', quantity: 120, mesoAmount: 0, saleFeePercent: null, saleFeeAuto: false }),
      ])
    })

    /** 못 읽은 캐릭터를 빼고 저장하면 그 조각이 남는데도 모두 정산한 것처럼 보인다. */
    it('한 캐릭터라도 보관을 못 읽으면 보유가 비고 저장이 꺼진다', async () => {
      const view = await 정산시트({ loadFragmentStorage: async (ocid) => (ocid === 'ocid-1' ? 120 : null) })

      await 사슬고르기(view, 'all')

      expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('-')
      expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    })

    it('보관이 있는 캐릭터가 없으면 저장이 꺼진다', async () => {
      const view = await 정산시트({ loadFragmentStorage: async () => 0 })

      await 사슬고르기(view, 'all')

      expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    })
  })
})

describe('드롭다운의 아이콘 · 레벨 · 보유', () => {
  전리품판매가없는표로연다()

  it('사냥 캐릭터 목록은 줄마다 레벨이 서고, 닫힌 줄도 같다', async () => {
    const view = await 그리기()
    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-chain-value-level')).toHaveTextContent('Lv.294')
    await 아이디로누르기(view, 'income-sheet-chain-open')
    expect(view.getByTestId('income-sheet-chain-option-ocid-2-level')).toHaveTextContent('Lv.210')
  })

  it('사냥 지역은 지역 아이콘이 닫힌 줄과 목록 줄에 선다', async () => {
    const view = await 그리기()
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'carcion')

    expect(view.getByTestId('income-sheet-region-value-icon')).toBeTruthy()
    await 아이디로누르기(view, 'income-sheet-region-open')
    expect(view.getByTestId('income-sheet-region-option-carcion-icon')).toBeTruthy()
  })

  it('조각 칸 캐릭터 목록은 캐릭터마다 센 보유가 서고, 못 읽은 캐릭터는 없다. 닫힌 줄에는 안 선다', async () => {
    const loadFragmentStorage = jest.fn(async (ocid: string) => (ocid === 'ocid-1' ? 120 : null))
    const view = await 그리기({ loadFragmentStorage }, 'sol_erda_fragment')
    await 사슬고르기(view, 'ocid-1')
    await 아이디로누르기(view, 'income-sheet-chain-open')

    expect(목록보유(view, 'ocid-1')).toEqual(['솔 에르다 조각 120개'])
    expect(view.queryByTestId('income-sheet-chain-option-ocid-2-note')).toBeNull()
    expect(view.queryByTestId('income-sheet-chain-value-note')).toBeNull()
  })

  it('그 밖의 캐릭터 칸은 월드 아이콘만 서고 레벨이 없다', async () => {
    const view = await 그리기({}, 'item_sale')
    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId('income-sheet-chain-value-icon')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-chain-value-level')).toBeNull()
  })
})

/**
 * 사냥 전리품 판매(이슈 #747). 조각 정산을 조각 칸으로 합치고, 소비 · 이벤트 아이템을 한 번에 여럿 적는다.
 */
describe('사냥 전리품 판매', () => {
  /** 이벤트 돋보기 둘은 2026-10-22 부터 11-18 까지다. 그 안의 날로 연다. */
  const 이벤트날 = { dateKey: '2026-10-29', todayDateKey: '2026-10-29' }

  async function 전리품시트(overrides: Partial<React.ComponentProps<typeof IncomeSheet>> = {}): Promise<Rendered> {
    const view = await 그리기(overrides, 'hunt_loot_sale')
    await 사슬고르기(view, 'ocid-1')
    return view
  }

  function 분류들(view: Rendered): string[] {
    return within(view.getByTestId('income-sheet-loot-kind'))
      .getAllByRole('button')
      .map((each) => String(each.props.accessibilityLabel))
  }

  it('고르는 시트에 솔 에르다 조각 카드 대신 사냥 전리품 판매가 선다', async () => {
    const view = await 그리기({}, null)

    expect(view.getByTestId('income-sheet-category-hunt_loot_sale')).toBeTruthy()
    expect(view.queryByTestId('income-sheet-category-sol_erda_fragment')).toBeNull()
  })

  /** 고를 것이 하나뿐인 칸은 쓸모가 없다. 흐리게 막지 않고 뺀다(사용자 지정 2026-10-29). */
  it('열린 이벤트가 없으면 분류가 조각 · 코어 · 소비 셋이고 이벤트 기간에는 넷이다', async () => {
    expect(분류들(await 전리품시트())).toEqual(['조각', '코어', '소비'])
    expect(분류들(await 전리품시트(이벤트날))).toEqual(['조각', '코어', '소비', '이벤트'])
  })

  it('조각 칸에서 고른 모든 캐릭터는 소비 칸에서 캐릭터를 안 고른 것이다', async () => {
    const view = await 그리기({}, 'hunt_loot_sale')
    await 사슬고르기(view, 'all')
    await 누르기(view, '소비')

    await 아이디로치기(view, 'income-sheet-loot-count-reindeer_milk', '300')

    expect(view.getByTestId('income-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('소비는 개수만 치고 NPC 가격으로 금액을 세며, 친 아이템만 수수료 없이 한 줄씩 저장한다', async () => {
    const onSaveMany = jest.fn()
    const view = await 전리품시트({ onSaveMany })
    await 누르기(view, '소비')

    await 아이디로치기(view, 'income-sheet-loot-count-reindeer_milk', '300')
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('82만 5000')
    await 아이디로치기(view, 'income-sheet-loot-count-sunset_dew', '120')
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('143만 7000')
    expect(view.queryByTestId('income-sheet-fee')).toBeNull()

    await 아이디로치기(view, 'income-sheet-loot-count-sunset_dew', '')
    await 이름으로누르기(view, '저장')

    expect(onSaveMany).toHaveBeenCalledWith([
      {
        ocid: 'ocid-1',
        earnedOn: '2026-08-23',
        category: 'hunt_loot_sale',
        item: null,
        itemKey: 'reindeer_milk',
        mesoAmount: 825_000,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        quantity: 300,
        itemKind: null,
        hunt: null,
      },
    ])
  })

  it('아무 아이템도 안 치면 저장이 꺼진다', async () => {
    const view = await 전리품시트()
    await 누르기(view, '소비')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('이벤트는 아이템마다 단가와 개수를 치고, 수수료를 아이템마다 떼어 한 줄씩 저장한다', async () => {
    const onSaveMany = jest.fn()
    const view = await 전리품시트({ ...이벤트날, onSaveMany })
    await 누르기(view, '이벤트')

    await 아이디로치기(view, 'income-sheet-loot-price-suspicious_magnifier', '1000000')
    await 아이디로치기(view, 'income-sheet-loot-count-suspicious_magnifier', '30')
    await 아이디로치기(view, 'income-sheet-loot-price-detective_yeti_suspicious_magnifier', '3000000')
    await 아이디로치기(view, 'income-sheet-loot-count-detective_yeti_suspicious_magnifier', '10')
    // 6000만에서 다이아 요율 3% 를 뗀다
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('5820만')
    await 이름으로누르기(view, '저장')

    expect(onSaveMany.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        itemKey: 'suspicious_magnifier',
        quantity: 30,
        mesoAmount: 29_100_000,
        saleFeePercent: 3,
        saleFeeMeso: 900_000,
        saleFeeAuto: true,
      }),
      expect.objectContaining({
        itemKey: 'detective_yeti_suspicious_magnifier',
        quantity: 10,
        mesoAmount: 29_100_000,
        saleFeeMeso: 900_000,
      }),
    ])
  })

  it('이벤트 아이템은 개수만 치고 단가가 비면 저장이 꺼진다', async () => {
    const view = await 전리품시트(이벤트날)
    await 누르기(view, '이벤트')

    await 아이디로치기(view, 'income-sheet-loot-count-suspicious_magnifier', '30')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  /** 조각 칸은 옛 조각 정산 그대로라 기록도 솔 에르다 조각 분류다. 이미 적힌 정산 기록을 옮길 일이 없다. */
  it('조각 칸은 보유 개수를 보이고 솔 에르다 조각 분류로 한 줄 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 전리품시트({ onSave, loadFragmentStorage: async () => 120 })

    expect(view.getByText('보유')).toBeTruthy()
    expect(view.getByTestId('income-sheet-fragment-storage')).toHaveTextContent('120개')
    await 아이디로치기(view, 'income-sheet-settle-count', '50')
    await 아이디로치기(view, 'income-sheet-settle-price', '8000000')
    await 이름으로누르기(view, '저장')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'sol_erda_fragment', quantity: 50, mesoAmount: 388_000_000 }),
    )
  })

  it('수정으로 열면 그 아이템 하나만 서고 분류 줄이 없으며 한 줄을 고친다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      editing: {
        ...옛사냥행,
        id: 'inc-loot',
        ocid: 'ocid-1',
        category: 'hunt_loot_sale',
        item: null,
        itemKey: 'sunset_dew',
        mesoAmount: 612_000,
        quantity: 120,
      },
      onDelete: jest.fn(),
      onSave,
    })

    expect(view.queryByTestId('income-sheet-loot-kind')).toBeNull()
    expect(view.queryByTestId('income-sheet-loot-count-reindeer_milk')).toBeNull()
    expect(줄글자(view, 'income-sheet-loot-count-sunset_dew')).toBe('120')
    await 아이디로치기(view, 'income-sheet-loot-count-sunset_dew', '100')
    await 이름으로누르기(view, '수정')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'hunt_loot_sale', itemKey: 'sunset_dew', quantity: 100, mesoAmount: 510_000 }),
    )
  })
})

/** 지역마다 떨어지는 어센틱코어. 코어가 나오는 지역은 서버 표가 정하고, 앱은 그 표에 있는 만큼 칸을 세운다. */
describe('어센틱코어', () => {
  let 되돌리기 = () => {}
  beforeEach(() => {
    되돌리기 = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
  })
  afterEach(() => 되돌리기())

  const 고레벨 = [
    { ocid: 'ocid-1', name: '루디', level: 305, worldKey: 'scania' },
    { ocid: 'ocid-2', name: '아델', level: 210, worldKey: null },
  ]
  const 코어개수 = `income-sheet-cores-${ULTIMA_CORE.id}`
  const 코어가격 = `income-sheet-core-price-${ULTIMA_CORE.id}`

  async function 사냥터고르기(view: Rendered, region: string, ground: string): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, region)
    await 사슬고르기(view, ground)
  }

  it('코어가 나오는 지역을 고르면 코어 칸이 서고, 개수 · 가격이 기록에 든다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ characters: 고레벨, onSave })
    expect(view.queryByTestId(코어개수)).toBeNull()

    await 사냥터고르기(view, 'ultima_polis', 'ultima_polis_ground')
    await 칸에치기(view, 코어개수, '12')
    await 칸에치기(view, 코어가격, '5000000')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0].hunt.cores).toEqual([{ itemId: ULTIMA_CORE.id, quantity: 12, price: 5_000_000 }])
  })

  // 지역을 고르지 않는 폼이라, 캐릭터가 들어갈 수 있는 지역의 코어가 모두 선다.
  it('직접 입력은 코어마다 한 줄씩, 낮은 지역부터 조각 아래에 선다', async () => {
    const view = await 그리기({ characters: 고레벨 })
    await 이름으로누르기(view, '직접 입력')
    await 사슬고르기(view, 'ocid-1')

    const tree = JSON.stringify(view.toJSON())
    const 차례 = ['income-sheet-fragments', 코어개수, `income-sheet-cores-${NEXT_CORE.id}`].map((id) => tree.indexOf(`"${id}"`))
    expect(차례.every((at) => at > -1)).toBe(true)
    expect([...차례].sort((a, b) => a - b)).toEqual(차례)
  })

  it('판매의 `코어` 칸은 목록에 코어 그림과 보유를 세우고, 코어만 판다', async () => {
    const onSave = jest.fn()
    const loadHuntCoreStorage = async (ocid: string) => (ocid === 'ocid-1' ? { [ULTIMA_CORE.id]: 42 } : {})
    const view = await 그리기(
      { characters: 고레벨, loadFragmentStorage: async () => 120, loadHuntCoreStorage, onSave },
      'hunt_loot_sale',
    )
    await 누르기(view, '코어')
    await 아이디로누르기(view, 'income-sheet-chain-open')
    expect(목록보유(view, 'ocid-1')).toEqual([`${ULTIMA_CORE.name} 42개`])
    await 아이디로누르기(view, 'income-sheet-chain-option-ocid-1')

    expect(view.queryByTestId('income-sheet-settle-count')).toBeNull()
    expect(view.getByTestId(`income-sheet-core-storage-${ULTIMA_CORE.key}`)).toHaveTextContent('42개')
    await 칸에치기(view, `income-sheet-settle-count-${ULTIMA_CORE.key}`, '40')
    await 칸에치기(view, `income-sheet-settle-price-${ULTIMA_CORE.key}`, '1000000')
    await 이름으로누르기(view, '저장')

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'hunt_loot_sale', itemKey: ULTIMA_CORE.key, quantity: 40, mesoAmount: 38_800_000 }),
    )
  })

  it('보유한 코어가 없어도 `코어` 칸이 서고, 고른 캐릭터의 보유가 0개다', async () => {
    const view = await 그리기({ characters: 고레벨 }, 'hunt_loot_sale')
    await 누르기(view, '코어')
    await 사슬고르기(view, 'ocid-1')

    expect(view.getByTestId(`income-sheet-core-storage-${ULTIMA_CORE.key}`)).toHaveTextContent('0개')
  })
})

/**
 * 메소 획득량.
 *
 * 캐릭터에 박힌 메획(장비 잠재·에디셔널· 어빌리티· 심볼· 유니온 공격대· 유니온 아티팩트)을
 * **최대 세팅**으로 읽어 계산에 넣는다. 캐릭터를 고른 뒤에는 늘 칠 수 있고, 새 기록에서 친 값은 넥슨 값이 넘어설 때까지
 * 캐릭터마다 남는다. 표의 경우마다 고르는 값은 폼 상태 테스트가 보고, 여기서는 칸 · 카드 · 저장으로 넘기는 것을 본다.
 */
describe('메소 획득량', () => {
  /** 캐릭터 → 지역 → 사냥터. 앞을 안 고르면 뒤에 못 간다. 루디는 294 로 밤의 길 3 과 같다. */
  async function 밤의길3(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart')
    await 사슬고르기(view, 'tallahart_road_of_night_3')
  }
  async function 루디고르기(view: Rendered): Promise<void> {
    await 사슬고르기(view, 'ocid-1')
  }

  /**
   * **언제나 선다**. 캐릭터를 안 골랐어도 자리는 있다. 안 세우면 캐릭터를
   * 고르는 순간 줄이 생겨 아래가 밀리고, 메획이 안 든다 는 사실도 화면이 말하지 않는다.
   */
  it('캐릭터를 안 골라도 줄이 서고 **0%** 다', async () => {
    const view = await 그리기({}, 'hunting')

    expect(메획(view)).toBe('0%')
    // 고르지도 않은 캐릭터의 메획을 물을 수는 없다. 치는 칸이 아니다.
    expect(view.queryByTestId('income-sheet-meso-rate-input')).toBeNull()
  })

  it('캐릭터가 없어도 켠 것은 든다. 유니온의 부만 켜면 50%', async () => {
    const view = await 그리기({}, 'hunting')
    await 누르기(view, '유니온의 부')

    expect(메획(view)).toBe('50%')
  })

  it('캐릭터를 고르면 읽어서 세우고, 읽은 값도 치는 칸이다', async () => {
    const loadMesoRate = jest.fn(async () => ({ kind: 'read' as const, percent: 149 }))
    const view = await 그리기({ loadMesoRate }, 'hunting')
    await 루디고르기(view)

    expect(loadMesoRate).toHaveBeenCalledWith('ocid-1')
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('149')
  })

  // 읽는 동안에는 칸에 세울 값이 아직 없다.
  it('읽는 동안에는 `…` 이고 칸을 누를 수 없다', async () => {
    const view = await 그리기({ loadMesoRate: () => new Promise(() => {}) }, 'hunting')
    await 루디고르기(view)

    expect(메획(view)).toBe('…')
    expect(view.queryByTestId('income-sheet-meso-rate-input')).toBeNull()
  })

  it('메획은 아이템 부스트와 **같은 합연산 통**이다', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 루디고르기(view)

    // 294 × 7.5 × (40 × 8) × 30분 = 21,168,000 → × (1 + 149/100) = 52,708,320
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 52,708,320')
  })

  it('메획 0 을 읽은 캐릭터는 곱이 ×1 이다. `못 읽었다`와 달리 카드에 0 이 선다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 0 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 21,168,000')
    await 아이디로누르기(view, 'income-sheet-meso-rate-input')
    expect(view.getByTestId('input-card-value').props.value).toBe('0')
  })

  it('못 읽으면 마지막 성공값이 선다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'fallback' as const, percent: 161 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)

    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('161')
    // 161% 로 센다. 21,168,000 × 2.61 = 55,248,480
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 55,248,480')
  })

  it('마지막 성공값도 없으면 빈 칸이고 0 으로 센다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'fallback' as const, percent: null }),
    })
    await 밤의길3(view)
    await 루디고르기(view)

    // 줄은 언제나 **결과**를 적는다. 마지막 성공값이 없으면 그 결과가 0 이다.
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('0')
    // 치는 값은 캐릭터 메획이고 그쪽이 빈 칸이다.
    await 아이디로누르기(view, 'income-sheet-meso-rate-input')
    expect(view.getByTestId('input-card-value').props.value).toBe('')
    await 아이디로누르기(view, 'input-card-close')

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 21,168,000')
  })

  it('읽은 값을 고쳐 친 값이 계산에 든다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)
    await 칸에치기(view, 'income-sheet-meso-rate-input', '100')

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 42,336,000')
  })

  it('캐릭터를 바꾸면 **다시 읽는다**. 그건 사용자가 한 일이다', async () => {
    const loadMesoRate = jest.fn(async (ocid: string) => ({
      kind: 'read' as const,
      percent: ocid === 'ocid-1' ? 149 : 46,
    }))
    const view = await 그리기({ loadMesoRate }, 'hunting')
    await 루디고르기(view)
    await 사슬고르기(view, 'ocid-2')

    expect(loadMesoRate).toHaveBeenNthCalledWith(2, 'ocid-2')
    expect(메획(view)).toBe('46%')
  })

  it('캐릭터를 `선택 안함` 으로 되돌리면 **0% 로 돌아간다**', async () => {
    const view = await 그리기({}, 'hunting')
    await 루디고르기(view)
    await 사슬고르기(view, '')

    expect(메획(view)).toBe('0%')
  })

  /**
   * **아이템을 켜면 이 줄의 숫자가 오른다**. 게임 스탯창처럼 증가량 이고
   * 소수점은 **버린다**. 곱셈(재획비)은 기본 100% 를 포함해 걸린다.
   */
  it('유니온의 부를 켜면 149% → 199%', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 루디고르기(view)
    expect(메획(view)).toBe('149%')

    await 누르기(view, '유니온의 부')

    expect(메획(view)).toBe('199%')
  })

  it('재획비를 켜면 198% 다. (100+149)×1.2 = 298.8', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 루디고르기(view)

    await 누르기(view, '소형 재물 획득의 비약')

    expect(메획(view)).toBe('198%')
  })

  it('둘 다 켜면 258% 다. 358.8 의 **소수점을 버린다**', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 루디고르기(view)

    await 누르기(view, '유니온의 부')
    await 누르기(view, '소형 재물 획득의 비약')

    expect(메획(view)).toBe('258%')
  })

  /**
   * **자른 숫자가 돈을 세지 않는다**. 줄에는 258% 가 적히지만
   * 곱하는 것은 358.8% 다. 라벨이 계산을 끌고 다니면 왜 저 금액인가 를 되짚을 수 없다.
   */
  it('돈은 **내림 전 값**으로 센다. 줄의 258% 가 아니라 358.8%', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 루디고르기(view)
    await 누르기(view, '유니온의 부')
    await 누르기(view, '소형 재물 획득의 비약')

    // 21,168,000 × 2.99 × 1.2 = 75,950,784 (줄에 적힌 258% 로 세면 75,781,440 이 된다)
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 75,950,784')
  })

  // 결과만 보이면 된다(2026-09-17 사용자 지정). 친 값과 총합을 나란히 두던 `149 % → 199%` 를 걷었다.
  it('칸에는 켠 아이템이 반영된 결과 하나만 보인다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)
    await 누르기(view, '유니온의 부')

    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('199')
    expect(view.queryByTestId('income-sheet-meso-rate-applied')).toBeNull()
  })

  /** 치는 것은 캐릭터 메획이다. 결과를 고치게 두면 친 수에 아이템이 한 번 더 붙는다. */
  it('줄은 결과를 적고 카드는 캐릭터 메획을 받는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      onSave,
      loadMesoRate: async () => ({ kind: 'fallback' as const, percent: 149 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)
    await 누르기(view, '유니온의 부')

    // 149 + 유니온의 부 50 = 199
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('199')

    // 카드를 열면 결과가 아니라 **캐릭터 메획**이 씨앗으로 선다.
    await 아이디로누르기(view, 'income-sheet-meso-rate-input')
    expect(view.getByTestId('input-card-value').props.value).toBe('149')
    await 아이디로누르기(view, 'input-card-close')

    await 칸에치기(view, 'income-sheet-meso-rate-input', '100')
    // (100 + 100 + 50) − 100 = 150
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('150')

    await 이름으로누르기(view, '저장')
    expect(onSave.mock.calls[0][0].hunt).toMatchObject({ boosts: ['union'], mesoRate: 100 })
  })

  it('치는 칸은 칩 줄이 아니라 **자기 줄**에 선다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }),
    })
    await 루디고르기(view)

    const 칩줄 = view.getByTestId('income-sheet-boosts')
    expect(within(칩줄).queryByTestId('income-sheet-meso-rate-input')).toBeNull()
    expect(view.getByTestId('income-sheet-meso-rate-input')).toBeTruthy()
  })

  /**
   * 치는 칸은 폭이 못박혀 있고 늘어나지 않는다(2026-09-17 사용자 보고).
   *
   * 값 자리 내용이 최소 폭 56 을 넘으면 값 자리는 내용만큼 재는데, 칸이 `flex-1` 이면 줄이 내줄 수 있는 폭
   * 전부로 늘어난다. 총합을 옆에 세우던 때 아이템을 켜면 그렇게 줄이 넘쳐 `소비` 와 체크박스가 붙고 값이
   * 화면 밖으로 밀려 안 보였다(시뮬레이터 실측).
   */
  it('치는 칸은 아이템을 켜도 폭이 그대로다', async () => {
    const view = await 그리기({
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }),
    })
    await 루디고르기(view)
    await 누르기(view, '유니온의 부')

    // 값 자리의 폭을 못박은 것은 줄이 아니라 그 자리다. 자릿수가 늘어도 왼쪽 덩어리가 안 밀린다.
    const 자리 = flattenStyle(view.getByTestId('income-sheet-meso-rate-slot').props.style)
    expect(자리.minWidth).toBe(56)
  })

  it('저장하면 **그때의 메획**이 실린다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      onSave,
      loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }),
    })
    await 밤의길3(view)
    await 루디고르기(view)
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0].hunt).toMatchObject({ mesoRate: 149 })
  })

  it('수정으로 열면 저장해 둔 메획이 서고 **다시 읽지 않는다**', async () => {
    const loadMesoRate = jest.fn(async () => ({ kind: 'read' as const, percent: 149 }))
    const view = await 그리기({
      loadMesoRate,
      editing: {
        id: 'inc-h',
        ocid: 'ocid-1',
        earnedOn: '2026-08-23',
        category: 'hunting' as const,
        item: '밤의 길 3',
        itemKey: 'tallahart_road_of_night_3',
        mesoAmount: 50_000_000,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        itemKind: null,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        quantity: null,
        hunt: {
          mode: 'calculator' as const,
          characterLevel: 294,
          missedMobs: 0,
          boosts: [],
          sojae: 1,
          fragments: 0,
          fragmentPrice: 0,
          mesoRate: 161,
          unionTier: 3,
        },
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    // **그때의 값**이다. 지금 읽으면 149 지만 이 기록은 161 로 적혔다.
    expect(메획(view)).toBe('161%')
    expect(loadMesoRate).not.toHaveBeenCalled()
  })

  // 늘 칠 수 있으므로 못 읽었다는 설명이 맞지 않는다.
  it('입력 카드에는 설명 줄이 없고, 머리에 `인게임 데이터와 동기화` 가 선다', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 루디고르기(view)
    await 아이디로누르기(view, 'income-sheet-meso-rate-input')

    expect(view.queryByTestId('input-card-context')).toBeNull()
    expect(view.getByTestId('input-card-head-action')).toHaveTextContent('인게임 데이터와 동기화')
  })

  // 카드를 연 채로 수만 바꾸면 그다음 `입력` 이 그 수를 친 값으로 남긴다.
  it('동기화를 누르면 카드가 닫히고 넥슨 값을 다시 읽어 세운다', async () => {
    const loadMesoRate = jest.fn().mockResolvedValueOnce({ kind: 'read', percent: 149 }).mockResolvedValueOnce({ kind: 'read', percent: 180 })
    const view = await 그리기({ loadMesoRate, typedMesoRates: { 'ocid-1': 200 } })
    await 루디고르기(view)
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('200')

    await 아이디로누르기(view, 'income-sheet-meso-rate-input')
    await 아이디로누르기(view, 'input-card-head-action')

    expect(useInputCardStore.getState().request).toBeNull()
    expect(loadMesoRate).toHaveBeenCalledTimes(2)
    expect(줄글자(view, 'income-sheet-meso-rate-input')).toBe('180')
  })

  it('새 기록에서 친 값은 저장할 때 그 캐릭터의 친 값으로 넘긴다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })
    await 밤의길3(view)
    await 칸에치기(view, 'income-sheet-meso-rate-input', '120')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0].hunt).toMatchObject({ mesoRate: 120 })
    expect(onSave.mock.calls[0][1]).toEqual({ typedMesoRate: { kind: 'set', percent: 120 } })
  })
})

/**
 * 수정으로 열면 그 기록의 값이 곧바로 선다.
 *
 * 값이 이전 기록의 금액에서 굴러오면 안 된다. 지금은 굴리는 장치가 없지만 회귀를 막으려고
 * 결과를 그대로 붙든다.
 */
describe('수정으로 열 때의 큰 숫자', () => {
  function 판매기록(mesoAmount: number) {
    return {
      id: `inc-${mesoAmount}`,
      ocid: null,
      earnedOn: '2026-08-23',
      category: 'item_sale' as const,
      item: '앱솔랩스 케이프',
      itemKey: null,
      mesoAmount,
      saleFeePercent: null,
      saleFeeMeso: null,
      saleFeeAuto: false,
      itemKind: null,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      hunt: null,
      quantity: null,
      recordedAt: '2026-08-23T01:00:00.000Z',
    }
  }

  it('다른 기록을 열면 그 기록의 금액이 곧바로 선다', async () => {
    const 먼저 = await 그리기({ editing: 판매기록(5_600_000_000), onDelete: jest.fn() })
    expect(먼저.getByTestId('income-sheet-amount')).toHaveTextContent('56억')
    await act(async () => 먼저.unmount())

    const 나중 = await 그리기({ editing: 판매기록(12_100_000_000), onDelete: jest.fn() })

    // 열자마자 그 기록의 값이다. 5,600,000,000 에서 올라오면 **내가 뭘 바꿨나** 로 읽힌다.
    expect(나중.getByTestId('income-sheet-amount')).toHaveTextContent('121억')
  })

  it('기타도 같다. 분류마다 자기 이름표를 갖는다', async () => {
    const 먼저 = await 그리기({
      editing: { ...판매기록(5_600_000_000), category: 'etc' as const },
      onDelete: jest.fn(),
    })
    await act(async () => 먼저.unmount())

    const 나중 = await 그리기({
      editing: { ...판매기록(12_100_000_000), category: 'etc' as const },
      onDelete: jest.fn(),
    })

    // `기타`의 큰 숫자도 이제 글자다. 분류가 달라도 보는 법이 같다.
    expect(나중.getByTestId('income-sheet-amount')).toHaveTextContent('121억')
  })
})

/**
 * 사냥 폼의 줄 배치.
 *
 * 지역과 사냥터는 **각각 자기 줄**이다. 나란히 세우면 둘 다 이름이 잘렸다. 그 대신 소비 아이템과
 * 메소 획득량이 **한 줄**로 합쳐져 높이를 되찾는다. 켜고 끄는 것은 알약 테두리가 아니라
 * **체크박스**가 상태를 말한다.
 */
describe('사냥 폼의 줄 배치 (사용자 지정 2026-09-01)', () => {
  it('켜고 끄는 것은 **체크박스**다. 눌리면 상태가 뒤집힌다', async () => {
    const view = await 그리기()

    const 유니온 = view.getByLabelText('유니온의 부')
    // RN 은 `role` 을 그대로 실어 보낸다(`accessibilityRole` 로 안 옮긴다).
    expect(유니온.props.role).toBe('checkbox')
    expect(유니온.props.accessibilityState?.checked).toBe(false)

    await 누르기(view, '유니온의 부')

    expect(view.getByLabelText('유니온의 부').props.accessibilityState?.checked).toBe(true)
  })

})

/**
 * 머리에서 날짜를 바꾼다.
 *
 * 날을 잘못 골랐다는 것을 아는 자리가 여기다. 그때 닫고 다시 여는 것은 친 것을 버리는 일이다.
 */
describe('날짜 바꾸기', () => {
  it('달력에서 고른 날로 옮긴다. 달력은 닫힌다', async () => {
    const view = await 그리기()
    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 23일 (일)')

    await 날짜고르기(view, '2026-08-20')

    expect(view.getByTestId('income-sheet-date')).toHaveTextContent('8월 20일 (목)')
    expect(view.queryByTestId('calendar-popover')).toBeNull()
  })

  /** 내일 번 메소는 없다. 가계부 화면이 못 가는 날도 못 고른다. */
  it('오늘 뒤와 가계부의 첫날 앞은 못 누른다', async () => {
    const view = await 그리기({ earliestDateKey: '2026-08-20' })
    await 이름으로누르기(view, '적는 날 고르기')

    expect(view.getByLabelText('2026-08-26').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('2026-08-19').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('2026-08-25').props.accessibilityState?.disabled).toBe(false)
  })

  it('바꾼 날짜로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 고른판매시트({ onSave })
    await 대금치기(view, '1200000000')
    await 날짜고르기(view, '2026-08-22')
    await 이름으로누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ earnedOn: '2026-08-22' })
  })

  // 분류별 폼은 `key={category}` 로만 다시 심긴다. 날짜는 그 열쇠가 아니다.
  it('날짜를 바꿔도 **친 것이 안 사라진다**', async () => {
    const view = await 판매시트()
    await 대금치기(view, '1200000000')

    await 날짜고르기(view, '2026-08-22')

    expect(줄글자(view, 'income-sheet-gross')).toBe('1,200,000,000')
  })

  it('수정으로 열어도 바꿀 수 있다. 그 기록이 다른 날로 옮겨 간다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({
      onSave,
      onDelete: jest.fn(),
      editing: {
        id: 'inc-1',
        ocid: 'ocid-1',
        earnedOn: '2026-08-23',
        category: 'item_sale' as const,
        item: '앱솔랩스 케이프',
        itemKey: null,
        mesoAmount: 1_200_000_000,
        saleFeePercent: null,
        saleFeeMeso: null,
        saleFeeAuto: false,
        pointAmount: null,
        pointPer100mMeso: null,
        cashAmount: null,
        hunt: null,
        quantity: null,
        itemKind: null,
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
    })

    await 날짜고르기(view, '2026-08-24')
    await 이름으로누르기(view, '수정')

    expect(onSave.mock.calls[0][0]).toMatchObject({ earnedOn: '2026-08-24' })
  })
})

/**
 * 사냥 메소는 **어림값**이다.
 *
 * 젠 주기·마릿수·레벨로 미리 세어 둔 값이지 실제로 받은 액수가 아니다.
 * 획득 메소 줄과 합계 둘 다 `약` 을 든다.
 */
describe('어림값 표식', () => {
  it('획득 메소와 합계 둘 다 `약` 을 든다', async () => {
    const view = await 그리기({}, 'hunting')
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'tallahart')
    await 사슬고르기(view, 'tallahart_road_of_night_3')

    // `획득 메소` 줄은 앱이 센 값을 그리는 자리라 콤마 표기 그대로다.
    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('약 21,168,000')
    // 큰 숫자는 한국어 단위로 접혀 선다.
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('약 2116만 8000')
  })

  it('아직 아무것도 안 골랐으면 표식이 없다', async () => {
    const view = await 그리기({}, 'hunting')

    expect(view.getByTestId('income-sheet-hunt-meso')).toHaveTextContent('0')
    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('0')
  })

  // 아이템 판매는 실제로 오간 값이다. 어림이 아니다.
  it('다른 분류에는 안 붙는다', async () => {
    const view = await 판매시트()
    await 대금치기(view, '1200000000')

    expect(view.getByTestId('income-sheet-amount')).toHaveTextContent('12억')
  })
})

// 블록 머리는 30 이고 값 줄은 28 인데, 값 글자만 눌리면 이름이나 여백을 눌렀을 때 아무 일도 없다.
describe('전리품 블록의 줄 전체가 누르는 자리다', () => {
  let 되돌리기 = () => {}
  beforeEach(() => {
    되돌리기 = seedCoreRegions([ULTIMA_POLIS, NEXT_REGION])
  })
  afterEach(() => 되돌리기())

  const 고레벨 = [{ ocid: 'ocid-1', name: '루디', level: 305, worldKey: 'scania' }]

  function 열린카드(): string | undefined {
    return useInputCardStore.getState().request?.label
  }

  async function 글자누르기(view: Rendered, 글자: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByText(글자))
    })
  }

  it('사냥 폼의 조각 블록 머리에서 이름을 누르면 조각 개수 카드가 열린다', async () => {
    const view = await 그리기({}, 'hunting')
    await 사슬고르기(view, 'ocid-1')

    await 글자누르기(view, '솔 에르다 조각')

    expect(열린카드()).toBe('조각 개수')
  })

  it('사냥 폼의 `개당 가격` 이름을 누르면 조각 가격 카드가 열린다', async () => {
    const view = await 그리기({}, 'hunting')
    await 사슬고르기(view, 'ocid-1')

    await 글자누르기(view, '개당 가격')

    expect(열린카드()).toBe('조각 가격')
  })

  it('반 폭 칸은 위 줄이 개수 카드를, 아래 줄이 가격 카드를 연다', async () => {
    const view = await 그리기({ characters: 고레벨 }, 'hunting')
    await 사슬고르기(view, 'ocid-1')
    await 사슬고르기(view, 'ultima_polis')
    await 사슬고르기(view, 'ultima_polis_ground')

    await 아이디로누르기(view, `income-sheet-cores-${ULTIMA_CORE.id}-row`)
    expect(열린카드()).toBe('코어 개수')
    await 아이디로누르기(view, 'input-card-close')

    await 아이디로누르기(view, `income-sheet-core-price-${ULTIMA_CORE.id}-row`)
    expect(열린카드()).toBe('코어 가격')
  })

  it('소비 아이템 줄의 이름을 누르면 그 아이템의 개수 카드가 열린다', async () => {
    const view = await 그리기({}, 'hunt_loot_sale')
    await 사슬고르기(view, 'ocid-1')
    await 누르기(view, '소비')

    await 글자누르기(view, '순록의 우유')

    expect(useInputCardStore.getState().request).toMatchObject({ label: '개수', context: '순록의 우유' })
  })

  // 머리에 선 것은 보유 개수다. 칠 값이 없는 줄이다.
  it('조각 판매 블록의 `보유` 머리 줄은 눌러도 카드가 열리지 않는다', async () => {
    const view = await 그리기({ loadFragmentStorage: async () => 120 }, 'hunt_loot_sale')
    await 사슬고르기(view, 'ocid-1')

    await 아이디로누르기(view, 'income-sheet-fragment-storage')

    expect(열린카드()).toBeUndefined()
  })

  it('메소 획득량은 줄 이름을 눌러도 메획 카드가 열린다', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 161 }) })
    await 사슬고르기(view, 'ocid-1')

    await act(async () => {
      fireEvent.press(within(view.getByTestId('income-sheet-meso-line')).getByText('메소 획득량'))
    })

    expect(열린카드()).toBe('메소 획득량')
  })

  // 고르기 전에는 누구의 메소 획득량인지 모른다.
  it('캐릭터를 고르기 전에는 메소 획득량 줄 이름을 눌러도 카드가 열리지 않는다', async () => {
    const view = await 그리기({ loadMesoRate: async () => ({ kind: 'read' as const, percent: 149 }) })

    await act(async () => {
      fireEvent.press(within(view.getByTestId('income-sheet-meso-line')).getByText('메소 획득량'))
    })

    expect(열린카드()).toBeUndefined()
  })
})
