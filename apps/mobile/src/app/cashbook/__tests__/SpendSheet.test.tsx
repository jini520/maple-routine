// 지출 기록 시트.
//
// **수입과 지출은 시트 밖에서 갈렸다**. 펼침판이 `지출`을 골라 이 시트를 연다. 그래서 이 시트에는
// 수입/지출 세그먼트가 없고, 자기가 지출이라는 것을 **모른 채** 받은 것을 그린다.
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'

// 시트 껍데기는 `BossDropSheet.test.tsx` 와 같은 방식으로 세운다. 라이브러리를 목으로 갈아
// 끼우고 내용만 본다(껍데기의 동작은 그쪽 컴포넌트의 테스트가 붙든다).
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

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { cashbookCategoriesTable, type SpendCategoryKey, type SpendFormKey } from '@maple-routine/core/lib/cashbook/categories'
import { spendCatalogTable } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { SpendSheet } from '../SpendSheet'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'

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
  { ocid: 'ocid-1', name: '루디', level: 225, worldKey: 'scania' },
  { ocid: 'ocid-2', name: '아델', level: 290, worldKey: null },
]

/**
 * 시트를 열고 분류까지 고른다. 시트는 1차에서 분류를 먼저 묻는다.
 *
 * `null` 을 주면 1차에 선 채로 둔다. 카드와 닫기를 재는 케이스가 쓴다. 수정으로 열면 기록이
 * 분류를 정했으므로 1차가 아예 안 선다. 그때도 안 고른다.
 */
async function 그리기(
  overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {},
  분류: 분류이름 | null = '컨텐츠',
) {
  const view = await renderOverlay(
    <SpendSheet
      dateKey="2026-08-23"
      // 오늘. 이 날 뒤로는 못 옮긴다. 앞뒤 이동을 재는 케이스가 있으므로 이틀 뒤로 둔다.
      todayDateKey="2026-08-25"
      // 가계부 화면이 갈 수 있는 가장 이른 날. 화면이 오늘에서 읽어 넘긴다.
      earliestDateKey="2025-02-27"
      characters={캐릭터둘}
      // 메이플 ID 보기는 그것을 보는 케이스만 준다.
      accounts={[]}
      loadRememberedLevels={async () => ({})}
      loadHexaStorages={async () => ({ other: null, hunts: [] })}
      hexaStorageChecks={{ useStorage: false, storageAsSpend: false }}
      lastBossIncomeTransfers={{}}
      lastEpicDungeonRewards={{}}
      lastPointRate={null}
      onSave={jest.fn()}
      onClose={jest.fn()}
      {...overrides}
    />,
  )
  if (overrides.editing === undefined && 분류 !== null) await 분류고르기(view, 분류)
  return view
}

async function 누르기(view: Rendered, label: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(label))
  })
}

/** 캐릭터 칸에서 고른다. 캐릭터 없이 저장되던 분류도 이제 골라야 저장된다. */
async function 캐릭터고르기(view: Rendered, ocid = 'ocid-1'): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByTestId('spend-sheet-chain-open'))
  })
  await act(async () => {
    fireEvent.press(view.getByTestId(`spend-sheet-chain-option-${ocid}`))
  })
}

type 분류이름 = '컨텐츠' | '이벤트·BM' | '버프' | '주문서' | '심볼 강화' | '헥사 매트릭스' | '아이템 구매' | '기타'

/** 카드의 `testID` 는 분류 key 로 선다. 케이스는 읽히게 이름으로 적고 여기서 key 로 옮긴다. */
const 분류key: Record<분류이름, SpendCategoryKey> = {
  컨텐츠: 'content',
  '이벤트·BM': 'event_bm',
  버프: 'buff',
  주문서: 'scroll',
  '심볼 강화': 'symbol',
  '헥사 매트릭스': 'hexa_matrix',
  '아이템 구매': 'item_purchase',
  기타: 'etc',
}

/**
 * 1차의 카드를 누른다. **이름이 아니라 `testID` 로 집는다**. 기타가 분류 이름이자
 * 아이템 구매의 종류 이름이라 라벨만으로는 둘이 안 갈린다.
 */
async function 분류고르기(view: Rendered, label: 분류이름): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByTestId(`spend-sheet-category-${분류key[label]}`))
  })
}

/**
 * 분류를 바꾼다. 1차로 되돌아가 다른 카드를 고른다.
 *
 * 되돌아가는 누르개가 겹칠 수 있다. 목록 분류의 폼에서는 항목 격자를 한 번 거쳐 1차에 닿는다.
 */
async function 분류바꾸기(view: Rendered, label: 분류이름): Promise<void> {
  while (view.queryByLabelText('다시 고르기') !== null) {
    await 누르기(view, '다시 고르기')
  }
  await 분류고르기(view, label)
}

/**
 * 에픽던전 리워드는 **두 단계**다. 대표를 고르고, 그 안에서 형태마다 단계를 고른다.
 * 형태도 단계도 없는 항목(몬스터 파크·영약)은 `누르기` 한 번으로 끝난다.
 */
async function 에픽던전(view: Rendered, 대표: string, 형태: 형태이름, 단계: string): Promise<void> {
  await 누르기(view, 대표)
  await 형태단계(view, 형태, 단계)
}

type 형태이름 = '경험치' | '솔 에르다'

/** 형태 줄의 `testID` 는 형태 key 로 선다. */
const 형태key: Record<형태이름, SpendFormKey> = { 경험치: 'exp', '솔 에르다': 'sol_erda' }

/** 형태 한 줄. 두 줄의 조각 이름이 `0단계|1단계|2단계` 로 똑같아 라벨만으로는 어느 형태인지 안 갈린다. */
function 형태줄(view: Rendered, 형태: 형태이름) {
  return within(view.getByTestId(`spend-sheet-form-${형태key[형태]}`))
}

/** 형태 한 줄에서 단계를 고른다. **줄을 지목해서** 누른다. */
async function 형태단계(view: Rendered, 형태: 형태이름, 단계: string): Promise<void> {
  await act(async () => {
    fireEvent.press(형태줄(view, 형태).getByLabelText(단계))
  })
}

describe('분류', () => {
  /**
   * 그림은 파일명으로 찾는다. 목록(`assets/generated/items`)은 커밋 시점에 생성되므로, 파일을
   * 더하고 `npm run assets:gen` 을 안 돌리면 하나가 조용히 빈 자리가 된다.
   */
  it('카드 여덟이 저마다 게임 그림을 든다. 빈 자리가 없다', async () => {
    const view = await 그리기({}, null)

    // 그림은 `aria-hidden` 이라 기본 조회에서 빠진다. 낭독기는 카드 이름만 읽으면 된다.
    const 숨은것 = { includeHiddenElements: true }
    for (const key of Object.values(분류key)) {
      expect(view.getByTestId(`spend-sheet-category-icon-${key}`, 숨은것)).toBeTruthy()
    }
  })

  // 분류는 서버 표가 들고 관리 화면에서 더한다. 앱에 폼이 없는 분류를 누를 수 있으면 빈 시트가 서므로 못 누르게 둔다.
  it('서버가 더한 분류는 이름만 서고 눌러도 1차에 남는다', async () => {
    const original = cashbookCategoriesTable.get()
    const 지출 = original.cashbookCategories.find((each) => each.entryType === 'spend')!
    cashbookCategoriesTable.set({
      ...original,
      cashbookCategories: [...original.cashbookCategories, { ...지출, id: 'c-hexa-skill', key: 'hexa_skill', name: '헥사 스킬 강화' }],
    })
    try {
      const view = await 그리기({}, null)
      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-category-hexa_skill'))
      })

      expect(view.getByText('헥사 스킬 강화')).toBeTruthy()
      expect(view.getByTestId('spend-sheet-category-hexa_skill')).toBeDisabled()
      expect(view.getByTestId('spend-sheet-category-content')).toBeTruthy()
    } finally {
      cashbookCategoriesTable.set(original)
    }
  })

  it('고르면 그 분류의 목록이 서고 제목이 분류 이름을 든다', async () => {
    const view = await 그리기({}, '버프')

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('버프')
    expect(view.getByText('보스 버프')).toBeTruthy()
    expect(view.queryByText('에픽던전 추가 리워드')).toBeNull()
  })

  /**
   * **칩이 없다.** 분류를 바꾸는 방법은 머리의 `‹` 로 1차에 돌아가는 것 하나다. 목록 분류에서도
   * 직접 입력에서도 같다.
   */
  it('2차에는 다른 분류로 옮기는 자리가 없다', async () => {
    const 목록 = await 그리기()
    expect(목록.queryByTestId('spend-sheet-category-buff')).toBeNull()
    expect(목록.queryByTestId('spend-sheet-categories')).toBeNull()

    const 직접입력 = await 그리기({}, '기타')
    expect(직접입력.queryByTestId('spend-sheet-category-content')).toBeNull()
  })

  it('항목 격자에서 되돌아가면 1차다', async () => {
    const view = await 그리기()

    await 누르기(view, '다시 고르기')

    expect(view.getByTestId('spend-sheet-category-buff')).toBeTruthy()
  })

  // 직접 입력에는 항목 격자가 없다. 되돌아가는 한 걸음이 곧 1차다.
  it('직접 입력에서도 되돌아가면 1차다', async () => {
    const view = await 그리기({}, '기타')

    await 누르기(view, '다시 고르기')

    expect(view.getByTestId('spend-sheet-category-content')).toBeTruthy()
  })

  // 고르던 항목이 남아 있으면 **컨텐츠를 골랐는데 버프 항목이 저장되는** 일이 생긴다.
  it('되돌아가 분류를 바꾸면 고르던 항목이 풀린다', async () => {
    const view = await 그리기()
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 분류바꾸기(view, '버프')

    // 고를 것을 고르는 화면에는 **저장이 아예 없다**. 셀 것이 없다.
    expect(view.queryByLabelText('저장')).toBeNull()
    // `버프` 의 묶음이 섰다. 고르던 컨텐츠 항목은 풀렸다.
    expect(view.getAllByText('보스 버프').length).toBeGreaterThan(0)
  })
})

describe('항목. 고르면 채워진다', () => {
  // 단계가 여럿이면 **나란히** 적는다. 한 대표 안의 단계는 통화가 같으므로
  // 단위는 한 번만. 두 번 적으면 좁은 칸에서 숫자가 밀린다.
  it('단계가 여럿인 대표는 가격을 나란히 적는다', async () => {
    const view = await 그리기()

    expect(view.getByText('7,500 | 30,000 메포')).toBeTruthy()
    expect(view.getByText('10,000 | 40,000 메포')).toBeTruthy()
    expect(view.getByText('12,500 | 50,000 메포')).toBeTruthy()
  })

  it('메소 항목은 단위가 `메소`이고 줄여 적는다. 좁은 칸이다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '버프')

    // 세이람·알레리아가 둘 다 200만이라 같은 글자가 두 번 선다. 그것 자체가 맞는 표기다.
    expect(view.getAllByText('200만 메소')).toHaveLength(2)
    expect(view.getByText('2,000만 메소')).toBeTruthy()
  })

  /**
   * 타일이 **자기 통화를 적는다**. 값이 어디서 오는지는 항목이 안다.
   *
   * 보약 버프 둘이 이벤트·BM 으로 옮겨가면서 버프 는 메소뿐이 됐다.
   * 두 분류를 나란히 본다.
   */
  it('타일이 자기 통화를 적는다', async () => {
    const 버프 = await 그리기({}, '버프')
    expect(버프.getByText('500만 메소')).toBeTruthy()

    const 이벤트 = await 그리기({}, '이벤트·BM')
    expect(이벤트.getByText('9,900 메포')).toBeTruthy()
  })

  // 고를 것을 고르는 화면에는 큰 숫자도 저장도 없다.
  it('고르기 전에는 저장도 큰 숫자도 없다', async () => {
    const view = await 그리기()

    expect(view.queryByLabelText('저장')).toBeNull()
    expect(view.queryByTestId('spend-sheet-amount')).toBeNull()
  })

  /**
   * **시세는 형태·단계를 고르기 전에도 선다**.
   *
   * 무엇을 골랐나 와 무관한 칸이라서다. 통화는 **대표가 이미 안다**(한 대표 안의 단계들은
   * 통화가 같다). 고른 뒤에야 뜨면 시세를 미리 채워 둘 수 없고, 줄이 나중에 나타나 화면이 밀린다.
   *
   * 수량도 같은 자리에 섰었는데 **에픽던전에는 그 줄이 없어졌다**.
   */
  it('형태·단계를 고르기 전에도 시세가 선다', async () => {
    const view = await 그리기({ lastPointRate: null })

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-rate')).toBeTruthy()
    // 합계도 **0 으로 선다**. 단가를 아직 모를 뿐 셀 자리는 이미 있다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
    // 저장은 서 있되 **안 눌린다**. 무엇을 살지 아직 안 골랐다.
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // `−0` 은 **0 원짜리 지출** 로 읽히는데 사실은 **아직 안 골랐다** 다.
  // 힌트 줄이 사라져 그 자리는 아예 안 그린다.
  it('고르기 전에는 큰 숫자가 0 이고 힌트 줄이 없다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
    expect(view.queryByTestId('spend-sheet-amount-hint')).toBeNull()
  })

  /**
   * **합계는 언제나 메소다**. 가계부의 축이 메소라
   * 이 지출이 메소로 얼마인가 가 곧 합계다. 실제로 내는 메포를 적던 힌트 줄은 걷었다.
   */
  it('고르면 합계가 메소로 선다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    // 30,000 메포는 26억을 팔아 받은 30,374 메포에서 쓰고 남은 374 메포를 되돌린 2,568,305,085 메소다. 메소마켓 수수료 1% 를 받는 메포에서 뗀다.
    // 여기서 주화 8개(3억 2천만)가 빠진다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('22억 4830만 5085')
    // 주화 줄도 메소를 적으므로 큰 숫자의 통화는 그 줄의 이름으로 짚는다.
    expect(view.getByTestId('spend-sheet-amount-unit')).toHaveTextContent(/메소/)
    expect(view.queryByTestId('spend-sheet-amount-hint')).toBeNull()
  })
})

/**
 * 세라자르 주화(사용자 제공 2026-09-16). 추가 리워드를 사면 받고 상점에 팔면 메소가 되므로 그
 * 판매가가 합계에서 빠진다. 줄은 **개수와 판매가**를 적는다(사용자 지정).
 */
describe('세라자르 주화', () => {
  const 주화줄 = (view: Rendered) => view.getByTestId('spend-sheet-coins')

  // 형태마다 각각 주므로 1단계 4개 + 2단계 8개다. 개수만 적으면 합계가 왜 줄었는지를 사람이
  // 곱셈으로 이어야 한다.
  it('개수와 그 개수를 판 메소를 적는다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')
    await 형태단계(view, '솔 에르다', '2단계')

    expect(주화줄(view)).toHaveTextContent(/^12개주화 판매4억 8천만메소$/)
  })

  // 단계를 고를 때 줄이 새로 끼어들면 그 아래가 통째로 밀린다.
  it('0단계뿐이어도 0개로 서 있다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 누르기(view, '하이마운틴')

    expect(주화줄(view)).toHaveTextContent(/^0개주화 판매0메소$/)
  })

  it('주화를 안 주는 대표에는 줄이 없다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 누르기(view, '몬스터 파크')

    expect(view.queryByTestId('spend-sheet-coins')).toBeNull()
  })

  it('합계에서 주화 판매가가 빠진다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')
    await 형태단계(view, '솔 에르다', '2단계')

    // 37,500 메포는 33억을 팔아 받은 38,551 메포에서 1,051 메포를 되돌린 3,210,932,204 메소다. 주화 12개는 4억 8천만이다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('27억 3093만 2204')
  })

  // 메포를 메소로 환산하지 않는 상태라 뺄 값을 얹을 축이 없다. 여기서 주화만 빼면 아직 아무것도
  // 안 센 줄이 음수로 선다.
  it('시세를 안 쳤으면 합계가 0 이다. 주화만큼 음수로 안 내려간다', async () => {
    const view = await 그리기({ lastPointRate: null })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    // 주화 판매가는 시세와 무관한 값이라 그대로 선다. 안 빠지는 것은 합계뿐이다.
    expect(주화줄(view)).toHaveTextContent(/^8개주화 판매3억 2천만메소$/)
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
  })

  // 0 에서 멈추면 그 줄과 하루 합계가 조용히 달라진다(사용자 결정).
  it('뺀 값이 음수면 음수 그대로 선다', async () => {
    const view = await 그리기({ lastPointRate: 10_000 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')

    // 7,500 메포는 1억을 팔아 받은 9,900 메포에서 2,400 메포를 되돌린 76,000,000 메소다. 주화 4개는 1억 6천만이다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('-8400만')
  })
})

describe('수량. 곱셈은 앱이 한다', () => {
  /**
   * 기본값 1 은 앱이 넣은 값이라 카드에 안 싣는다. 고치려고 누른 사람이 매번 그 1 을 지우고
   * 다시 쳐야 했다(사용자 지적 2026-10-05).
   */
  it('안 건드린 수량은 카드가 빈 칸으로 열린다. 줄에는 1 이 서 있다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '이벤트·BM')
    await 누르기(view, '보약 버프 추가 구매')

    expect(줄글자(view, 'spend-sheet-quantity')).toBe('1')
    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('')
  })

  it('빈 채로 확인하면 수량이 1 그대로다. 안 친 것이라 바꿀 것이 없다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '이벤트·BM')
    await 누르기(view, '보약 버프 추가 구매')

    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-confirm'))
    })

    expect(줄글자(view, 'spend-sheet-quantity')).toBe('1')
  })

  it('한 번 친 뒤에는 그 값을 들고 연다. 사용자가 적은 값이다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '이벤트·BM')
    await 누르기(view, '보약 버프 추가 구매')

    await 카드칸에치기(view, 'spend-sheet-quantity', '3')
    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })

    expect(view.getByTestId('input-card-value').props.value).toBe('3')
  })

  // 버프 · 주문서는 세는 것이 개수로 정해져 있고 자릿수가 크다(주문서 수십~수백 장).
  it('버프의 수량 카드에는 +10 · +1 칩이 선다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '버프')
    await 누르기(view, '세이람의 영약')

    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })

    for (const chip of COUNT_QUICK_ADDS) {
      expect(view.getByText(chip.label)).toBeTruthy()
    }
  })

  // 같은 칸을 쓰지만 분류로 가른다(사용자 지정). 컨텐츠 · 이벤트·BM 은 그대로 없다.
  it('이벤트·BM 의 수량 카드에는 칩이 없다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '이벤트·BM')
    await 누르기(view, '보약 버프 추가 구매')

    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })

    for (const chip of [...MESO_QUICK_ADDS, ...COUNT_QUICK_ADDS]) {
      expect(view.queryByText(chip.label)).toBeNull()
    }
  })

  /**
   * 상한이 없는 항목의 수량은 **치는 칸**이다. 수량이 클 수 있어 스테퍼가 안 맞는다.
   * 단위를 안 적고 처음 값은 1 이다.
   */
  it('상한이 없으면 수량은 치는 칸이다. 스테퍼 · 단위가 없고 처음은 1 이다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '이벤트·BM')

    await 누르기(view, '보약 버프 추가 구매')

    expect(view.queryByLabelText('수량 증가')).toBeNull()
    expect(view.queryByTestId('spend-sheet-quantity-unit')).toBeNull()
    expect(줄글자(view, 'spend-sheet-quantity')).toBe('1')
  })

  // 에픽던전은 **수량이 없다**. 곱셈을 보는 자리는 상한이 여럿인 항목이다.
  it('수량을 치면 금액이 그만큼 는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })
    await 누르기(view, '몬스터 파크')

    await 카드칸에치기(view, 'spend-sheet-quantity', '2')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ quantity: 2, pointAmount: 1_200 })
  })

  // 지운 값을 앱이 1 로 채우면 화면과 저장값이 갈린다. 0 · 빈 칸은 막는다.
  it('친 수량을 비우면 저장이 꺼진다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 누르기(view, '몬스터 파크')

    // 안 건드린 기본값은 카드가 빈 칸으로 열려 `비울` 것이 없다. 한 번 친 뒤부터 비울 수 있다.
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')
    await 카드칸에치기(view, 'spend-sheet-quantity', '')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  /**
   * 단계를 바꾸면 수량이 1 로 돌아가던 자리는 **더 볼 수 없다**. 단계가
   * 있는 항목은 에픽던전뿐이고 거기엔 수량 줄이 없다. 되돌리기(`selectItem` 의 `setQuantity(1)`)는
   * 코드에 남아 있고, 단계가 있는 수량 항목이 생기면 그때 이 자리에 케이스가 돌아온다.
   *
   * 그래도 **단계를 바꾸면 그 단계로 저장된다**는 것은 여전히 사실이라 그것만 본다.
   */
  it('단계를 바꾸면 그 단계로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 형태단계(view, '경험치', '1단계')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ item: '하이마운틴 경험치 1단계', quantity: 1 })
  })

  // 목록으로 돌아가면 고르던 것이 통째로 풀린다. 남으면 **대표는 몬스터 파크인데 저장되는 것은
  // 하이마운틴** 이 된다.
  it('다시 고르기를 누르면 목록으로 돌아가고 고르던 것이 풀린다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 누르기(view, '다시 고르기')

    expect(view.getByLabelText('하이마운틴')).toBeTruthy()
    expect(view.queryByLabelText('저장')).toBeNull()
  })

  // 머리줄이 지금 어디인지를 말한다. ②로 들어가면 제목이 고른 것의 이름이 되고 그 왼쪽이
  // 돌아가는 자리다. 목록에서는 돌아갈 데가 없으니 서 있으면 안 된다.
  // 머리는 **한 걸음씩** 되돌아간다. 격자에서는 분류 이름이고 항목을 고르면 그 이름이다.
  it('②에서는 머리줄이 고른 것의 이름이 된다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('컨텐츠')

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-back')).toBeTruthy()
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('하이마운틴')
  })

  // 한도를 적어만 두면 **넘겨서 적을 수 있다**. 칸이 막아야 한다(사용자 지적).
  // 몬스터 파크는 상한이 14 다.
  it('한도가 있으면 넘겨 친 수량이 그 수로 줄어든다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 누르기(view, '몬스터 파크')

    await 카드칸에치기(view, 'spend-sheet-quantity', '20')

    expect(줄글자(view, 'spend-sheet-quantity')).toBe('14')
  })

  // 상한이 1 이면 늘리는 자리가 처음부터 막혀 있어야 한다. 눌리는데 안 늘면 고장으로 읽힌다.
  // 상한이 1이면 **줄 자체가 없다**. 오르내릴 자리가 없는 스테퍼는
  // **조절할 수 있다** 는 거짓말이다. 막힌 채로 세워 두던 것을 걷었다.
  it('상한이 1이면 수량 줄이 아예 없다', async () => {
    const 되돌리기 = 묶음열기('maple_point_shop')
    try {
      const view = await 그리기({ lastPointRate: 1_180 })
      await 분류바꾸기(view, '이벤트·BM')
      await 누르기(view, '미호로이드')

      expect(view.getByTestId('spend-sheet-title')).toHaveTextContent(/^미호로이드$/)
      expect(view.queryByTestId('spend-sheet-quantity')).toBeNull()
    } finally {
      되돌리기()
    }
  })

  // 상한이 있는 항목은 스테퍼다. 가운데 숫자를 누르면 친다(위 케이스들). `+` 는 상한에서, `−` 는 1 에서 멈춘다.
  it('상한이 있으면 수량은 스테퍼이고 상한과 1 에서 멈춘다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 누르기(view, '몬스터 파크')

    expect(view.getByLabelText('수량 감소').props.accessibilityState?.disabled).toBe(true)
    await act(async () => {
      fireEvent.press(view.getByLabelText('수량 증가'))
    })
    expect(줄글자(view, 'spend-sheet-quantity')).toBe('2')

    await 카드칸에치기(view, 'spend-sheet-quantity', '14')

    expect(view.getByLabelText('수량 증가').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('수량 감소').props.accessibilityState?.disabled).toBe(false)
  })

  // 상한이 없는 항목은 친 그대로다. 없는 한도를 앱이 지어내면 그것이 추정이다.
  it('한도가 없으면 친 수량 그대로다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 누르기(view, '에픽던전')

    await 카드칸에치기(view, 'spend-sheet-quantity', '20')

    expect(줄글자(view, 'spend-sheet-quantity')).toBe('20')
  })

  // 0단계는 **사는 것이 아니라 기본 보상**이다. 둘 다 0단계면 적을 지출이 없다.
  it('둘 다 0단계면 저장이 막힌다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 누르기(view, '하이마운틴')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('한 형태만 골라도 저장된다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 누르기(view, '하이마운틴')

    await 형태단계(view, '솔 에르다', '1단계')

    await 캐릭터고르기(view)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
  })

  // 0단계로 되돌리면 그 형태는 안 산 것이 된다. 되돌릴 방법이 없으면 잘못 누른 것이 저장된다.
  it('0단계로 되돌리면 다시 막힌다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 형태단계(view, '경험치', '0단계')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })
})

// 시세 없이 저장하면 그 행은 **영영 메소로 표시할 수 없는 행**이 된다.
describe('메소마켓 시세', () => {
  it('메포 항목을 고르면 시세 칸이 선다', async () => {
    const view = await 그리기()

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    expect(view.getByTestId('spend-sheet-rate')).toBeTruthy()
  })

  it('메소 항목에는 안 선다. 물어볼 이유가 없다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '버프')

    await 누르기(view, '세이람의 영약')

    expect(view.queryByTestId('spend-sheet-rate')).toBeNull()
  })

  it('시세가 없으면 저장이 막힌다', async () => {
    const view = await 그리기({ lastPointRate: null })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // 금액은 매번 다르지만 시세는 좀처럼 안 바뀐다. 필수 칸이 매번 비어 있으면
  // 입력이 막히므로 **기억한다** 가 여기서 결정적이다.
  it('마지막으로 쓴 시세가 채워져 있다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    expect(줄글자(view, 'spend-sheet-rate')).toBe('1,180')
    await 캐릭터고르기(view)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
  })

  // 시세는 네 자리라 OS 숫자 키패드로 충분하다. 자체 패드로 막은 것은 큰 메소 쪽이다.
  it('시세를 고치면 환산이 따라온다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 카드칸에치기(view, 'spend-sheet-rate', '2360')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ pointPer100mMeso: 2_360 })
  })

  it('시세를 비우면 저장이 막힌다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 카드칸에치기(view, 'spend-sheet-rate', '')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('메소 항목은 시세가 없어도 저장된다', async () => {
    const view = await 그리기({ lastPointRate: null })
    await 분류바꾸기(view, '버프')

    await 누르기(view, '세이람의 영약')

    await 캐릭터고르기(view)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
  })
})

describe('저장 줄은 시트 바닥이다', () => {
  /**
   * 격자에는 셀 자리가 없어 **바닥 줄 자체가 없다**(사용자 지정 2026-09-25). 전에는 같은
   * 높이의 빈 상자를 세워 바닥의 기하를 붙들어 뒀는데, 버튼이 없는데 87 이 비어 있는 것이 더
   * 크게 읽혔다.
   */
  it('항목 격자에는 바닥 줄이 없다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('bottom-sheet-footer')).toBeNull()
  })

  it('수정 모드는 삭제까지 바닥에 든다', async () => {
    const view = await 그리기({ editing: 악몽선경2, onDelete: jest.fn() })

    const 바닥 = view.getByTestId('bottom-sheet-footer')
    expect(within(바닥).getByLabelText('수정')).toBeTruthy()
    expect(within(바닥).getByTestId('spend-sheet-delete')).toBeTruthy()
  })

  describe('서버 답을 기다리는 동안', () => {
    const 끝나지않는 = () => new Promise<void>(() => undefined)

    it('수정을 누르면 주 버튼이 스피너를 그리고, 삭제는 눌리지 않는다', async () => {
      // 주인이 빈 기록은 `수정` 이 잠겨 있어 누를 수 없다.
      const view = await 그리기({ editing: { ...악몽선경2, ocid: 'ocid-1' }, onDelete: jest.fn(), onSave: 끝나지않는 })

      await act(async () => {
        fireEvent.press(view.getByLabelText('수정'))
      })

      expect(view.getByLabelText('수정').props.accessibilityState).toMatchObject({ busy: true, disabled: true })
      expect(view.getByTestId('spend-sheet-delete').props.accessibilityState).toMatchObject({ disabled: true, busy: false })
    })

    // 스피너는 누른 것에 선다. 주 버튼에 서면 고친 값이 저장되는 것으로 읽힌다.
    it('삭제를 누르면 스피너가 `삭제` 글자 자리에 서고, 주 버튼은 스피너 없이 잠긴다', async () => {
      const view = await 그리기({ editing: 악몽선경2, onDelete: 끝나지않는 })

      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-delete'))
      })

      expect(view.getByTestId('spend-sheet-delete').props.accessibilityState).toMatchObject({ busy: true, disabled: true })
      expect(view.getByTestId('spend-sheet-delete-busy')).toBeTruthy()
      expect(view.getByLabelText('수정').props.accessibilityState).toMatchObject({ busy: false, disabled: true })
    })
  })
})

/** 위 케이스가 쓰는 수정 기록. 같은 값이 아래 describe 안에도 있어 이름만 갈라 둔다. */
const 악몽선경2 = {
  id: 'spd-9',
  ocid: null,
  spentOn: '2026-08-23',
  category: 'content' as const,
  item: '악몽선경 EXP 2단계',
  itemKey: null,
  formItemKeys: { exp: 'nightmare_paradise_2' },
  itemKind: null,
  levelFrom: null,
  levelTo: null,
  quantity: 1,
  mesoAmount: null,
  tariffMeso: null,
  pointAmount: 50_000,
  pointPer100mMeso: 1_180,
  mesoMarketFeePercent: null,
  cashAmount: null,
  hexa: null,
  recordedAt: '2026-08-23T01:00:00.000Z',
}

describe('저장', () => {
  it('메포 항목은 원금과 시세를 함께 박는다. 메소 칸은 비운다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).toEqual({
      ocid: 'ocid-1',
      spentOn: '2026-08-23',
      category: 'content',
      // 고른 단계가 이름에 든다. 0단계인 솔 에르다는 안 적힌다.
      item: '하이마운틴 경험치 2단계',
      // 한 기록이 형태 둘을 함께 지므로 항목 key 하나가 아니라 형태별 항목 key 를 든다.
      itemKey: null,
      formItemKeys: { exp: 'high_mountain_2' },
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 1,
      mesoAmount: null,
      tariffMeso: null,
      pointAmount: 30_000,
      pointPer100mMeso: 1_180,
      cashAmount: null,
      hexa: null,
    })
  })

  it('메소 항목은 메소 칸만 채운다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '버프')

    await 누르기(view, '콜렉터의 영약')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'buff',
      item: '콜렉터의 영약',
      itemKey: 'collector_elixir',
      formItemKeys: null,
      mesoAmount: 20_000_000,
      pointAmount: null,
      pointPer100mMeso: null,
    })
  })

  it('저장하면 닫는다', async () => {
    const onClose = jest.fn()
    const view = await 그리기({ onClose, lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '2단계')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

/**
 * **에픽던전은 형태마다 단계를 고른다**(사용자 지정). 경험치와 솔 에르다가 각각 0·1·2단계이고
 * 기본은 둘 다 0단계다. 0단계는 클리어하면 그냥 받는 기본 보상이라 살 것이 아니다.
 */
describe('형태별 단계', () => {
  it('형태마다 줄이 서고 0단계에서 시작한다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 누르기(view, '하이마운틴')

    for (const 형태 of ['경험치', '솔 에르다'] as const) {
      const 줄 = 형태줄(view, 형태)
      expect(줄.getByLabelText('0단계').props.accessibilityState?.selected).toBe(true)
      expect(줄.getByLabelText('2단계')).toBeTruthy()
    }
    // 형태를 하나 고르던 줄은 사라졌다. 이제 그 자리가 형태 줄 둘이다.
    expect(view.queryByText('형태')).toBeNull()
    expect(view.queryByText('단계')).toBeNull()
  })

  // 형태마다 따로 사므로 **합**이다(사용자 확인). 7,500 + 30,000 = 37,500 메포.
  it('둘 다 고르면 두 값을 더해 적는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')
    await 형태단계(view, '솔 에르다', '2단계')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      item: '하이마운틴 경험치 1단계, 솔 에르다 2단계',
      formItemKeys: { exp: 'high_mountain_1', sol_erda: 'high_mountain_2' },
      pointAmount: 37_500,
    })
  })

  // 큰 숫자는 그 합을 메소로 옮긴 값이다. 37,500 메포는 33억을 팔아 1,051 메포를 되돌린 3,210,932,204 메소다.
  // 거기서 주화 12개(4억 8천만)가 빠진다.
  it('큰 숫자가 그 합을 메소로 든다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')
    await 형태단계(view, '솔 에르다', '2단계')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('27억 3093만 2204')
  })

  // 0단계인 형태를 이름이나 key 에 적으면 **안 산 것이 산 것처럼** 읽힌다.
  it('0단계인 형태는 이름에도 key 에도 안 적힌다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })

    await 에픽던전(view, '악몽선경', '솔 에르다', '2단계')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      item: '악몽선경 솔 에르다 2단계',
      formItemKeys: { sol_erda: 'nightmare_paradise_2' },
    })
  })
})

/**
 * 새 에픽던전 리워드는 던전 타일을 누르면 그 던전을 마지막에 적은 캐릭터와 그 캐릭터의 단계로 채운다. 같은 캐릭터가 매주 같은
 * 던전에서 같은 단계를 사기 때문이다. 캐릭터를 바꾸면 그 캐릭터의 단계로 바뀐다.
 */
describe('에픽던전 마지막 입력', () => {
  const 기억 = {
    high_mountain: {
      last: { ocid: 'ocid-2' },
      characters: {
        'ocid-1': { exp: 'high_mountain_1' },
        'ocid-2': { exp: 'high_mountain_2', sol_erda: 'high_mountain_1' },
      },
      accounts: {},
    },
  }

  function 고른단계(view: Rendered, 형태: 형태이름): string | undefined {
    return ['0단계', '1단계', '2단계'].find(
      (단계) => 형태줄(view, 형태).getByLabelText(단계).props.accessibilityState?.selected === true,
    )
  }

  it('던전 타일을 누르면 그 던전을 마지막에 적은 캐릭터와 그 캐릭터의 단계가 선다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180, lastEpicDungeonRewards: 기억 })

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('아델')
    expect(고른단계(view, '경험치')).toBe('2단계')
    expect(고른단계(view, '솔 에르다')).toBe('1단계')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      ocid: 'ocid-2',
      formItemKeys: { exp: 'high_mountain_2', sol_erda: 'high_mountain_1' },
    })
  })

  it('캐릭터를 바꾸면 그 캐릭터가 그 던전에서 고른 단계로 바뀌고, 그 캐릭터의 기억이 없으면 0단계다', async () => {
    const view = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 기억 })
    await 누르기(view, '하이마운틴')

    await 캐릭터고르기(view, 'ocid-1')

    expect(고른단계(view, '경험치')).toBe('1단계')
    expect(고른단계(view, '솔 에르다')).toBe('0단계')

    const 한캐릭터만 = { high_mountain: { ...기억.high_mountain, characters: { 'ocid-2': 기억.high_mountain.characters['ocid-2'] } } }
    const other = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 한캐릭터만 })
    await 누르기(other, '하이마운틴')

    await 캐릭터고르기(other, 'ocid-1')

    expect(고른단계(other, '경험치')).toBe('0단계')
    expect(고른단계(other, '솔 에르다')).toBe('0단계')
  })

  // 단계를 먼저 고르고 캐릭터를 나중에 고르는 사람이 고른 단계를 잃지 않는다. 기억이 있으면 그 기억이 선다.
  it('빈 캐릭터 칸에서 처음 고른 캐릭터의 기억이 없으면 먼저 고른 단계가 남고, 기억이 있으면 기억으로 바뀐다', async () => {
    const view = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 기억 })
    await 누르기(view, '앵글러 컴퍼니')
    await 형태단계(view, '경험치', '2단계')

    await 캐릭터고르기(view, 'ocid-1')

    expect(고른단계(view, '경험치')).toBe('2단계')

    const 주인없음 = { high_mountain: { ...기억.high_mountain, last: { ocid: 'ocid-gone' } } }
    const other = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 주인없음 })
    await 누르기(other, '하이마운틴')
    await 형태단계(other, '솔 에르다', '2단계')

    await 캐릭터고르기(other, 'ocid-1')

    expect(고른단계(other, '경험치')).toBe('1단계')
    expect(고른단계(other, '솔 에르다')).toBe('0단계')
  })

  // 다른 타일에서 고른 캐릭터를 남기면 이 던전을 가지 않는 캐릭터로 저장되기 쉽다.
  it('그 던전의 기억이 없으면 앞에서 고른 캐릭터가 남지 않고 빈 칸 · 0단계로 연다', async () => {
    const view = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 기억 })
    await 누르기(view, '하이마운틴')
    await 누르기(view, '다시 고르기')

    await 누르기(view, '앵글러 컴퍼니')

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(고른단계(view, '경험치')).toBe('0단계')
    expect(고른단계(view, '솔 에르다')).toBe('0단계')
  })

  // 목록에 없는 값이 줄에 남으면 안 된다.
  it('목록에 없는 캐릭터는 빈 칸이고, 참조표에서 이 던전의 단계가 아닌 key 는 0단계다', async () => {
    const 없는캐릭터 = {
      high_mountain: { last: { ocid: 'ocid-gone' }, characters: { 'ocid-gone': { exp: 'high_mountain_2' } }, accounts: {} },
    }
    const view = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 없는캐릭터 })

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(고른단계(view, '경험치')).toBe('0단계')

    const 다른던전key = {
      high_mountain: {
        last: { ocid: 'ocid-1' },
        characters: { 'ocid-1': { exp: 'angler_company_1', sol_erda: 'high_mountain_2' } },
        accounts: {},
      },
    }
    const other = await 그리기({ lastPointRate: 1_180, lastEpicDungeonRewards: 다른던전key })

    await 누르기(other, '하이마운틴')

    expect(고른단계(other, '경험치')).toBe('0단계')
    expect(고른단계(other, '솔 에르다')).toBe('2단계')
  })

  it('메이플 ID 로 적은 던전은 그 메이플 ID 와 그 단계가 선다', async () => {
    const 메이플ID = {
      high_mountain: { last: { accountId: 'maple-a' }, characters: {}, accounts: { 'maple-a': { exp: 'high_mountain_1' } } },
    }
    const view = await 그리기({
      lastPointRate: 1_180,
      lastEpicDungeonRewards: 메이플ID,
      accounts: [{ accountId: 'maple-a', label: '메이플ID-maple-a' }],
    })

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('메이플ID-maple-a')
    expect(고른단계(view, '경험치')).toBe('1단계')
  })

  // 수정은 그 기록을 고치는 일이다. 다른 기록의 단계로 덮으면 고치지 않은 칸이 바뀐다.
  it('수정 시트는 캐릭터를 바꿔도 기억으로 채우지 않는다', async () => {
    const editing: SpendRecord = {
      id: 'x',
      ocid: 'ocid-1',
      spentOn: '2026-08-23',
      category: 'content',
      item: '하이마운틴 경험치 1단계',
      itemKey: null,
      formItemKeys: { exp: 'high_mountain_1' },
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 1,
      mesoAmount: null,
      tariffMeso: null,
      pointAmount: 7_500,
      pointPer100mMeso: 1_180,
      mesoMarketFeePercent: 1,
      cashAmount: null,
      hexa: null,
      recordedAt: '2026-08-23T00:00:00.000Z',
    }
    const view = await 그리기({ editing, onDelete: jest.fn(), lastEpicDungeonRewards: 기억 })

    await 캐릭터고르기(view, 'ocid-2')

    expect(고른단계(view, '경험치')).toBe('1단계')
    expect(고른단계(view, '솔 에르다')).toBe('0단계')
  })
})

/**
 * **주문서는 줄 둘로 항목 하나를 고른다**(사용자 지정). 가격이 같고 이름이 비슷한 주문서가 타일
 * 하나로 묶였고, 매지컬과 귀 장식은 고를 줄이 둘이다.
 */
describe('주문서', () => {
  async function 줄에서(view: Rendered, 줄: string, 값: string): Promise<void> {
    await act(async () => {
      fireEvent.press(within(view.getByTestId(`spend-sheet-option-${줄}`)).getByLabelText(값))
    })
  }
  const 조각 = (view: Rendered, 줄: string, 값: string) =>
    within(view.getByTestId(`spend-sheet-option-${줄}`)).getByLabelText(값).props.accessibilityState

  // 표의 파일 이름이 틀리면 그림이 **조용히** 빠진다. 타일 셋에 그림이 서는지로 그것을 잡는다.
  it('타일이 저마다 그림을 든다', async () => {
    const view = await 그리기({}, '주문서')

    for (const 타일 of ['magical_scroll', 'premium_accessory_scroll', 'pet_equipment_innocent_scroll']) {
      expect(view.getByTestId(`spend-tile-icon-${타일}`)).toBeTruthy()
    }
  })

  // 같은 값을 셋 적으면 좁은 타일에서 잘리고 항목마다 값이 다르다고 읽힌다.
  it('값이 모두 같은 타일은 가격을 하나만 적는다', async () => {
    const view = await 그리기({}, '주문서')

    expect(view.queryByText(/6,000만 \| 6,000만/)).toBeNull()
    expect(view.getAllByText('6,000만 메소').length).toBeGreaterThan(0)
    expect(view.getByText('50만 | 3억 메소')).toBeTruthy()
  })

  it('매지컬은 처음에 아무것도 안 골랐고 저장이 꺼져 있다', async () => {
    const view = await 그리기({}, '주문서')
    await 누르기(view, '매지컬 주문서')

    for (const [줄, 값] of [['무기', '한손무기'], ['무기', '두손무기'], ['능력치', '공격력'], ['능력치', '마력']]) {
      expect(조각(view, 줄, 값)?.selected).toBe(false)
      expect(조각(view, 줄, 값)?.disabled).toBeFalsy()
    }
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('매지컬에서 마력을 누르면 한손무기가 골라지고 저장이 켜진다', async () => {
    const view = await 그리기({}, '주문서')
    await 누르기(view, '매지컬 주문서')

    await 줄에서(view, '능력치', '마력')

    expect(조각(view, '무기', '한손무기')?.selected).toBe(true)
    await 캐릭터고르기(view)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
  })

  it('두손무기를 누르면 능력치가 공격력으로 바뀐다', async () => {
    const view = await 그리기({}, '주문서')
    await 누르기(view, '매지컬 주문서')
    await 줄에서(view, '능력치', '마력')

    await 줄에서(view, '무기', '두손무기')

    expect(조각(view, '능력치', '공격력')?.selected).toBe(true)
  })

  it('귀 장식에서 마력을 누르면 스탯 줄이 잠긴다. 공격력으로 돌아오면 스탯은 비어 있다', async () => {
    const view = await 그리기({}, '주문서')
    await 누르기(view, '귀 장식 주문서')
    await 줄에서(view, '스탯', '운')
    // 능력치를 안 골랐어도 공격력이 골라졌다. 운은 공격력 주문서에만 있다.
    expect(조각(view, '능력치', '공격력')?.selected).toBe(true)

    await 줄에서(view, '능력치', '마력')

    expect(조각(view, '스탯', '운')?.disabled).toBe(true)
    expect(조각(view, '스탯', '운')?.selected).toBe(false)
    // 마력 주문서는 스탯이 안 갈려 항목이 하나로 정해졌다.
    await 캐릭터고르기(view)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)

    await 줄에서(view, '능력치', '공격력')

    for (const 값 of ['힘', '민첩', '운']) {
      expect(조각(view, '스탯', 값)?.disabled).toBeFalsy()
      expect(조각(view, '스탯', 값)?.selected).toBe(false)
    }
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('저장하면 그 항목의 이름과 메소 금액이 적힌다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, '주문서')
    await 누르기(view, '귀 장식 주문서')
    await 줄에서(view, '스탯', '민첩')

    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'scroll',
      item: '귀 장식 공격력(민첩) 주문서 10%',
      itemKey: 'earring_attack_dex_scroll_10',
      quantity: 1,
      mesoAmount: 100_000_000,
      pointAmount: null,
      tariffMeso: null,
    })
  })

  it('줄이 하나인 타일은 단계 줄로 고른다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, '주문서')
    await 누르기(view, '놀라운 긍정의 혼돈 주문서')

    await 누르기(view, '100%')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      item: '놀라운 긍정의 혼돈 주문서 100%',
      mesoAmount: 300_000_000,
    })
  })

  // 펫장비 공격력·마력도 타일 하나로 묶였다(사용자 지정). 기록에 남는 이름은 그 항목 이름 그대로다.
  it('펫장비 주문서도 단계 줄로 고른다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, '주문서')
    await 누르기(view, '펫장비 주문서')

    await 누르기(view, '마력')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      item: '펫장비 마력 주문서 100%',
      mesoAmount: 30_000_000,
    })
  })

  // 축 값은 기록에 안 적는다. 항목 key 로 항목을 찾고 그 항목이 든 축 값으로 되살린다.
  it('수정으로 열면 항목 key 로 두 줄의 값이 되살아난다', async () => {
    const view = await 그리기({
      editing: {
        id: 'spd-scroll',
        ocid: null,
        spentOn: '2026-08-23',
        category: 'scroll',
        item: '매지컬 두손무기 공격력 주문서 100%',
        itemKey: 'magical_two_handed_weapon_attack_scroll_100',
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: 2,
        mesoAmount: 120_000_000,
        tariffMeso: null,
        pointAmount: null,
        pointPer100mMeso: null,
        mesoMarketFeePercent: null,
        cashAmount: null,
        hexa: null,
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('매지컬 주문서')
    expect(조각(view, '무기', '두손무기')?.selected).toBe(true)
    expect(조각(view, '능력치', '공격력')?.selected).toBe(true)
  })
})

// ══ 직접 입력 분류 둘 ═══════════════
//
// 목록 분류와 폼이 통째로 다르다. 고를 것이 없고 **금액을 친다.**

/**
 * 칸에 값을 넣는다. **치는 칸이 전부 입력 카드로 옮겨갔다.** 줄을 눌러 카드를 열고 쳐서 확인한다.
 *
 * 아직 안 옮긴 칸이 남아 있으면 그 줄이 곧 입력이라 바로 친다. 폼을 하나씩 옮기는 동안 이 도우미는
 * 안 고쳐도 된다.
 */
async function 카드칸에치기(view: Rendered, testID: string, text: string): Promise<void> {
  if (typeof view.getByTestId(testID).props.onChangeText === 'function') {
    await act(async () => {
      fireEvent.changeText(view.getByTestId(testID), text)
    })
    return
  }
  await act(async () => {
    fireEvent.press(view.getByTestId(testID))
  })
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), text)
  })
  await act(async () => {
    fireEvent.press(view.getByTestId('input-card-confirm'))
  })
}

/** 카드로 옮겨간 칸이 줄에 적고 있는 글자. 그 줄은 누르개라 `props.value` 가 없다. */
function 줄글자(view: Rendered, testID: string): string {
  const 줄 = view.getByTestId(testID)
  if (typeof 줄.props.onChangeText === 'function') return String(줄.props.value ?? '')
  const 값 = within(줄).getAllByText(/.*/)[0]?.props.children
  if (typeof 값 === 'string') return 값
  return typeof 값 === 'number' ? String(값) : ''
}

/** 기타는 큰 숫자가 합계라 **금액 칸**에 친다. */
async function 금액치기(view: Rendered, text: string): Promise<void> {
  await 카드칸에치기(view, 'spend-sheet-unit-price', text)
}

/**
 * 관세를 켠다. **라벨–값 줄의 세그먼트**다. 없음 은 수입 시트의
 * 수수료 조각과 이름이 같으므로 줄을 지목한다.
 */
async function 관세고르기(view: Rendered, 조각: '없음' | '10%'): Promise<void> {
  await act(async () => {
    fireEvent.press(within(view.getByTestId('spend-sheet-tariff')).getByLabelText(조각))
  })
}

/**
 * 금액을 치는 자리는 **라벨–값 줄**이다. 큰 숫자는 어디서도 못 친다.
 *
 * 아이템 구매에서 그 줄은 늘 서고 라벨만 갈린다(장비면 `구매 비용`, 나머지는 `단가`).
 * 장비는 곱할 수량이 없어 친 값이 곧 합계다.
 */
async function 치기(view: Rendered, text: string): Promise<void> {
  await 카드칸에치기(view, 'spend-sheet-unit-price', text)
}

/** 이름 칸의 입력 카드에서 치고, 목록의 한 줄을 누른다. */
async function 목록에서고르기(view: Rendered, testID: string, 친글자: string, 줄: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByTestId(testID))
  })
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), 친글자)
  })
  await act(async () => {
    fireEvent.press(view.getByTestId(`input-card-suggestion-${줄}`))
  })
}

/** 구매를 보관할 주인. 루디만 메이플 ID 를 안다. */
const 주인찾기 = async () => (ocid: string) => (ocid === 'ocid-1' ? { accountId: 'maple-a', worldKey: 'scania' } : null)

describe('아이템 구매 · 목록에서 고르기', () => {
  it('처음에는 종류 칸이 없고, 목록에 없는 이름을 치면 장비로 선다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    expect(view.queryByTestId('spend-sheet-item-kind')).toBeNull()

    await 카드칸에치기(view, 'spend-sheet-name', '소울 에테르 꾸러미')

    expect(within(view.getByTestId('spend-sheet-item-kind')).getByRole('button', { name: '장비', selected: true })).toBeTruthy()
  })

  it('목록에서 고르면 key 로 저장하고 종류 칸이 숨는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 목록에서고르기(view, 'spend-sheet-name', '1에르', 'soul_ether_1')

    expect(view.queryByTestId('spend-sheet-item-kind')).toBeNull()
    await 치기(view, '1000')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ category: 'item_purchase', itemKey: 'soul_ether_1', item: null, itemKind: 'consumable' })
  })

  it('고른 뒤 이름 글자를 고치면 직접 친 이름이 되고, 종류 칸이 고르던 아이템의 종류로 다시 선다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 목록에서고르기(view, 'spend-sheet-name', '1에르', 'soul_ether_1')

    await 카드칸에치기(view, 'spend-sheet-name', '소울 에테르 꾸러미')

    expect(within(view.getByTestId('spend-sheet-item-kind')).getByRole('button', { name: '소비', selected: true })).toBeTruthy()
    await 치기(view, '1000')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: null, item: '소울 에테르 꾸러미', itemKind: 'consumable' })
  })

  it('특수스킬 반지는 목록에서 레벨째 골라 그 레벨로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 목록에서고르기(view, 'spend-sheet-name', '리스크테이커', 'risk_taker_ring@3')

    expect(view.getByTestId('spend-sheet-name')).toHaveTextContent('리스크테이커 링 Lv.3')
    await 치기(view, '500000000')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: 'risk_taker_ring', ringLevel: 3, itemKind: 'equipment', quantity: null })
  })

  // 인벤토리는 목록에 있는 아이템만 받고, 주인은 구매 캐릭터의 메이플 ID · 월드다. 체크가 나타났다 사라지면 찾게 되어 늘 둔다.
  it('보관 체크는 늘 서되 목록에서 고른 아이템과 캐릭터를 갖춰야 눌리고, 켜면 구매 캐릭터의 메이플 ID · 월드로 보관한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, loadStoreOwnerOf: 주인찾기 })
    await 분류바꾸기(view, '아이템 구매')
    expect(view.getByTestId('spend-sheet-store')).toBeDisabled()

    await 캐릭터고르기(view)
    await 카드칸에치기(view, 'spend-sheet-name', '소울 에테르 꾸러미')
    expect(view.getByTestId('spend-sheet-store')).toBeDisabled()

    await 목록에서고르기(view, 'spend-sheet-name', '1에르', 'soul_ether_1')
    expect(view.getByTestId('spend-sheet-store')).toBeEnabled()
    expect(view.getByTestId('spend-sheet-store')).not.toBeChecked()

    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-store'))
    })
    await 치기(view, '1000')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: 'soul_ether_1', inventoryStore: { accountId: 'maple-a', worldKey: 'scania' } })
  })

  it('메이플 ID 를 모르는 캐릭터의 구매에서는 보관 체크가 눌리지 않는다', async () => {
    const view = await 그리기({ loadStoreOwnerOf: 주인찾기 })
    await 분류바꾸기(view, '아이템 구매')
    await 캐릭터고르기(view, 'ocid-2')
    await 목록에서고르기(view, 'spend-sheet-name', '1에르', 'soul_ether_1')

    expect(view.getByTestId('spend-sheet-store')).toBeDisabled()
  })

  it('보관한 구매를 고치면 고른 아이템이 서고 보관 체크가 켜진 채 열린다', async () => {
    const view = await 그리기(
      {
        loadStoreOwnerOf: 주인찾기,
        editing: {
          id: 'p1',
          ocid: 'ocid-1',
          spentOn: '2026-08-23',
          category: 'item_purchase',
          item: null,
          itemKey: 'soul_ether_1',
          formItemKeys: null,
          itemKind: 'consumable',
          levelFrom: null,
          levelTo: null,
          quantity: 2,
          mesoAmount: 2000,
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          mesoMarketFeePercent: null,
          cashAmount: null,
          hexa: null,
          recordedAt: '2026-08-23T01:00:00.000Z',
          inventoryItemId: 'inv-1',
        },
        onDelete: jest.fn(),
      },
      null,
    )

    expect(view.getByTestId('spend-sheet-name')).toHaveTextContent('1단계 소울 에테르')
    expect(view.queryByTestId('spend-sheet-item-kind')).toBeNull()
    expect(view.getByTestId('spend-sheet-store')).toBeChecked()
  })
})

// 어떤 아이템을 샀는지 적는 칸. 칸 카드 안 한 줄이면 긴 메모가 말줄임되어 카드 아래에 따로 선다.
describe('아이템 구매 · 메모', () => {
  const 보관한구매: SpendRecord = {
    id: 'p-memo',
    ocid: 'ocid-1',
    spentOn: '2026-08-23',
    category: 'item_purchase',
    item: null,
    itemKey: 'dreamy_belt',
    formItemKeys: null,
    itemKind: 'equipment',
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: 3_200_000_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-08-23T01:00:00.000Z',
    memo: '17성 3추옵',
  }

  it('메모 칸은 아이템 구매에만 서고, 누르면 이름 · 자리표시자가 `메모` 이고 맥락 줄이 아이템 이름인 여러 줄 카드가 열린다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    expect(view.queryByLabelText('메모 추가')).toBeNull()

    await 분류바꾸기(view, '아이템 구매')
    await 목록에서고르기(view, 'spend-sheet-name', '1에르', 'soul_ether_1')
    await 누르기(view, '메모 추가')

    expect(view.getByTestId('input-card-label')).toHaveTextContent('메모')
    expect(view.getByTestId('input-card-context')).toHaveTextContent('1단계 소울 에테르')
    expect(view.getByTestId('input-card-value').props.placeholder).toBe('메모')
    expect(view.getByTestId('input-card-value').props.multiline).toBe(true)
  })

  it('적은 메모는 칸에 줄바꿈 그대로 다 보이고, 그 메모로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 목록에서고르기(view, 'spend-sheet-name', '몽환', 'dreamy_belt')
    await 치기(view, '3200000000')
    await 캐릭터고르기(view)

    await 누르기(view, '메모 추가')
    await act(async () => {
      fireEvent.changeText(view.getByTestId('input-card-value'), '17성 3추옵\n경매장 최저가')
    })
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-confirm'))
    })

    const body = view.getByTestId('spend-sheet-memo-body')
    expect(body.props.children).toBe('17성 3추옵\n경매장 최저가')
    expect(body.props.numberOfLines).toBeUndefined()
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: 'dreamy_belt', memo: '17성 3추옵\n경매장 최저가' })
  })

  it('수정 시트는 저장된 메모로 열리고, 메모를 지우고 고치면 빈 메모로 넘긴다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ editing: 보관한구매, onDelete: jest.fn(), onSave }, null)
    expect(view.getByTestId('spend-sheet-memo-body').props.children).toBe('17성 3추옵')

    await 누르기(view, '메모 고치기')
    // 글자 칸은 한글 조합 때문에 값을 `defaultValue` 로 심는다.
    expect(view.getByTestId('input-card-value').props.defaultValue).toBe('17성 3추옵')
    await act(async () => {
      fireEvent.changeText(view.getByTestId('input-card-value'), '')
    })
    await act(async () => {
      fireEvent.press(view.getByTestId('input-card-confirm'))
    })

    expect(view.getByLabelText('메모 추가')).toBeTruthy()
    await 누르기(view, '수정')
    expect(onSave.mock.calls[0][0].memo ?? '').toBe('')
  })
})

describe('아이템 구매', () => {
  /**
   * **다른 분류로 옮기면 금액을 안 들고 간다**.
   *
   * 큰 숫자는 언제나 **곧바로** 새 값이다. 카운트업을 걷어, 값이 어떤
   * 이유로 바뀌든 중간값이 안 보인다.
   */
  it('다른 분류로 옮기면 금액이 0 에서 시작한다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '1200000000')

    await 분류바꾸기(view, '기타')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
  })

  it('갔다 돌아와도 0 이다. 기억에서 되살아나지 않는다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '1200000000')

    await 분류바꾸기(view, '기타')
    await 분류바꾸기(view, '아이템 구매')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('0')
  })

  it('금액이 0 이면 저장할 수 없다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '아이템 구매')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  /**
   * 친 구입가는 `구매 비용` 칸에 남는다.
   *
   * 관세를 켜면 큰 숫자가 합계가 되고 사용자가 친 값은 자기 칸에 그대로 서 있다. 커서로 두
   * 값을 오가게 하던 자리를 칸 하나가 대신한다.
   */
  it('관세를 켜도 친 구입가가 자기 칸에 남는다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '850000000')

    await 관세고르기(view, '10%')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('850,000,000')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('9억 3500만')
  })

  // **저장되는 값이 안 부푼다**. 껐다 켰다 해도 8.5억 → 9.35억 → 10.28억 이 되지 않는다.
  it('껐다 켜도 부풀지 않는다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '850000000')

    await 관세고르기(view, '10%')
    await 관세고르기(view, '10%')
    await 관세고르기(view, '10%')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 935_000_000,
      tariffMeso: 85_000_000,
    })
  })

  // 총액과 그 몫을 **둘 다** 박는다. 집계는 총액 한 칸만 본다.
  it('총액과 관세분을 함께 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '850000000')
    await 관세고르기(view, '10%')

    await 카드칸에치기(view, 'spend-sheet-name', '앱솔랩스 슈즈')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'item_purchase',
      item: '앱솔랩스 슈즈',
      // 직접 친 이름이라 가리킬 카탈로그 항목이 없다.
      itemKey: null,
      mesoAmount: 935_000_000,
      tariffMeso: 85_000_000,
      pointAmount: null,
      quantity: null,
    })
  })

  it('관세를 안 켜면 관세분이 없다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '100')

    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 100, tariffMeso: null })
  })

  // 시세를 안 물어도 된다. 관세가 **메소 가치 기준 10%** 라 양변에서 상쇄된다.
  it('시세를 안 묻는다', async () => {
    const view = await 그리기({ lastPointRate: null })

    await 분류바꾸기(view, '아이템 구매')

    expect(view.queryByTestId('spend-sheet-rate')).toBeNull()
  })
})

describe('기타. 캐시는 여기서만 산다', () => {
  it('메소로 시작한다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '기타')

    expect(view.getByLabelText('메소').props.accessibilityState?.selected).toBe(true)
  })

  it('관세는 아이템 구매에만 있다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '기타')

    expect(view.queryByTestId('spend-sheet-tariff')).toBeNull()
  })

  it('메포를 고르면 시세를 묻는다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 분류바꾸기(view, '기타')

    await 누르기(view, '메포')

    expect(view.getByTestId('spend-sheet-rate')).toBeTruthy()
  })

  // **캐시는 환산하지 않는다**. 현금과 게임 재화의 교환비가 실제로
  // 성립하는 경로가 운영정책 위반 거래라, 앱이 그 숫자를 적으면 그 경로에 값을 매기는 것처럼 읽힌다.
  it('캐시는 시세를 안 묻는다. 환산 자체를 안 한다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })
    await 분류바꾸기(view, '기타')

    await 누르기(view, '캐시')

    expect(view.queryByTestId('spend-sheet-rate')).toBeNull()
  })

  it('캐시는 원 단위로 적고 캐시 칸에 담긴다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '기타')
    await 누르기(view, '캐시')
    await 금액치기(view, '6900')

    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'etc',
      cashAmount: 6_900,
      mesoAmount: null,
      pointAmount: null,
    })
  })

  // 칩은 금액 줄을 눌러 연 입력 카드 안에 선다. 카드를 안 열고 보면 어느 통화든 칩이 없다.
  // 그래서 통화마다 카드를 열어 보고, 닫은 뒤 다음 통화로 바꾼다.
  it('통화마다 그 단위의 빠른 칩이 뜬다. 1만원짜리에 +100억은 없다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    const 금액카드열기 = async (): Promise<void> => {
      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-unit-price'))
      })
    }
    const 카드닫기 = async (): Promise<void> => {
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })
    }

    await 금액카드열기()
    expect(view.getByText('+100억')).toBeTruthy()
    await 카드닫기()

    await 누르기(view, '캐시')
    await 금액카드열기()
    expect(view.getByText('+1만')).toBeTruthy()
    expect(view.queryByText('+100억')).toBeNull()
    await 카드닫기()

    await 누르기(view, '메포')
    await 금액카드열기()
    expect(view.getByText('+500')).toBeTruthy()
    expect(view.queryByText('+100억')).toBeNull()
  })

  it('메포로 적으면 원금과 시세가 함께 박힌다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, lastPointRate: 1_180 })
    await 분류바꾸기(view, '기타')
    await 누르기(view, '메포')
    await 금액치기(view, '30000')

    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      pointAmount: 30_000,
      pointPer100mMeso: 1_180,
      cashAmount: null,
    })
  })

  it('통화를 바꿔도 친 금액은 남는다. 단위만 갈린다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    await 금액치기(view, '123')

    await 누르기(view, '캐시')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('123')
  })
})

// ══ 시세가 없을 때 화면이 말하게 한다 ═══════════════════
//
// 저장이 막히는 것은 맞다. 시세 없이 저장한 행은 **영영 메소로 표시할 수 없다**. 문제는 화면이
// 그 사실을 말하지 않던 것이다: `저장`이 왜 안 눌리는지 안 보이고, 합계가 **−0** 으로 떠서
// **0원짜리 지출** 로 읽혔다.

describe('시세가 비어 있을 때', () => {
  async function 메포항목(overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {}) {
    const view = await 그리기({ lastPointRate: null, ...overrides })
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')
    return view
  }

  /**
   * 합계가 메소 기준이므로 시세가 없으면 **셀 수가 없다**. 0 이 뜬다.
   *
   * 왜 0 인지를 말하던 힌트 줄은 걷었다. 그 몫은
   * **시세 줄의 빨간 `*` 와 꺼진 저장 버튼**이 받는다.
   */
  it('시세가 없으면 합계가 0 이고, 별표와 꺼진 저장이 그 사실을 든다', async () => {
    const view = await 메포항목()

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
    expect(view.queryByTestId('spend-sheet-amount-hint')).toBeNull()
    expect(view.getByTestId('spend-sheet-required')).toBeTruthy()
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('시세를 넣으면 합계가 메소로 서고 별표는 남는다', async () => {
    const view = await 메포항목()

    await 카드칸에치기(view, 'spend-sheet-rate', '1180')

    // 메소마켓 수수료 1% 를 뗀 시세로 바꾼 2,568,053,415 메소에서 주화 8개(3억 2천만)가 빠진 값이다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('22억 4830만 5085')
    // 별표는 **물어본 칸이라는 표시**라 값을 채워도 남는다. `왜 막혔나` 와는 다른 말이다.
    expect(view.getByTestId('spend-sheet-required')).toBeTruthy()
  })

  it('메소 항목에는 시세 칸도 별표도 없다. 물어본 적이 없다', async () => {
    const view = await 그리기({ lastPointRate: null })
    await 분류바꾸기(view, '버프')

    await 누르기(view, '세이람의 영약')

    expect(view.queryByTestId('spend-sheet-required')).toBeNull()
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('200만')
  })
})

/**
 * 캐릭터 귀속(사용자 말: *"캐릭터를 선택해서 입력하는 방법을 추가하는게
 * 좋을거 같아"*). 컬럼은 처음부터 있었고 **화면만 없었다**.
 *
 * 줄은 **수입 시트와 같은 배지 사슬**이다(사용자 지시). 안 고르면 자리표시자가 `캐릭터 선택` 이다.
 * 분류마다 골라야 저장되고, 이벤트·BM 과 기타는 캐릭터 뒤에 메이플 ID 를 고를 수 있다.
 */
describe('캐릭터 귀속', () => {
  const 메이플ID둘 = [
    { accountId: 'maple-a', label: '메이플 ID · 아델' },
    { accountId: 'maple-b', label: '메이플 ID · 루디' },
  ]

  /** 열린 캐릭터 목록의 값들. 메이플 ID 는 `account:` 를 단다. */
  async function 보기들(view: Rendered): Promise<string[]> {
    await 아이디로누르기(view, 'spend-sheet-chain-open')
    // 월드 엠블럼이 `-icon` 을 단 같은 머리의 testID 를 따로 든다.
    const values = view
      .getAllByTestId(/^spend-sheet-chain-option-(?!.*-icon$)/)
      .map((option) => String(option.props.testID).slice('spend-sheet-chain-option-'.length))
    await 아이디로누르기(view, 'spend-sheet-chain-backdrop')
    return values
  }

  async function 아이디로누르기(view: Rendered, testID: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByTestId(testID))
    })
  }

  // 고를 것을 고르는 화면에는 안 선다. 거기엔 아직 적을 기록이 없다.
  it('타일 격자에는 안 선다', async () => {
    const view = await 그리기()

    expect(view.queryByTestId('spend-sheet-chain-open')).toBeNull()
  })

  it('목록 분류에서도 고를 수 있다. 대표를 고른 뒤에 선다', async () => {
    const view = await 그리기()

    await 누르기(view, '하이마운틴')

    expect(view.getByTestId('spend-sheet-chain-open')).toBeTruthy()
  })

  it('고르면 그 캐릭터로 저장하고 이름이 칸에 선다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '1200000000')

    await 아이디로누르기(view, 'spend-sheet-chain-open')
    await 아이디로누르기(view, 'spend-sheet-chain-option-ocid-2')
    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('아델')

    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: 'ocid-2' })
  })

  // 고르기 전에 저장하면 주인을 모르는 기록이 생긴다.
  it('고르기 전에는 저장이 꺼진다', async () => {
    const view = await 그리기({ accounts: 메이플ID둘 }, '아이템 구매')
    await 치기(view, '1200000000')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // 분류마다 사용자가 정했다(2026-11-04). 같은 폼을 쓰는 컨텐츠와 이벤트·BM 도 갈린다.
  // 지출 컨텐츠도 메이플 ID 를 고른다. 계정 공유 컨텐츠에 쓴 돈은 캐릭터 하나의 것이 아니다.
  it('컨텐츠 · 이벤트·BM · 기타는 캐릭터 뒤에 메이플 ID 가 서고, 심볼 강화 · 아이템 구매는 캐릭터만 선다', async () => {
    const 이벤트 = await 그리기({ accounts: 메이플ID둘 }, '이벤트·BM')
    await 누르기(이벤트, '보약 버프 추가 구매')
    expect(await 보기들(이벤트)).toEqual(['ocid-1', 'ocid-2', 'account:maple-a', 'account:maple-b'])

    const 기타 = await 그리기({ accounts: 메이플ID둘 }, '기타')
    expect(await 보기들(기타)).toEqual(['ocid-1', 'ocid-2', 'account:maple-a', 'account:maple-b'])

    const 컨텐츠 = await 그리기({ accounts: 메이플ID둘 })
    await 누르기(컨텐츠, '하이마운틴')
    expect(await 보기들(컨텐츠)).toEqual(['ocid-1', 'ocid-2', 'account:maple-a', 'account:maple-b'])

    for (const 분류 of ['심볼 강화', '아이템 구매'] as const) {
      expect(await 보기들(await 그리기({ accounts: 메이플ID둘 }, 분류))).toEqual(['ocid-1', 'ocid-2'])
    }
  })

  it('기타에서 메이플 ID 를 고르면 캐릭터 없이 그 ID 로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, accounts: 메이플ID둘 }, '기타')
    await 치기(view, '1200000000')
    await 아이디로누르기(view, 'spend-sheet-chain-open')
    await 아이디로누르기(view, 'spend-sheet-chain-option-account:maple-a')

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('메이플 ID · 아델')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: null, accountId: 'maple-a' })
  })

  // 옮기지 못한 옛 기록이다. 그대로 다시 저장되면 주인을 모르는 기록이 남는다.
  it('주인을 모르는 옛 기록은 빈 칸으로 열리고, 골라야 다시 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave, accounts: 메이플ID둘, lastPointRate: 1_180, editing: 악몽선경2 })

    expect(view.getByTestId('spend-sheet-chain-value')).toHaveTextContent('캐릭터 선택')
    expect(view.getByLabelText('수정').props.accessibilityState?.disabled).toBe(true)
    await 아이디로누르기(view, 'spend-sheet-chain-open')
    await 아이디로누르기(view, 'spend-sheet-chain-option-ocid-1')
    await 누르기(view, '수정')
    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: 'ocid-1' })
  })
})

/**
 * `기타`는 **단가 × 수량**이다.
 *
 * *"통화 밑에 지출액을 추가해서 거기에 지출한 양을 입력하게 하고 지금 입력받는 위치에는 총합을
 * 기록해. 그리고 수량을 추가해."*
 *
 * 큰 숫자가 **치는 칸** 에서 **합계** 로 바뀐다. 목록 분류와 같은 모양이 된다.
 */
describe('기타. 금액 × 수량', () => {
  async function 기타(overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {}) {
    const view = await 그리기({ lastPointRate: 1_180, ...overrides })
    await 분류바꾸기(view, '기타')
    return view
  }

  // 자유 입력이라 무엇을 세는지 앱이 모른다. 칩도 안 둔다. 안 넘기면 메소 칩이 선다.
  it('수량에 단위와 칩이 없다', async () => {
    const view = await 기타()

    expect(view.queryByTestId('spend-sheet-quantity-unit')).toBeNull()
    await act(async () => {
      fireEvent.press(view.getByTestId('spend-sheet-quantity'))
    })
    for (const chip of [...MESO_QUICK_ADDS, ...COUNT_QUICK_ADDS]) {
      expect(view.queryByText(chip.label)).toBeNull()
    }
  })

  it('친 수량을 비우면 저장이 막힌다', async () => {
    const view = await 기타()
    await 금액치기(view, '30000000')

    // 안 건드린 기본값은 카드가 빈 칸으로 열려 `비울` 것이 없다. 한 번 친 뒤부터 비울 수 있다.
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')
    await 카드칸에치기(view, 'spend-sheet-quantity', '')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('금액 × 수량이 합계가 된다', async () => {
    const view = await 기타()

    await 금액치기(view, '30000000')
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('6천만')
  })

  // 메포는 합계가 **메소**다. 실제로 내는 메포는 힌트가 든다.
  // 큰 숫자는 **메소 축**이다. 낸 메포는 금액 칸과 수량이 말한다.
  // 그것을 한 줄로 적던 힌트는 걷었다.
  it('메포면 합계가 메소로 환산돼 선다', async () => {
    const view = await 기타()
    await 누르기(view, '메포')
    await 금액치기(view, '30000')
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')

    // 60,000 메포는 52억을 팔아 받은 60,747 메포에서 747 메포를 되돌린 5,136,694,916 메소다. 메소마켓 수수료 1% 를 받는 메포에서 뗀다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('51억 3669만 4916')
    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('30,000')
  })

  it('저장에 총합과 수량이 함께 실린다', async () => {
    const onSave = jest.fn()
    const view = await 기타({ onSave })

    await 금액치기(view, '30000000')
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 60_000_000, quantity: 2 })
  })

  // 아이템 구매의 **장비**도 금액 칸에서 받는다. 수량이 없어 곱할 것이
  // 없으므로 라벨이 `단가` 가 아니라 `구매 비용` 이다. 기본 종류라 고르는 절차가 없다.
  it('아이템 구매(장비)는 `구매 비용` 칸에서 받는다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')

    expect(view.getByText('구매 비용')).toBeTruthy()
    expect(view.queryByText('단가')).toBeNull()
    expect(view.getByTestId('spend-sheet-unit-price')).toBeTruthy()
    // 수량이 없으니 곱할 것도 없다. 그 줄 자체가 안 선다.
    expect(view.queryByTestId('spend-sheet-quantity')).toBeNull()
    // 큰 숫자는 여기서도 못 친다.
    expect(view.getByTestId('spend-sheet-amount').props.onChangeText).toBeUndefined()
  })
})

// 항목 줄이 시작 기간을 든다. 목록은 **적는 날짜**가 든 주간 기간으로 거른다. 오늘이 아니다.
describe('시작 기간 전인 항목', () => {
  it('적는 날짜가 2026-09-16 이면 아우룸 레기스 타일이 없다. 오늘이 09-20 이어도 같다', async () => {
    const view = await 그리기({ dateKey: '2026-09-16', todayDateKey: '2026-09-20' })

    expect(view.queryByLabelText('아우룸 레기스')).toBeNull()
    expect(view.getByLabelText('악몽선경')).toBeTruthy()
  })

  it('적는 날짜가 2026-09-17 이면 선다', async () => {
    const view = await 그리기({ dateKey: '2026-09-17', todayDateKey: '2026-09-20' })

    expect(view.getByLabelText('아우룸 레기스')).toBeTruthy()
  })

  // 1.0.8 에서 09-17 전 날짜로 적힌 기록이 있을 수 있다. 되짚기는 기간을 안 본다.
  it('2026-09-16 날짜로 적힌 아우룸 레기스 기록을 고치러 열면 그 항목이 되짚인다', async () => {
    const view = await 그리기({
      dateKey: '2026-09-16',
      todayDateKey: '2026-09-20',
      editing: {
        id: 'spd-aurum',
        ocid: null,
        spentOn: '2026-09-16',
        category: 'content',
        item: '아우룸 레기스 EXP 1단계, 솔 2단계',
        itemKey: null,
        formItemKeys: { exp: 'aurum_regis_1', sol_erda: 'aurum_regis_2' },
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: 1,
        mesoAmount: null,
        tariffMeso: null,
        pointAmount: 135_000,
        pointPer100mMeso: 1_180,
        mesoMarketFeePercent: null,
        cashAmount: null,
        hexa: null,
        recordedAt: '2026-09-16T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('아우룸 레기스')
    expect(형태줄(view, '솔 에르다').getByLabelText('2단계').props.accessibilityState?.selected).toBe(true)
  })
})

/**
 * **수정 모드에서는 **무엇인지** 를 못 바꾼다**.
 *
 * *"이미 입력된 항목을 클릭해서 띄운 수정 시트는 다른걸로 수정할 수 없도록해. ex) 에픽던전
 * 악몽선경 → 악몽선경의 세부 사항만 수정 가능."*
 *
 * 분류와 항목은 **글자로만** 서고, 세부(단계·형태·수량·시세·캐릭터)는 그대로 고칠 수 있다.
 */
describe('수정 모드', () => {
  const 악몽선경 = {
    id: 'spd-9',
    ocid: null,
    spentOn: '2026-08-23',
    category: 'content' as const,
    item: '악몽선경 EXP 2단계',
    itemKey: null,
    formItemKeys: { exp: 'nightmare_paradise_2' },
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: 1,
    mesoAmount: null,
    tariffMeso: null,
    pointAmount: 50_000,
    pointPer100mMeso: 1_180,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-08-23T01:00:00.000Z',
  }

  async function 고치기() {
    return 그리기({ editing: 악몽선경, onDelete: jest.fn() })
  }

  /**
   * **제목이 **고른 것** 을 말한다**. 지출 수정 이 아니다.
   * 목록 분류면 그 항목, 직접 입력이면 분류다.
   */
  it('제목이 고른 항목이다', async () => {
    const view = await 고치기()

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('악몽선경')
    expect(view.queryByText('지출 수정')).toBeNull()
  })

  /** 기록이 분류를 정했다. 고르는 단계를 건너뛴다. */
  it('분류를 못 바꾼다. 1차를 건너뛴다', async () => {
    const view = await 고치기()

    expect(view.queryByTestId('spend-sheet-category-item_purchase')).toBeNull()
    expect(view.queryByTestId('spend-sheet-category-content')).toBeNull()
    expect(view.queryByTestId('spend-sheet-close')).toBeNull()
  })

  // 제목이 이미 말하므로 분류 줄도 항목 줄도 안 세운다. 같은 사실을 두 번 적는 일이다.
  it('분류 줄도 항목 줄도 없다', async () => {
    const view = await 고치기()

    expect(view.queryByLabelText('다시 고르기')).toBeNull()
    // 분류 이름은 어디에도 안 서고, 항목 이름은 제목 한 곳에만 선다.
    expect(view.queryByText('컨텐츠')).toBeNull()
    expect(view.getAllByText('악몽선경')).toHaveLength(1)
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('악몽선경')
  })

  // 에픽던전 기록이라 **수량은 없다**. 고칠 수 있는 것은 시세와 캐릭터다.
  it('세부는 그대로 고친다. 시세·캐릭터', async () => {
    const view = await 고치기()

    expect(view.queryByTestId('spend-sheet-quantity')).toBeNull()
    expect(줄글자(view, 'spend-sheet-rate')).toBe('1,180')
    expect(view.getByTestId('spend-sheet-chain-open')).toBeTruthy()
  })

  /**
   * 형태별 항목 key 에 없는 형태는 0단계로 연다. 기록에는 단계를 안 적고 항목 key 로 되찾는다.
   * 못 되짚으면 안 고른 시트가 열려 고치는 사람이 다시 골라야 한다.
   */
  it('key 가 든 형태만 그 단계로 열리고 나머지는 0단계다', async () => {
    const view = await 고치기()

    expect(형태줄(view, '경험치').getByLabelText('2단계').props.accessibilityState?.selected).toBe(true)
    expect(형태줄(view, '솔 에르다').getByLabelText('0단계').props.accessibilityState?.selected).toBe(true)
  })

  it('형태 둘의 key 를 모두 되짚는다', async () => {
    const view = await 그리기({
      editing: {
        ...악몽선경,
        item: '악몽선경 EXP 1단계, 솔 2단계',
        formItemKeys: { exp: 'nightmare_paradise_1', sol_erda: 'nightmare_paradise_2' },
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('악몽선경')
    expect(형태줄(view, '경험치').getByLabelText('1단계').props.accessibilityState?.selected).toBe(true)
    expect(형태줄(view, '솔 에르다').getByLabelText('2단계').props.accessibilityState?.selected).toBe(true)
  })

  // 직접 입력도 같다. 분류는 글자이고 내용·금액은 고칠 수 있다.
  it('직접 입력도 분류를 못 바꾼다', async () => {
    const view = await 그리기({
      editing: {
        ...악몽선경,
        category: 'etc' as const,
        item: '메소마켓 수수료',
        itemKey: null,
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: null,
      },
      onDelete: jest.fn(),
    })

    expect(view.queryByLabelText('컨텐츠')).toBeNull()
    // 직접 입력은 고른 것이 분류뿐이라 그것이 곧 제목이다.
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('기타')
    expect(view.getByTestId('spend-sheet-name')).toBeTruthy()
  })
})

/**
 * **셀 것이 없으면 수량 줄을 안 세운다**.
 *
 * 에픽던전 추가 리워드는 메이플 ID 당 주 1회라(사용자 확인) 카탈로그의 상한이 1이다.
 * 오르내릴 자리가 없는 스테퍼는 조절할 수 있다 는 거짓말이라 아예 안 그린다.
 */
describe('수량 줄', () => {
  it('에픽던전 추가 리워드에는 수량이 없다', async () => {
    const view = await 그리기()

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')

    expect(view.queryByTestId('spend-sheet-quantity')).toBeNull()
  })

  it('그래도 금액은 단가 그대로 선다. 수량 1 이다', async () => {
    const view = await 그리기({ lastPointRate: 1_180 })

    await 에픽던전(view, '하이마운틴', '경험치', '1단계')

    // 7,500 메포는 7억을 팔아 678 메포를 되돌린 642,542,373 메소이고, 주화 4개(1억 6천만)가 빠진다.
    // 낸 메포를 적던 힌트는 사라졌다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('4억 8254만 2373')
  })

  it('상한이 여럿인 항목은 수량이 그대로 선다. 규칙이지 특별 취급이 아니다', async () => {
    const view = await 그리기()

    await 누르기(view, '몬스터 파크')

    expect(view.getByTestId('spend-sheet-quantity')).toBeTruthy()
  })
})

/**
 * 그 묶음을 연 표로 바꾸는 도우미. fixture 의 메이플 포인트 샵은 닫혀 있어 격자에 안 서므로 그 항목을 누르는 케이스가 쓴다.
 *
 * @returns 원래 표로 되돌리는 함수. `finally` 에서 부른다
 */
function 묶음열기(groupKey: string): () => void {
  const original = spendCatalogTable.get()
  spendCatalogTable.set({
    ...original,
    spendGroups: original.spendGroups.map((group) => (group.key === groupKey ? { ...group, isActive: true } : group)),
  })
  return () => spendCatalogTable.set(original)
}

/**
 * **닫힌 묶음은 격자에 안 선다**(사용자 지정 2026-11-17).
 *
 * 격자에는 지금 고를 수 있는 묶음만 남는다. 그 묶음으로 적은 옛 기록은 숨긴 뒤에도 고칠 수 있다.
 * fixture 에서는 메이플 포인트 샵이 닫혀 있다.
 */
describe('닫힌 묶음', () => {
  it('이름도 타일도 격자에 안 서고 열린 묶음만 선다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '이벤트·BM')

    expect(view.queryByText('메이플 포인트 샵')).toBeNull()
    expect(view.queryByLabelText('솔 에르다')).toBeNull()
    expect(view.getByLabelText('VIP 사우나')).toBeTruthy()
  })

  // 숨기는 기준은 묶음 key 가 아니라 서버 표의 열림이다. 관리 화면에서 켜면 앱 배포 없이 돌아온다.
  it('다시 열면 격자에 서고 고를 수 있다', async () => {
    const 되돌리기 = 묶음열기('maple_point_shop')
    try {
      const view = await 그리기()

      await 분류바꾸기(view, '이벤트·BM')
      await 누르기(view, '솔 에르다')

      expect(view.getByTestId('spend-sheet-title')).toHaveTextContent(/^솔 에르다$/)
    } finally {
      되돌리기()
    }
  })

  // 고치기 시트는 격자를 거치지 않고 기록의 항목 key 로 항목을 찾는다. 찾으면 제목이 타일 이름이고,
  // 못 찾으면 기록에 적힌 이름(`블루베리 농장 입장권`)이 선다.
  it('그 묶음으로 적은 기록은 고치기 시트에서 그 항목으로 열린다', async () => {
    const view = await 그리기({
      editing: {
        id: 'spd-blueberry',
        ocid: 'ocid-1',
        spentOn: '2026-08-23',
        category: 'event_bm',
        item: '블루베리 농장 입장권',
        itemKey: 'blueberry_farm',
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: 2,
        mesoAmount: null,
        tariffMeso: null,
        pointAmount: 14_000,
        pointPer100mMeso: 1_180,
        mesoMarketFeePercent: null,
        cashAmount: null,
        hexa: null,
        recordedAt: '2026-08-23T01:00:00.000Z',
      },
      onDelete: jest.fn(),
    })

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent(/^블루베리 농장$/)
    expect(줄글자(view, 'spend-sheet-quantity')).toBe('2')
  })
})

/**
 * **이름 칸의 라벨은 분류가 정한다**. 아이템 구매에서 그 칸이 묻는 것은
 * 무엇을 샀나 이지 어디에 썼나가 아니다.
 */

/**
 * **직접 입력의 금액 뒤에 단위를 적는다**. 기타는 통화를 고르는 자리라
 * 숫자만 있으면 무엇으로 낸 것인지 줄에서 사라진다.
 */

/**
 * **고를 것에 그림이 붙는다**.
 *
 * 그림이 있는 것만 붙는다. 없는 것에 무언가를 지어내 놓지 않는다.
 * 대신 **한 묶음 안에서는 자리를 맞춘다**: 그 묶음에 그림이 하나라도 있으면 없는 타일도 같은
 * 자리를 비워 둔다(안 그러면 같은 줄에서 이름의 높이가 어긋난다).
 */
describe('타일 그림', () => {
  it('그림이 없는 것에는 안 붙는다. 지어내지 않는다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '이벤트·BM')

    // 아직 그림을 안 받은 셋. `이벤트` 묶음이 통째로 그렇다.
    expect(view.queryByTestId('spend-tile-icon-attendance_event_pass')).toBeNull()
    expect(view.queryByTestId('spend-tile-icon-tonic_buff_extra_purchase')).toBeNull()
  })

  // 이름에서 `… 입장권` 을 뗀 둘. 그림은 이름이 아니라 타일 key 로 찾으므로 이름을 바꿔도 따라온다.
  it('농장 둘은 이름이 바뀐 뒤에도 그림이 붙는다', async () => {
    const 되돌리기 = 묶음열기('maple_point_shop')
    try {
      const view = await 그리기()

      await 분류바꾸기(view, '이벤트·BM')

      expect(view.getByTestId('spend-tile-icon-mechaberry_farm')).toBeTruthy()
      expect(view.getByTestId('spend-tile-icon-blueberry_farm')).toBeTruthy()
    } finally {
      되돌리기()
    }
  })

  // 에픽던전 셋은 **지역 아이콘**에서 온다(원천이 둘이다. `spendIconOf` 주석).
  it('에픽던전 셋은 지역 아이콘을 단다', async () => {
    const view = await 그리기()

    for (const key of ['high_mountain', 'angler_company', 'nightmare_paradise']) {
      expect(view.getByTestId(`spend-tile-icon-${key}`)).toBeTruthy()
    }
  })

  /**
   * 그림이 없는 타일은 **빈 자리도 안 만든다**.
   *
   * 그림이 왼쪽으로 가면서 높이를 안 건드리게 됐고, 그러자 자리를 비워 두는 일은
   * 폭만 먹었다. 미호로이드 교환권 이 교환 / 권 으로 끊겼다.
   */
  it('그림이 없는 타일은 이름이 줄 전체를 쓴다', async () => {
    const view = await 그리기()

    await 분류바꾸기(view, '이벤트·BM')

    expect(view.getByTestId('spend-tile-box-attendance_event_pass').children).toHaveLength(1)
  })
})

/**
 * `아이템 구매` 의 종류.
 *
 * 장비만 하나를 사고 나머지는 단가 × 수량이다. 관세 줄이 서는지는 서버 종류 표의 관세 칸이 정한다. 이 테스트의 표는
 * 2026-11-21 에 뜬 것이라 소비 · 기타의 관세가 꺼져 있다.
 */
describe('아이템 구매의 종류', () => {
  /**
   * 세그먼트 안에서 종류를 고르는 도우미.
   */
  async function 종류고르기(view: Rendered, 종류: '장비' | '소비' | '기타'): Promise<void> {
    await act(async () => {
      fireEvent.press(
        within(view.getByTestId('spend-sheet-item-kind')).getByLabelText(종류),
      )
    })
  }

  /** 종류 칸은 목록에 없는 이름을 쳤을 때만 서므로 이름부터 친다. */
  async function 구매(종류?: '소비' | '기타') {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    await 카드칸에치기(view, 'spend-sheet-name', '앱솔 무기')
    if (종류 !== undefined) await 종류고르기(view, 종류)
    return view
  }

  async function 단가치기(view: Rendered, text: string): Promise<void> {
    await 카드칸에치기(view, 'spend-sheet-unit-price', text)
  }

  async function 수량치기(view: Rendered, text: string): Promise<void> {
    await 카드칸에치기(view, 'spend-sheet-quantity', text)
  }

  it('기본은 장비다. 수량 줄이 없고 관세가 있다', async () => {
    const view = await 구매()

    expect(
      within(view.getByTestId('spend-sheet-item-kind')).getByLabelText('장비').props
        .accessibilityState?.selected,
    ).toBe(true)
    expect(view.queryByTestId('spend-sheet-quantity')).toBeNull()
    expect(view.getByTestId('spend-sheet-tariff')).toBeTruthy()
  })

  // 줄을 흐리게 두지 않고 세우지 않는다. 있는데 못 누르면 **왜 못 누르나** 를 새로 묻게 만든다.
  it.each(['소비', '기타'] as const)('표에서 관세가 꺼진 종류(%s)에는 관세 줄이 없다', async (종류) => {
    const view = await 구매(종류)

    expect(view.queryByTestId('spend-sheet-tariff')).toBeNull()
  })

  it.each(['소비', '기타'] as const)('%s 는 단가 × 수량이고 큰 숫자를 못 친다', async (종류) => {
    const view = await 구매(종류)

    await 단가치기(view, '12000')
    await 수량치기(view, '300')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('360만')
    expect(view.getByTestId('spend-sheet-amount').props.onChangeText).toBeUndefined()
  })

  /**
   * 단위는 `개` 다. 수량에 단위를 안 적는 근거는 `기타` 가 자유 입력이라 앱이 무엇을 세는지
   * 모른다는 것이었다. 아이템 구매에서 세는 것은 아이템이라 그 근거가 성립하지 않는다.
   */

  it('소비를 저장하면 합계·수량·종류가 함께 실린다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 카드칸에치기(view, 'spend-sheet-name', '주문서')
    await 종류고르기(view, '소비')
    await 단가치기(view, '12000')
    await 수량치기(view, '300')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'item_purchase',
      item: '주문서',
      itemKind: 'consumable',
      levelFrom: null,
      levelTo: null,
      quantity: 300,
      mesoAmount: 3_600_000,
      tariffMeso: null,
    })
  })

  // 장비는 하나를 산다. 곱할 것이 없으므로 수량 칸이 `null` 이다(그대로).
  it('장비를 저장하면 수량이 null 이고 관세가 실린다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 치기(view, '850000000')
    await 관세고르기(view, '10%')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      itemKind: 'equipment',
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 935_000_000,
      tariffMeso: 85_000_000,
    })
  })

  /**
   * 종류를 바꾸면 **수량은 1 로, 관세는 꺼진다**. 관세를 안 끄면 **화면에 없는
   * 값이 저장된다**. 소비에는 그 체크가 아예 없기 때문이다.
   */
  it('종류를 바꾸면 관세가 꺼지고 수량이 1 로 돌아간다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '아이템 구매')
    await 카드칸에치기(view, 'spend-sheet-name', '앱솔 무기')
    await 치기(view, '12000')
    await 관세고르기(view, '10%')

    await 종류고르기(view, '소비')
    await 수량치기(view, '300')
    await 종류고르기(view, '장비')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    // 관세가 남아 있었다면 13,200 이고, 수량이 남아 있었다면 3,600,000 이다.
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 12_000, tariffMeso: null })
  })

  // **친 금액은 남긴다**. 수량이 1 이면 장비의 **금액** 과 소비의 **단가** 가 같은 값이라
  // 거짓이 되지 않는다.
  it('종류를 바꿔도 친 금액은 남는다', async () => {
    const view = await 구매()
    await 치기(view, '12000')

    await 종류고르기(view, '소비')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('12,000')
  })

  /**
   * 종류를 바꾸면 관세가 꺼지고 수량이 1 로 돌아가 합계가 사용자가 안 친 이유로 튄다.
   * 지켜야 할 것은 종류를 바꾼 뒤의 합계가 관세를 뗀 값이어야 한다는 것이다.
   */
  it('종류를 바꾸면 관세가 빠진 합계가 곧바로 선다', async () => {
    const view = await 구매()
    await 치기(view, '850000000')
    await 관세고르기(view, '10%')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('9억 3500만')

    await 종류고르기(view, '소비')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('8억 5천만')
  })

  it('수량을 치면 합계가 그만큼 곱해진다', async () => {
    const view = await 구매()
    await 치기(view, '12000')
    await 종류고르기(view, '소비')

    await 수량치기(view, '300')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('360만')
  })

  it('단가만 있고 친 수량을 비우면 저장할 수 없다', async () => {
    const view = await 구매('소비')
    await 단가치기(view, '12000')

    // 안 건드린 기본값은 카드가 빈 칸으로 열려 `비울` 것이 없다. 한 번 친 뒤부터 비울 수 있다.
    await 수량치기(view, '2')
    await 수량치기(view, '')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })
})

/**
 * **수정 시트가 채워져 열린다**를 되짚는 식 하나로 지킨다
 * `단가 = (저장된 총액 − 관세분) ÷ 수량`.
 *
 * 그 식이 없던 동안 **관세가 두 번 붙었고**(친 값을 총액으로 채우면서 `hasTariff` 까지 켰다)
 * 기타는 합계가 총액 × 수량 이 됐다. 둘 다 여기서 붙든다.
 */
describe('되짚어 여는 식', () => {
  const 기록 = {
    id: 'spd-k',
    ocid: null,
    spentOn: '2026-08-23',
    itemKey: null,
    formItemKeys: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-08-23T01:00:00.000Z',
  }

  async function 고치기(
    editing: React.ComponentProps<typeof SpendSheet>['editing'],
    overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {},
  ) {
    return 그리기({ editing, onDelete: jest.fn(), ...overrides })
  }

  it('관세 기록을 다시 열어도 관세가 두 번 안 붙는다', async () => {
    const view = await 고치기({
      ...기록,
      category: 'item_purchase',
      item: '앱솔 무기',
      itemKind: 'equipment',
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 935_000_000,
      tariffMeso: 85_000_000,
    })

    // 손을 안 댄 상태의 큰 숫자는 **저장된 총액 그대로**여야 한다(935,000,000 × 1.1 이 아니라).
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('9억 3500만')
  })

  // 요율은 기록마다 저장한다. 지금 규칙(1%)과 달라도 그 기록에 적힌 요율로 그린다.
  it('메포 기록은 그 기록에 적힌 메소마켓 수수료율로 큰 숫자를 그린다', async () => {
    const view = await 고치기({
      ...기록,
      category: 'etc',
      item: '메포 지출',
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 1,
      mesoAmount: null,
      tariffMeso: null,
      pointAmount: 9_800,
      pointPer100mMeso: 1_000,
      mesoMarketFeePercent: 2,
    })

    // 9,800 메포 × 1억 ÷ (1,000 × 0.98) = 10억. 지금 규칙 1% 로 그리면 9억 8989만 8989 다.
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent(/^10억$/)
  })

  it('그 기록을 그대로 저장하면 값이 안 부푼다', async () => {
    const onSave = jest.fn()
    const view = await 고치기(
      {
        ...기록,
        // 그대로 다시 저장하려면 주인이 있어야 한다. 주인을 모르는 옛 기록은 골라야 저장된다.
        ocid: 'ocid-1',
        category: 'item_purchase',
        item: '앱솔 무기',
        itemKind: 'equipment',
        levelFrom: null,
        levelTo: null,
        quantity: null,
        mesoAmount: 935_000_000,
        tariffMeso: 85_000_000,
      },
      { onSave },
    )

    await 누르기(view, '수정')

    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 935_000_000,
      tariffMeso: 85_000_000,
    })
  })

  it('소비 기록은 단가와 수량으로 갈라 연다', async () => {
    const view = await 고치기({
      ...기록,
      category: 'item_purchase',
      item: '주문서',
      itemKind: 'consumable',
      levelFrom: null,
      levelTo: null,
      quantity: 300,
      mesoAmount: 3_600_000,
      tariffMeso: null,
    })

    expect(
      within(view.getByTestId('spend-sheet-item-kind')).getByLabelText('소비').props
        .accessibilityState?.selected,
    ).toBe(true)
    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('12,000')
    expect(줄글자(view, 'spend-sheet-quantity')).toBe('300')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('360만')
  })

  // **`NULL` 은 정정 이전 행이고 장비로 연다**. 그때의 아이템 구매는 **치는 금액 + 관세**
  // 였고, 그것이 정확히 장비의 모양이다.
  it('종류가 없는 옛 행은 장비로 연다', async () => {
    const view = await 고치기({
      ...기록,
      category: 'item_purchase',
      item: '앱솔 무기',
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 100_000,
      tariffMeso: null,
    })

    expect(
      within(view.getByTestId('spend-sheet-item-kind')).getByLabelText('장비').props
        .accessibilityState?.selected,
    ).toBe(true)
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('10만')
  })

  // `기타` 분류도 같은 식으로 되짚는다. 그 전에는 금액 칸이 **총액**으로 채워지는데 수량도
  // 함께 살아나 합계가 **총액 × 수량** 이 됐다(30,000 이 90,000 으로 열렸다).
  it('`기타`의 수량 기록은 합계가 저장된 값 그대로다', async () => {
    const view = await 고치기({
      ...기록,
      category: 'etc',
      item: '자유',
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 3,
      mesoAmount: 30_000,
      tariffMeso: null,
    })

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('10,000')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('3만')
  })
})

/**
 * **관세도 라벨–값 줄이다**.
 *
 * 시트에서 고르는 것은 전부 라벨 왼쪽· 값 오른쪽· 밑줄인데 관세만 **큰 숫자 밑의
 * 맨몸 체크박스**였다. 짝은 수입 시트의 수수료 [없음|3%|5%] 다.
 */
describe('관세 줄의 모양', () => {
  async function 장비() {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    return view
  }

  it('체크박스가 아니라 세그먼트다. `없음` 이 기본이다', async () => {
    const view = await 장비()

    const 관세 = within(view.getByTestId('spend-sheet-tariff'))
    expect(관세.getByLabelText('없음').props.accessibilityState?.selected).toBe(true)
    expect(관세.getByLabelText('10%')).toBeTruthy()
    // 옛 모양의 흔적. 체크박스 역할도, 줄에 박힌 `관세 10%` 라벨도 남지 않는다.
    expect(view.queryByLabelText('관세 10%')).toBeNull()
  })

  it('10% 를 고르면 큰 숫자가 관세를 더한 합계가 된다', async () => {
    const view = await 장비()
    await 치기(view, '850000000')

    await 관세고르기(view, '10%')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('9억 3500만')
  })

  it('`없음` 으로 되돌리면 친 값으로 돌아간다', async () => {
    const view = await 장비()
    await 치기(view, '850000000')
    await 관세고르기(view, '10%')

    await 관세고르기(view, '없음')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('8억 5천만')
  })
})

/**
 * 분류마다 **자기 폼**이다.
 *
 * 한 함수가 분류 다섯의 상태를 전부 들고 조건문으로 그리던 것이 **분류를 옮겨도 값을 들고 다닌다** 는
 * 문제의 원인이었다. 이제 분류가 폼을 가르므로
 * 옮기면 언마운트된다.
 */
describe('분류마다 자기 폼', () => {
  async function 아이디로치기(view: Rendered, testID: string, text: string): Promise<void> {
    await act(async () => {
      fireEvent.changeText(view.getByTestId(testID), text)
    })
  }


  it('`아이템 구매`의 종류가 분류를 안 넘어간다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    // 종류 칸은 목록에 없는 이름을 쳤을 때만 선다.
    await 카드칸에치기(view, 'spend-sheet-name', '앱솔 무기')
    await 누르기(view, '소비')
    expect(view.getByLabelText('소비').props.accessibilityState?.selected).toBe(true)

    await 분류바꾸기(view, '기타')
    await 분류바꾸기(view, '아이템 구매')
    await 카드칸에치기(view, 'spend-sheet-name', '앱솔 무기')

    // 기본값(장비)으로 돌아온다. 종류가 수량과 관세를 정하므로 남으면 화면이 딴 모양으로 열린다.
    expect(view.getByLabelText('장비').props.accessibilityState?.selected).toBe(true)
  })

  it('`기타`의 통화가 분류를 안 넘어간다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    await 누르기(view, '캐시')
    expect(view.getByLabelText('캐시').props.accessibilityState?.selected).toBe(true)

    await 분류바꾸기(view, '아이템 구매')
    await 분류바꾸기(view, '기타')

    expect(view.getByLabelText('메소').props.accessibilityState?.selected).toBe(true)
  })

  it('친 금액도 분류를 안 넘어간다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    await 아이디로치기(view, 'spend-sheet-unit-price', '30000')

    await 분류바꾸기(view, '아이템 구매')
    await 분류바꾸기(view, '기타')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('0')
  })

  it('고른 대표·형태·단계가 분류를 안 넘어간다', async () => {
    const view = await 그리기()
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')
    // 둘째 화면이다. 머리가 되돌아가는 누르개가 된다.
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('하이마운틴')

    await 누르기(view, '다시 고르기')
    await 분류바꾸기(view, '아이템 구매')
    await 분류바꾸기(view, '컨텐츠')

    // 목록으로 돌아와 있다. 고른 것이 남아 있으면 둘째 화면이 그대로 섰을 것이다.
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('컨텐츠')
    expect(view.queryByText('하이마운틴 2단계')).toBeNull()
  })
})

/**
 * 수정으로 열면 그 기록의 값이 곧바로 선다.
 *
 * 값이 이전 기록의 금액에서 굴러오면 안 된다. 지금은 굴리는 장치가 없지만 회귀를 막으려고
 * 결과를 그대로 붙든다.
 */
describe('수정으로 열 때의 큰 숫자', () => {
  function 기타기록(mesoAmount: number) {
    return {
      id: `spend-${mesoAmount}`,
      ocid: null,
      spentOn: '2026-08-23',
      category: 'etc' as const,
      item: '경매장 수수료',
      itemKey: null,
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 1,
      mesoAmount,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      recordedAt: '2026-08-23T01:00:00.000Z',
    }
  }

  it('다른 기록을 열면 그 기록의 금액이 곧바로 선다', async () => {
    const 먼저 = await 그리기({ editing: 기타기록(5_600_000_000), onDelete: jest.fn() })
    expect(먼저.getByTestId('spend-sheet-amount')).toHaveTextContent('56억')
    await act(async () => 먼저.unmount())

    const 나중 = await 그리기({ editing: 기타기록(12_100_000_000), onDelete: jest.fn() })

    expect(나중.getByTestId('spend-sheet-amount')).toHaveTextContent('121억')
  })
})

/**
 * 아이템 구매의 수량에는 단위가 붙는다. 수량에 단위를 안 적는 근거는 `기타` 가 자유 입력이라
 * 앱이 무엇을 세는지 모른다는 것이었고, 아이템 구매에서 세는 것은 아이템이다.
 */
describe('아이템 구매의 수량 단위', () => {
  it('소비·기타를 고르면 수량 옆에 개가 선다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '아이템 구매')
    await 카드칸에치기(view, 'spend-sheet-name', '앱솔 무기')
    await 누르기(view, '소비')

    expect(view.getByTestId('spend-sheet-quantity-unit')).toHaveTextContent('개')
  })

  it('`기타` 분류의 수량에는 여전히 단위가 없다. 무엇을 세는지 모른다', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')

    expect(view.getByTestId('spend-sheet-quantity')).toBeTruthy()
    expect(view.queryByTestId('spend-sheet-quantity-unit')).toBeNull()
  })
})

/**
 * 머리에서 **날짜를 바꾼다**.
 *
 * 수입 시트가 먼저 갖고 두 시트가 한 뼈대라 지출도 같은 부품을 쓴다.
 * 한쪽만 되는 상태가 남으면 그 자체가 왜 저기선 안 되나 가 된다.
 */
describe('날짜 바꾸기', () => {
  /** 머리의 `변경` 을 눌러 달력을 열고 그 날을 누른다. 보스 직접 완료 시트와 같은 부품이다. */
  async function 날짜고르기(view: Rendered, dateKey: string): Promise<void> {
    await 누르기(view, '적는 날 고르기')
    await 누르기(view, dateKey)
    await 누르기(view, '확인')
  }

  it('달력에서 고른 날로 옮긴다. 달력은 닫힌다', async () => {
    const view = await 그리기()
    expect(view.getByTestId('spend-sheet-date')).toHaveTextContent('8월 23일 (일)')

    await 날짜고르기(view, '2026-08-20')

    expect(view.getByTestId('spend-sheet-date')).toHaveTextContent('8월 20일 (목)')
    expect(view.queryByTestId('calendar-popover')).toBeNull()
  })

  /** 내일 쓴 메소는 없다. 가계부 화면이 못 가는 날도 못 고른다. */
  it('오늘 뒤와 가계부의 첫날 앞은 못 누른다', async () => {
    const view = await 그리기({ earliestDateKey: '2026-08-20' })
    await 누르기(view, '적는 날 고르기')

    expect(view.getByLabelText('2026-08-26').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('2026-08-19').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('2026-08-20').props.accessibilityState?.disabled).toBe(false)
    expect(view.getByLabelText('2026-08-25').props.accessibilityState?.disabled).toBe(false)
  })

  it('바꾼 날짜로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave })
    await 분류바꾸기(view, '기타')
    await 금액치기(view, '30000')
    await 날짜고르기(view, '2026-08-22')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ spentOn: '2026-08-22' })
  })

  // 분류별 폼은 `key={category}` 로만 다시 심긴다. 날짜는 그 열쇠가 아니다.
  it('날짜를 바꿔도 **친 것이 안 사라진다**', async () => {
    const view = await 그리기()
    await 분류바꾸기(view, '기타')
    await 금액치기(view, '30000')

    await 날짜고르기(view, '2026-08-22')

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('30,000')
  })

  it('목록 분류의 둘째 화면에서도 바꾼다', async () => {
    const view = await 그리기()
    await 에픽던전(view, '하이마운틴', '경험치', '2단계')

    await 날짜고르기(view, '2026-08-22')

    // 되돌아가는 누르개가 선 그 줄에서 날짜도 함께 산다.
    expect(view.getByTestId('spend-sheet-date')).toHaveTextContent('8월 22일 (토)')
    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('하이마운틴')
  })
})

/**
 * **심볼 강화는 두 단계 시트다**(사용자 지정 2026-09-19). 분류를 고르면 바로 폼이 서고, 심볼은 그림 붙은
 * 드롭다운으로, 레벨은 레벨 칸 슬라이더로 고른다. 금액은 그 사이 단계 비용의 합이다.
 */
describe('심볼 강화', () => {
  /** 표가 서는 날. 2026-09-17 주다. */
  const 패치후 = '2026-09-19'

  async function 열기(overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {}) {
    return 그리기({ dateKey: 패치후, todayDateKey: 패치후, ...overrides }, '심볼 강화')
  }

  async function 아이디로누르기(view: Rendered, testID: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByTestId(testID))
    })
  }

  async function 심볼고르기(view: Rendered, key: string): Promise<void> {
    await 아이디로누르기(view, 'spend-sheet-symbol')
    await 아이디로누르기(view, `spend-sheet-symbol-option-${key}`)
  }

  async function 캐릭터고르기(view: Rendered, ocid: string): Promise<void> {
    await 아이디로누르기(view, 'spend-sheet-chain-open')
    await 아이디로누르기(view, `spend-sheet-chain-option-${ocid}`)
  }

  /** 격자 위 두 탭의 레벨. `[강화 전, 강화 후]` 이고 심볼을 안 골랐으면 `-` 다. */
  function 범위(view: Rendered): [string, string] {
    const read = (end: 'from' | 'to') =>
      String(view.getByTestId(`spend-sheet-symbol-level-tab-${end}`).props.accessibilityLabel).replace(/^강화 (전|후) /, '')
    return [read('from'), read('to')]
  }

  /** 열린 목록의 보기 key 들. 묶음 라벨은 `@라벨` 로 적는다. */
  async function 목록(view: Rendered): Promise<string[]> {
    await 아이디로누르기(view, 'spend-sheet-symbol')
    const nodes = view.getAllByTestId(/^spend-sheet-symbol-(option|group)-/)
    const 적은것 = nodes.map((node) => {
      const id = node.props.testID as string
      return id.startsWith('spend-sheet-symbol-group-')
        ? `@${id.replace('spend-sheet-symbol-group-', '')}`
        : id.replace('spend-sheet-symbol-option-', '')
    })
    await 아이디로누르기(view, 'spend-sheet-symbol-backdrop')
    return 적은것
  }

  const 기록 = {
    id: 'spd-symbol',
    ocid: 'ocid-1',
    spentOn: 패치후,
    category: 'symbol' as const,
    item: '소멸의 여로 Lv.3 → 7',
    itemKey: 'road_of_vanishing',
    formItemKeys: null,
    itemKind: null,
    levelFrom: 3,
    levelTo: 7,
    quantity: null,
    mesoAmount: 7_700_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
    recordedAt: '2026-09-19T01:00:00.000Z',
  }

  it('분류를 고르면 곧바로 폼이다. 심볼이 비어 있고 레벨이 잠기며 저장이 꺼져 있다', async () => {
    const view = await 열기()

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('심볼 강화')
    expect(view.getByTestId('spend-sheet-symbol-trigger')).toHaveTextContent('심볼심볼 선택')
    expect(view.getByText('심볼을 먼저 고르세요')).toBeTruthy()
    expect(view.getByTestId('spend-sheet-symbol-level-level-1').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('0')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('캐릭터를 안 고르면 열넷 전부를 묶음 라벨 셋으로 보여 준다', async () => {
    const view = await 열기()

    expect(await 목록(view)).toEqual([
      '@아케인 심볼', 'road_of_vanishing', 'chew_chew', 'lacheln', 'arcana', 'morass', 'esfera',
      '@어센틱 심볼', 'cernium', 'arcs', 'odium', 'dowonkyung', 'arteria', 'carcion',
      '@그랜드 어센틱 심볼', 'tallahart', 'geardrak',
    ])
  })

  it('캐릭터를 고르면 착용 레벨이 캐릭터 레벨 이하인 것만 서고, 기억한 레벨이 만렙인 것은 맨 끝 `만렙` 묶음이다', async () => {
    const loadRememberedLevels = jest.fn(async () => ({ road_of_vanishing: 20 }))
    const view = await 열기({ loadRememberedLevels })

    await 캐릭터고르기(view, 'ocid-1')

    expect(loadRememberedLevels).toHaveBeenCalledWith('ocid-1', 'symbol')
    // 루디는 Lv.225 다.
    expect(await 목록(view)).toEqual(['@아케인 심볼', 'chew_chew', 'lacheln', 'arcana', '@만렙', 'road_of_vanishing'])
  })

  it('기억한 레벨이 없으면 만렙 묶음 없이 레벨로만 거른다', async () => {
    const view = await 열기({ loadRememberedLevels: async () => ({}) })

    await 캐릭터고르기(view, 'ocid-1')

    expect(await 목록(view)).toEqual(['@아케인 심볼', 'road_of_vanishing', 'chew_chew', 'lacheln', 'arcana'])
  })

  it('심볼을 고르면 그 그림과 이름이 줄에 서고, 아케인은 Lv.7 → 12 로 선다', async () => {
    const view = await 열기()

    await 심볼고르기(view, 'road_of_vanishing')

    expect(view.getByTestId('spend-sheet-symbol-trigger')).toHaveTextContent('심볼소멸의 여로')
    expect(view.getByTestId('spend-sheet-symbol-icon')).toBeTruthy()
    expect(범위(view)).toEqual(['Lv.7', 'Lv.12'])
    // 7→8 365만 · 8→9 462만 · 9→10 572만 · 10→11 699만 · 11→12 840만
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('2938만')
    await 캐릭터고르기(view, 'ocid-1')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
  })

  it('어센틱 · 그랜드 어센틱은 Lv.11 까지이고 Lv.5 → 8 로 선다', async () => {
    const view = await 열기()

    await 심볼고르기(view, 'cernium')
    expect(범위(view)).toEqual(['Lv.5', 'Lv.8'])
    expect(view.getByTestId('spend-sheet-symbol-level-level-11')).toBeTruthy()
    expect(view.queryByTestId('spend-sheet-symbol-level-level-12')).toBeNull()

    await 심볼고르기(view, 'geardrak')
    expect(범위(view)).toEqual(['Lv.5', 'Lv.8'])
  })

  // 강화 전은 그 캐릭터의 기억한 레벨이다. 추적을 시작할 때 넥슨 값으로 채우고 그 뒤로는 저장한 기록이 옮긴다.
  it('기억한 레벨이 있으면 강화 전이 그 레벨이고 강화 후는 한 칸 위다. 기억이 늦게 와도 맞춘다', async () => {
    const view = await 열기({ loadRememberedLevels: async () => ({ road_of_vanishing: 9 }) })

    await 심볼고르기(view, 'road_of_vanishing')
    await 캐릭터고르기(view, 'ocid-1')

    expect(범위(view)).toEqual(['Lv.9', 'Lv.10'])
  })

  it('칸을 눌러 옮긴 범위의 비용을 더해 레벨 칸과 함께 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 열기({ onSave })
    // 캐릭터를 나중에 고르면 그 캐릭터의 기억한 레벨로 범위가 다시 선다. 범위보다 먼저 고른다.
    await 캐릭터고르기(view, 'ocid-1')
    await 심볼고르기(view, 'road_of_vanishing')

    await 아이디로누르기(view, 'spend-sheet-symbol-level-tab-from')
    await 누르기(view, 'Lv.3')
    await 누르기(view, 'Lv.8')

    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toEqual({
      ocid: 'ocid-1',
      spentOn: 패치후,
      category: 'symbol',
      item: '소멸의 여로 Lv.3 → 8',
      itemKey: 'road_of_vanishing',
      formItemKeys: null,
      itemKind: null,
      levelFrom: 3,
      levelTo: 8,
      // 수량 칸의 뜻은 `unitPrice × 수량` 이라 여기서 안 쓴다.
      quantity: null,
      mesoAmount: 11_350_000,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      cashAmount: null,
      hexa: null,
    })
  })

  it('캐릭터를 바꿔 고른 심볼이 목록에서 빠지면 심볼 선택을 지운다', async () => {
    const view = await 열기()
    await 캐릭터고르기(view, 'ocid-2')
    await 심볼고르기(view, 'odium')

    // 루디(Lv.225)는 오디움(270)을 못 쓴다.
    await 캐릭터고르기(view, 'ocid-1')

    expect(view.getByTestId('spend-sheet-symbol-trigger')).toHaveTextContent('심볼심볼 선택')
    expect(view.getByText('심볼을 먼저 고르세요')).toBeTruthy()
  })

  it('9월 17일 전 날짜는 달력에서 못 누른다', async () => {
    const view = await 열기()

    await 누르기(view, '적는 날 고르기')

    expect(view.getByLabelText('2026-09-16').props.accessibilityState?.disabled).toBe(true)
    expect(view.getByLabelText('2026-09-17').props.accessibilityState?.disabled).toBe(false)
  })

  it('9월 17일 전 날짜로 열렸으면 저장이 꺼진다. 안내는 없다', async () => {
    const view = await 열기({ dateKey: '2026-09-16' })

    await 심볼고르기(view, 'road_of_vanishing')

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('수정으로 열면 심볼과 두 레벨을 되살린다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ editing: 기록, onDelete: jest.fn(), onSave, dateKey: 패치후, todayDateKey: 패치후 })

    expect(view.getByTestId('spend-sheet-symbol-trigger')).toHaveTextContent('심볼소멸의 여로')
    expect(범위(view)).toEqual(['Lv.3', 'Lv.7'])
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('770만')

    await 누르기(view, '수정')
    expect(onSave.mock.calls[0][0]).toMatchObject({ ocid: 'ocid-1', itemKey: 'road_of_vanishing', levelFrom: 3, levelTo: 7 })
  })
})

/**
 * 헥사 매트릭스. 코어는 캐릭터 직업의 실제 코어를 고르고, 강화 전은 기억한 레벨로 선다. 지출은
 * (필요 조각 − 교환 불가) × 개당 가격이다. 값은 사용자가 준 비용 표다.
 */
describe('헥사 매트릭스', () => {
  const 렌 = [{ ocid: 'ocid-ren', name: '렌캐릭', level: 285, worldKey: 'scania', jobClass: '렌' }]
  const 선참 = '매화검 본초 : 선참 VI'

  async function 열기(overrides: Partial<React.ComponentProps<typeof SpendSheet>> = {}) {
    return 그리기({ characters: 렌, ...overrides }, '헥사 매트릭스')
  }

  async function 아이디로누르기(view: Rendered, testID: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByTestId(testID))
    })
  }

  async function 렌고르기(view: Rendered): Promise<void> {
    await 아이디로누르기(view, 'spend-sheet-chain-open')
    await 아이디로누르기(view, 'spend-sheet-chain-option-ocid-ren')
  }

  async function 코어고르기(view: Rendered, name: string): Promise<void> {
    await 아이디로누르기(view, 'spend-sheet-hexa-core')
    await 아이디로누르기(view, `spend-sheet-hexa-core-option-${name}`)
  }

  function 범위(view: Rendered): [string, string] {
    const read = (end: 'from' | 'to') =>
      String(view.getByTestId(`spend-sheet-hexa-level-tab-${end}`).props.accessibilityLabel).replace(/^강화 (전|후) /, '')
    return [read('from'), read('to')]
  }

  it('분류 제목은 헥사 매트릭스이고, 캐릭터를 고르기 전에는 코어를 못 고르며 저장이 꺼져 있다', async () => {
    const view = await 열기()

    expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('헥사 매트릭스')
    expect(view.getByText('캐릭터를 먼저 고르세요')).toBeTruthy()
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('캐릭터를 고르면 그 직업의 코어 열넷이 종류별로 묶여 선다', async () => {
    const view = await 열기()
    await 렌고르기(view)

    await 아이디로누르기(view, 'spend-sheet-hexa-core')
    const 묶음 = view
      .getAllByTestId(/^spend-sheet-hexa-core-group-/)
      .map((node) => String(node.props.testID).replace('spend-sheet-hexa-core-group-', ''))
    expect(묶음).toEqual(['스킬 코어', '3rd 스킬 코어', '마스터리 코어', '강화 코어', '공용 코어', '직업 공용 코어'])
    expect(view.getAllByTestId(/^spend-sheet-hexa-core-option-/)).toHaveLength(14)
  })

  it('강화 전은 기억한 레벨이고 강화 후를 고르면 그 사이 조각으로 금액을 내어 조각 칸과 함께 저장한다', async () => {
    const onSave = jest.fn()
    const loadRememberedLevels = jest.fn(async () => ({ [선참]: 25 }))
    const view = await 열기({ onSave, loadRememberedLevels })
    await 렌고르기(view)
    await 코어고르기(view, 선참)

    expect(loadRememberedLevels).toHaveBeenCalledWith('ocid-ren', 'hexa')
    expect(범위(view)).toEqual(['Lv.25', 'Lv.26'])

    // 강화 전 탭으로 열린다. 기억한 레벨이 맞으면 그 칸을 한 번 눌러 강화 후로 넘어간다.
    await 아이디로누르기(view, 'spend-sheet-hexa-level-level-25')
    await 아이디로누르기(view, 'spend-sheet-hexa-level-level-28')
    // 마스터리 25→26 110 · 26→27 115 · 27→28 120
    expect(view.getByTestId('spend-sheet-hexa-fragment-count')).toHaveTextContent('345')

    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')
    await 카드칸에치기(view, 'spend-sheet-hexa-untradable', '45')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('21억 6천만')

    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      ocid: 'ocid-ren',
      category: 'hexa_matrix',
      itemKey: 선참,
      levelFrom: 25,
      levelTo: 28,
      mesoAmount: 2_160_000_000,
      hexa: { fragmentCount: 345, untradableFragmentCount: 45, fragmentPrice: 7_200_000, activation: null, useStorage: false, storageAsSpend: false, storageUses: [] },
    })
  })

  // 조각 개당 가격은 매번 다르다. 마지막으로 친 값을 채우면 그 값을 모르고 저장한다.
  it('개당 가격을 안 치면 저장이 꺼진다', async () => {
    const view = await 열기()
    await 렌고르기(view)
    await 코어고르기(view, 선참)

    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  // 이벤트로 얻은 교환 불가 조각만 썼으면 돈이 안 들었다. 레벨은 옮겼으므로 기록은 저장한다.
  it('교환 불가가 필요 조각보다 많으면 0 메소로 저장한다', async () => {
    const onSave = jest.fn()
    const view = await 열기({ onSave })
    await 렌고르기(view)
    await 코어고르기(view, '창룡파천검 : 만참')
    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')
    await 카드칸에치기(view, 'spend-sheet-hexa-untradable', '500')

    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({ mesoAmount: 0, levelFrom: 0, levelTo: 1 })
  })

  it('헥사 스탯은 활성화를 체크하면 활성화 조각을 더하고 강화에 쓴 조각은 직접 친다', async () => {
    const onSave = jest.fn()
    const view = await 열기({ onSave })
    await 누르기(view, '헥사 스탯')
    await 렌고르기(view)
    await 아이디로누르기(view, 'spend-sheet-hexa-stat-open')
    await 아이디로누르기(view, 'spend-sheet-hexa-stat-option-hexa_stat_2')
    await 아이디로누르기(view, 'spend-sheet-hexa-activation')
    await 카드칸에치기(view, 'spend-sheet-hexa-enhance', '140')
    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')

    expect(view.getByTestId('spend-sheet-hexa-fragment-count')).toHaveTextContent('340')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      itemKey: 'hexa_stat_2',
      levelFrom: null,
      levelTo: null,
      mesoAmount: 2_448_000_000,
      hexa: { fragmentCount: 340, untradableFragmentCount: 0, fragmentPrice: 7_200_000, activation: true, useStorage: false, storageAsSpend: false, storageUses: [] },
    })
  })

  /** 마스터리 25→28 이 345개라 교환 불가 45 를 빼면 보관에서 300 을 가져올 수 있다. */
  async function 선참25에서28(view: Rendered): Promise<void> {
    await 렌고르기(view)
    await 코어고르기(view, 선참)
    await 아이디로누르기(view, 'spend-sheet-hexa-level-level-25')
    await 아이디로누르기(view, 'spend-sheet-hexa-level-level-28')
    await 카드칸에치기(view, 'spend-sheet-hexa-untradable', '45')
  }

  function 꺼짐(view: Rendered, testID: string): boolean | undefined {
    return view.getByTestId(testID).props.accessibilityState?.disabled
  }

  it('보관 중인 조각 사용을 켜면 교환 불가 다음으로 보관에서 가져온 만큼 필요 조각을 줄이고, 원래 수는 취소선으로 남긴다', async () => {
    const onSave = jest.fn()
    const loadHexaStorages = jest.fn(async () => ({
      other: null,
      hunts: [
        { ocid: 'ocid-ren', stored: 120 },
        { ocid: 'ocid-alt', stored: 100 },
      ],
    }))
    const view = await 열기({ onSave, loadHexaStorages, loadRememberedLevels: async () => ({ [선참]: 25 }) })
    await 선참25에서28(view)

    // 지출 체크는 보관을 켰을 때만 선다.
    expect(view.queryByTestId('spend-sheet-hexa-storage-as-spend')).toBeNull()
    await 아이디로누르기(view, 'spend-sheet-hexa-use-storage')

    expect(loadHexaStorages).toHaveBeenCalledWith('ocid-ren', '2026-08-23', undefined)
    expect(view.getByTestId('spend-sheet-hexa-storage-taken')).toHaveTextContent('220개')
    expect(view.getByTestId('spend-sheet-hexa-fragment-count')).toHaveTextContent('80')
    expect(view.getByTestId('spend-sheet-hexa-fragment-original')).toHaveTextContent('345')
    expect(view.getByTestId('spend-sheet-hexa-storage-as-spend')).toBeTruthy()

    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('5억 7600만')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 576_000_000,
      hexa: {
        fragmentCount: 345,
        untradableFragmentCount: 45,
        fragmentPrice: 7_200_000,
        useStorage: true,
        storageAsSpend: false,
        storageUses: [
          { ocid: 'ocid-ren', fragments: 120 },
          { ocid: 'ocid-alt', fragments: 100 },
        ],
      },
    })
  })

  it('메이플 ID · 월드의 기타 조각이 있으면 먼저 가져오고, 모자란 만큼만 캐릭터의 사냥 조각에서 가져와 저장한다', async () => {
    const onSave = jest.fn()
    const loadHexaStorages = jest.fn(async () => ({
      other: { accountId: 'maple-a', worldKey: 'scania', stored: 200 },
      hunts: [{ ocid: 'ocid-ren', stored: 120 }],
    }))
    const view = await 열기({ onSave, loadHexaStorages, loadRememberedLevels: async () => ({ [선참]: 25 }) })
    await 선참25에서28(view)
    await 아이디로누르기(view, 'spend-sheet-hexa-use-storage')

    expect(view.getByTestId('spend-sheet-hexa-storage-taken')).toHaveTextContent('300개')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      hexa: {
        storageUses: [{ ocid: 'ocid-ren', fragments: 100 }],
        otherUse: { accountId: 'maple-a', worldKey: 'scania', fragments: 200 },
      },
    })
  })

  // 곱할 개수가 없는데 가격을 치게 하면 저장하려고 아무 값이나 넣게 된다.
  it('교환 불가와 보관이 필요 조각을 다 채우면 가격 입력이 꺼지고 0 메소로 저장하며, 지출 체크를 켜면 가격을 받는다', async () => {
    const onSave = jest.fn()
    const view = await 열기({
      onSave,
      loadHexaStorages: async () => ({ other: null, hunts: [{ ocid: 'ocid-ren', stored: 400 }] }),
      loadRememberedLevels: async () => ({ [선참]: 25 }),
    })
    await 선참25에서28(view)
    await 아이디로누르기(view, 'spend-sheet-hexa-use-storage')

    expect(view.getByTestId('spend-sheet-hexa-fragment-count')).toHaveTextContent('0')
    expect(꺼짐(view, 'spend-sheet-hexa-price')).toBe(true)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)

    await 아이디로누르기(view, 'spend-sheet-hexa-storage-as-spend')
    expect(꺼짐(view, 'spend-sheet-hexa-price')).toBe(false)
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')
    // 지출 체크를 켜도 필요 조각 칸은 보관 몫을 뺀 수다. 금액만 보관 몫을 넣는다.
    expect(view.getByTestId('spend-sheet-hexa-fragment-count')).toHaveTextContent('0')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('21억 6천만')

    await 아이디로누르기(view, 'spend-sheet-hexa-storage-as-spend')
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      mesoAmount: 0,
      hexa: { fragmentPrice: null, useStorage: true, storageAsSpend: false, storageUses: [{ ocid: 'ocid-ren', fragments: 300 }] },
    })
  })

  // 못 읽은 캐릭터를 건너뛰면 차례가 뒤 캐릭터로 밀려 다른 보관이 빠진다.
  it('보관을 못 읽으면 보관을 켰을 때 개수가 - 이고 저장이 꺼진다', async () => {
    const view = await 열기({ loadHexaStorages: async () => null, loadRememberedLevels: async () => ({ [선참]: 25 }) })
    await 선참25에서28(view)
    await 카드칸에치기(view, 'spend-sheet-hexa-price', '7200000')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)

    await 아이디로누르기(view, 'spend-sheet-hexa-use-storage')
    expect(view.getByTestId('spend-sheet-hexa-storage-taken')).toHaveTextContent('-')
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('새 폼은 직전에 새 헥사 기록을 저장한 때의 두 체크로 연다', async () => {
    const view = await 열기({ hexaStorageChecks: { useStorage: true, storageAsSpend: true } })
    await 렌고르기(view)

    expect(view.getByTestId('spend-sheet-hexa-use-storage').props.accessibilityState?.checked).toBe(true)
    expect(view.getByTestId('spend-sheet-hexa-storage-as-spend').props.accessibilityState?.checked).toBe(true)
  })

  it('수정은 기억이 아니라 그 기록에 저장한 체크로 열고, 그 기록의 몫을 뺀 보관으로 다시 나눈다', async () => {
    const 기록: SpendRecord = {
      id: 'spd-hexa-storage',
      ocid: 'ocid-ren',
      spentOn: '2026-08-23',
      category: 'hexa_matrix',
      item: null,
      itemKey: 선참,
      formItemKeys: null,
      itemKind: null,
      levelFrom: 25,
      levelTo: 28,
      quantity: null,
      mesoAmount: 0,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: {
        fragmentCount: 345,
        untradableFragmentCount: 45,
        fragmentPrice: null,
        activation: null,
        useStorage: true,
        storageAsSpend: false,
        storageUses: [{ ocid: 'ocid-ren', fragments: 300 }],
      },
      recordedAt: '2026-08-23T01:00:00.000Z',
    }
    const loadHexaStorages = jest.fn(async () => ({ other: null, hunts: [{ ocid: 'ocid-ren', stored: 300 }] }))
    const view = await 그리기({
      characters: 렌,
      editing: 기록,
      onDelete: jest.fn(),
      loadHexaStorages,
      hexaStorageChecks: { useStorage: false, storageAsSpend: true },
    })

    expect(view.getByTestId('spend-sheet-hexa-use-storage').props.accessibilityState?.checked).toBe(true)
    expect(view.getByTestId('spend-sheet-hexa-storage-as-spend').props.accessibilityState?.checked).toBe(false)
    expect(loadHexaStorages).toHaveBeenCalledWith('ocid-ren', '2026-08-23', 'spd-hexa-storage')
  })

  it('수정으로 열면 헥사 스탯의 강화 조각을 필요 조각에서 활성화 몫을 빼 되살린다', async () => {
    const 기록: SpendRecord = {
      id: 'spd-hexa',
      ocid: 'ocid-ren',
      spentOn: '2026-08-23',
      category: 'hexa_matrix',
      item: '헥사 스탯 Ⅱ',
      itemKey: 'hexa_stat_2',
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: null,
      mesoAmount: 2_448_000_000,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: { fragmentCount: 340, untradableFragmentCount: 0, fragmentPrice: 7_200_000, activation: true, useStorage: false, storageAsSpend: false, storageUses: [] },
      recordedAt: '2026-08-23T01:00:00.000Z',
    }
    const view = await 그리기({ characters: 렌, editing: 기록, onDelete: jest.fn() })

    expect(줄글자(view, 'spend-sheet-hexa-enhance')).toBe('140')
    expect(view.getByTestId('spend-sheet-hexa-activation').props.accessibilityState?.checked).toBe(true)
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('24억 4800만')
  })
})

/**
 * 버프는 보스 버프 · 사냥 버프 두 묶음이다(사용자 제공 2026-10-02). 경매장 값인 항목은 카탈로그에 가격이
 * 없어 적을 때 개당 가격을 치고, 금액은 개당 가격 × 수량이다.
 */
describe('가격을 치는 버프', () => {
  function 보스킬러비약기록(overrides: Partial<SpendRecord> = {}): SpendRecord {
    return {
      id: 'spd-buff',
      ocid: null,
      spentOn: '2026-08-23',
      category: 'buff',
      item: '보스 킬러 비약',
      itemKey: 'boss_killer_potion',
      formItemKeys: null,
      itemKind: null,
      levelFrom: null,
      levelTo: null,
      quantity: 2,
      mesoAmount: 6_000_000,
      tariffMeso: null,
      pointAmount: null,
      pointPer100mMeso: null,
      mesoMarketFeePercent: null,
      cashAmount: null,
      hexa: null,
      recordedAt: '2026-08-23T01:00:00.000Z',
      ...overrides,
    }
  }

  it('VIP 버프는 50만 메소 고정이라 가격 칸이 없다', async () => {
    const view = await 그리기({}, '버프')
    expect(within(view.getByTestId('spend-tile-box-vip_buff_stat')).getByText('50만 메소')).toBeTruthy()

    await 누르기(view, 'VIP 버프 (능력치)')

    expect(view.queryByTestId('spend-sheet-unit-price')).toBeNull()
  })

  it('가격이 없는 항목은 타일에 가격 줄이 없고, 고르면 개당 가격 칸이 서며 비면 저장이 꺼진다', async () => {
    const view = await 그리기({}, '버프')
    expect(within(view.getByTestId('spend-tile-box-boss_killer_potion')).queryByText(/메소/)).toBeNull()

    await 누르기(view, '보스 킬러 비약')

    expect(view.getByTestId('spend-sheet-unit-price')).toBeTruthy()
    expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)
  })

  it('개당 가격 × 수량이 합계이고 그대로 저장된다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, '버프')
    await 누르기(view, '보스 킬러 비약')

    await 카드칸에치기(view, 'spend-sheet-unit-price', '3000000')
    await 카드칸에치기(view, 'spend-sheet-quantity', '2')

    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('600만')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')
    expect(onSave.mock.calls[0][0]).toMatchObject({
      category: 'buff',
      item: '보스 킬러 비약',
      itemKey: 'boss_killer_potion',
      quantity: 2,
      mesoAmount: 6_000_000,
      pointAmount: null,
    })
  })

  it('수정으로 열면 총액 ÷ 수량으로 개당 가격을 되짚는다', async () => {
    const view = await 그리기({ editing: 보스킬러비약기록(), onDelete: jest.fn() })

    expect(줄글자(view, 'spend-sheet-unit-price')).toBe('3,000,000')
    expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('600만')
  })

  it('향상된 10단계 물약은 타일 하나에서 능력치를 고른다', async () => {
    const onSave = jest.fn()
    const view = await 그리기({ onSave }, '버프')
    await 누르기(view, '향상된 10단계 물약')

    await 누르기(view, '행운')
    await 카드칸에치기(view, 'spend-sheet-unit-price', '1000000')
    await 캐릭터고르기(view)
    await 누르기(view, '저장')

    expect(onSave.mock.calls[0][0]).toMatchObject({ itemKey: 'enhanced_10_luk_potion', mesoAmount: 1_000_000 })
  })
})

// ══ 주간 보스 수입 이전 · 메소마켓 환전 수수료 ═══════════════
//
// 두 분류는 시트만 있고 기록은 `기타` 로 저장한다. 서버 분류 표에 줄이 있어야 카드가 서서, 케이스마다 표에 두 줄을 더한다.

describe('주간 보스 수입 이전 · 메소마켓 환전 수수료 분류', () => {
  async function 새분류고르기(view: Rendered, key: 'boss_income_transfer' | 'meso_market_exchange'): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByTestId(`spend-sheet-category-${key}`))
    })
  }

  async function 고르기(view: Rendered, testID: string, value: string): Promise<void> {
    await act(async () => {
      fireEvent.press(view.getByTestId(`${testID}-open`))
    })
    await act(async () => {
      fireEvent.press(view.getByTestId(`${testID}-option-${value}`))
    })
  }

  describe('주간 보스 수입 이전', () => {
    it('받는 캐릭터 목록에서 보내는 캐릭터가 빠진다', async () => {
      const view = await 그리기({}, null)
      await 새분류고르기(view, 'boss_income_transfer')
      await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-transfer-receiver-open'))
      })

      expect(view.queryByTestId('spend-sheet-transfer-receiver-option-ocid-1')).toBeNull()
      expect(view.getByTestId('spend-sheet-transfer-receiver-option-ocid-2')).toBeTruthy()
    })

    // 체크는 지금 금액이 그 주 결정석 몫이라는 표시다. 손으로 고치면 그 표시가 틀리게 된다.
    it('체크 박스가 그 주 결정석 몫을 채우고, 금액을 고치면 꺼진다', async () => {
      const loadWeekCrystalMeso = jest.fn(async () => 3_600_000_000)
      const view = await 그리기({ loadWeekCrystalMeso }, null)
      await 새분류고르기(view, 'boss_income_transfer')
      await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-transfer-week'))
      })

      expect(loadWeekCrystalMeso).toHaveBeenCalledWith('ocid-1', '2026-08-23', expect.any(Function))
      expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('3,600,000,000')
      expect(view.getByTestId('spend-sheet-transfer-week').props.accessibilityState?.checked).toBe(true)

      await 카드칸에치기(view, 'spend-sheet-transfer-amount', '1000000000')

      expect(view.getByTestId('spend-sheet-transfer-week').props.accessibilityState?.checked).toBe(false)
      expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('1,000,000,000')
    })

    // 앞서 채운 금액이 남으면 그 주의 몫이 아닌 금액으로 저장된다.
    it('그 주의 기록을 서버에서 받지 못하면 금액을 비우고 토스트로 말한다', async () => {
      const showError = jest.spyOn(useToastStore.getState(), 'showError').mockImplementation(() => undefined)
      const loadWeekCrystalMeso = jest.fn(async (ocid: string) => {
        if (ocid === 'ocid-2') throw new Error('받지 못했다')
        return 3_600_000_000
      })
      const 기억 = { 'ocid-2': { receiverOcid: 'ocid-1', feeAuto: true, feePercent: null, fillsWeek: true } }
      const view = await 그리기({ loadWeekCrystalMeso, lastBossIncomeTransfers: 기억 }, null)
      await 새분류고르기(view, 'boss_income_transfer')
      await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')
      await act(async () => {
        fireEvent.press(view.getByTestId('spend-sheet-transfer-week'))
      })
      expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('3,600,000,000')

      await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-2')

      expect(줄글자(view, 'spend-sheet-transfer-amount')).not.toContain('3,600,000,000')
      expect(showError).toHaveBeenCalledWith('기록을 불러오지 못했습니다')
      showError.mockRestore()
    })

    it('큰 숫자는 받는 캐릭터 요율의 수수료이고, 보내는 캐릭터의 기타 지출과 시트 입력으로 저장한다', async () => {
      const onSave = jest.fn()
      const view = await 그리기({ onSave }, null)
      await 새분류고르기(view, 'boss_income_transfer')
      await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')
      await 고르기(view, 'spend-sheet-transfer-receiver', 'ocid-2')
      await 카드칸에치기(view, 'spend-sheet-transfer-amount', '3600000000')
      const 수수료줄 = within(view.getByTestId('spend-sheet-fee'))
      await act(async () => {
        fireEvent.press(수수료줄.getByLabelText('자동'))
      })
      await act(async () => {
        fireEvent.press(수수료줄.getByLabelText('3%'))
      })

      expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('1억 800만')

      await 누르기(view, '저장')

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          ocid: 'ocid-1',
          category: 'etc',
          item: '주간 보스 수입 이전',
          mesoAmount: 108_000_000,
          transfer: { receiverOcid: 'ocid-2', transferMeso: 3_600_000_000, feePercent: 3, feeAuto: false },
        }),
        { transferFillsWeek: false },
      )
    })

    it('기록을 고치면 이 시트로 열리고 체크는 꺼져 있다', async () => {
      const editing: SpendRecord = {
        id: 'x',
        ocid: 'ocid-1',
        spentOn: '2026-08-23',
        category: 'etc',
        item: '주간 보스 수입 이전',
        itemKey: null,
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: 1,
        mesoAmount: 108_000_000,
        tariffMeso: null,
        pointAmount: null,
        pointPer100mMeso: null,
        mesoMarketFeePercent: null,
        cashAmount: null,
        hexa: null,
        recordedAt: '2026-08-23T00:00:00.000Z',
        transfer: { receiverOcid: 'ocid-2', transferMeso: 3_600_000_000, feePercent: 3, feeAuto: false },
      }
      const view = await 그리기({ editing, onDelete: jest.fn() })

      expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('주간 보스 수입 이전')
      expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('3,600,000,000')
      expect(view.getByTestId('spend-sheet-transfer-week').props.accessibilityState?.checked).toBe(false)
    })

    /**
     * 새 기록은 보내는 캐릭터를 고르면 그 캐릭터로 마지막에 적은 받는 캐릭터 · 수수료 · 체크가 선다. 매주 같은 두 캐릭터
     * 사이에서 같은 방식으로 옮기기 때문이다.
     */
    describe('마지막 입력', () => {
      const 기억 = { 'ocid-1': { receiverOcid: 'ocid-2', feeAuto: false, feePercent: 5, fillsWeek: true } } as const

      function 체크(view: Rendered): boolean | undefined {
        return view.getByTestId('spend-sheet-transfer-week').props.accessibilityState?.checked
      }

      function 자동(view: Rendered): boolean | undefined {
        return within(view.getByTestId('spend-sheet-fee')).getByLabelText('자동').props.accessibilityState?.checked
      }

      it('보내는 캐릭터를 고르면 기억한 받는 캐릭터 · 수수료 · 체크가 서고, 옮길 메소가 차며, 저장이 체크를 함께 넘긴다', async () => {
        const onSave = jest.fn()
        const loadWeekCrystalMeso = jest.fn(async () => 3_600_000_000)
        const view = await 그리기({ onSave, loadWeekCrystalMeso, lastBossIncomeTransfers: 기억 }, null)
        await 새분류고르기(view, 'boss_income_transfer')

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

        expect(view.getByTestId('spend-sheet-transfer-receiver-value')).toHaveTextContent('아델')
        expect(자동(view)).toBe(false)
        expect(within(view.getByTestId('spend-sheet-fee')).getByLabelText('5%').props.accessibilityState?.selected).toBe(true)
        expect(체크(view)).toBe(true)
        expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('3,600,000,000')

        await 누르기(view, '저장')

        expect(onSave).toHaveBeenCalledWith(
          expect.objectContaining({
            transfer: { receiverOcid: 'ocid-2', transferMeso: 3_600_000_000, feePercent: 5, feeAuto: false },
          }),
          { transferFillsWeek: true },
        )
      })

      // 체크로 채운 금액은 앞 캐릭터의 결정석 몫이다. 남기면 다른 캐릭터의 금액으로 저장된다.
      it('바꾼 캐릭터의 기억이 없으면 처음 상태로 돌아가고, 켜져 있던 체크가 꺼지면 옮길 메소도 빈다', async () => {
        const view = await 그리기({ loadWeekCrystalMeso: async () => 3_600_000_000, lastBossIncomeTransfers: 기억 }, null)
        await 새분류고르기(view, 'boss_income_transfer')
        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-2')

        expect(view.getByTestId('spend-sheet-transfer-receiver-value')).toHaveTextContent('캐릭터 선택')
        expect(자동(view)).toBe(true)
        expect(체크(view)).toBe(false)
        // 빈 금액 칸에는 자리표시자 `0` 이 선다.
        expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('0')
      })

      // 지우면 사용자가 방금 고른 값을 다시 골라야 한다.
      it('빈 칸에서 처음 고른 보내는 캐릭터의 기억이 없으면 먼저 고른 받는 캐릭터 · 수수료가 남는다', async () => {
        const view = await 그리기({ lastBossIncomeTransfers: 기억 }, null)
        await 새분류고르기(view, 'boss_income_transfer')
        await 고르기(view, 'spend-sheet-transfer-receiver', 'ocid-1')
        const 수수료줄 = within(view.getByTestId('spend-sheet-fee'))
        await act(async () => {
          fireEvent.press(수수료줄.getByLabelText('자동'))
        })
        await act(async () => {
          fireEvent.press(수수료줄.getByLabelText('3%'))
        })

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-2')

        expect(view.getByTestId('spend-sheet-transfer-receiver-value')).toHaveTextContent('루디')
        expect(자동(view)).toBe(false)
        expect(within(view.getByTestId('spend-sheet-fee')).getByLabelText('3%').props.accessibilityState?.selected).toBe(true)
      })

      // 체크가 꺼져 있던 금액은 사용자가 친 값이다.
      it('체크가 꺼져 있던 금액은 캐릭터를 바꿔도 그대로다', async () => {
        const 체크없음 = { 'ocid-1': { ...기억['ocid-1'], fillsWeek: false } }
        const view = await 그리기({ lastBossIncomeTransfers: 체크없음 }, null)
        await 새분류고르기(view, 'boss_income_transfer')
        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-2')
        await 카드칸에치기(view, 'spend-sheet-transfer-amount', '1000000000')

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

        expect(view.getByTestId('spend-sheet-transfer-receiver-value')).toHaveTextContent('아델')
        expect(체크(view)).toBe(false)
        expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('1,000,000,000')
      })

      it('기억한 받는 캐릭터가 목록에 없으면 빈 칸이다', async () => {
        const view = await 그리기({ lastBossIncomeTransfers: { 'ocid-1': { ...기억['ocid-1'], receiverOcid: 'ocid-gone' } } }, null)
        await 새분류고르기(view, 'boss_income_transfer')

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

        expect(view.getByTestId('spend-sheet-transfer-receiver-value')).toHaveTextContent('캐릭터 선택')
      })

      // 수정은 그 기록을 고치는 일이다. 다른 기록의 수수료 · 체크로 덮으면 고치지 않은 칸이 바뀐다.
      it('수정 시트는 보내는 캐릭터를 바꿔도 기억으로 채우지 않는다', async () => {
        const loadWeekCrystalMeso = jest.fn(async () => 3_600_000_000)
        const editing: SpendRecord = {
          id: 'x',
          ocid: 'ocid-2',
          spentOn: '2026-08-23',
          category: 'etc',
          item: '주간 보스 수입 이전',
          itemKey: null,
          formItemKeys: null,
          itemKind: null,
          levelFrom: null,
          levelTo: null,
          quantity: 1,
          mesoAmount: 30_000_000,
          tariffMeso: null,
          pointAmount: null,
          pointPer100mMeso: null,
          mesoMarketFeePercent: null,
          cashAmount: null,
          hexa: null,
          recordedAt: '2026-08-23T00:00:00.000Z',
          transfer: { receiverOcid: 'ocid-1', transferMeso: 1_000_000_000, feePercent: 3, feeAuto: false },
        }
        const view = await 그리기({ editing, onDelete: jest.fn(), loadWeekCrystalMeso, lastBossIncomeTransfers: 기억 })

        await 고르기(view, 'spend-sheet-transfer-sender', 'ocid-1')

        expect(within(view.getByTestId('spend-sheet-fee')).getByLabelText('3%').props.accessibilityState?.selected).toBe(true)
        expect(체크(view)).toBe(false)
        expect(loadWeekCrystalMeso).not.toHaveBeenCalled()
        expect(줄글자(view, 'spend-sheet-transfer-amount')).toBe('1,000,000,000')
      })
    })
  })

  describe('메소마켓 환전 수수료', () => {
    const 메이플ID = [{ accountId: 'maple-1', label: '메이플ID-da9b2f21' }]

    it('판매만 쳐도 저장되고, 큰 숫자 위에 지출이 서며 메이플 ID 의 기타 지출로 저장한다', async () => {
      const onSave = jest.fn()
      const view = await 그리기({ onSave, accounts: 메이플ID, lastPointRate: 2_116 }, null)
      await 새분류고르기(view, 'meso_market_exchange')
      await 고르기(view, 'spend-sheet-exchange-account', 'maple-1')
      await 카드칸에치기(view, 'spend-sheet-exchange-sold', '5')

      expect(줄글자(view, 'spend-sheet-exchange-sold')).toBe('500,000,000')
      expect(view.getByTestId('spend-sheet-exchange-record')).toHaveTextContent('지출')
      expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('496만 2193')

      await 누르기(view, '저장')

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          ocid: null,
          accountId: 'maple-1',
          category: 'etc',
          mesoAmount: 4_962_193,
          exchange: { soldMeso: 500_000_000, sellPointPer100mMeso: 2_116, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 1 },
        }),
      )
    })

    it('구매 메소를 치면 구매 월드 시세가 차야 저장되고, 수익이면 수입이 선다', async () => {
      const view = await 그리기({ accounts: 메이플ID, lastPointRate: 2_116 }, null)
      await 새분류고르기(view, 'meso_market_exchange')
      await 고르기(view, 'spend-sheet-exchange-account', 'maple-1')
      await 카드칸에치기(view, 'spend-sheet-exchange-sold', '5')
      await 카드칸에치기(view, 'spend-sheet-exchange-bought', '5')

      expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(true)

      await 카드칸에치기(view, 'spend-sheet-exchange-buy-rate', '2000')

      expect(view.getByLabelText('저장').props.accessibilityState?.disabled).toBe(false)
      expect(view.getByTestId('spend-sheet-exchange-record')).toHaveTextContent('수입')
      expect(view.getByTestId('spend-sheet-amount')).toHaveTextContent('2244만 8015')
    })

    it('판매만 적은 기록을 고치면 이 시트로 열려 구매를 더할 수 있다', async () => {
      const editing: SpendRecord = {
        id: 'x',
        ocid: null,
        accountId: 'maple-1',
        spentOn: '2026-08-23',
        category: 'etc',
        item: '메소마켓 환전 수수료',
        itemKey: null,
        formItemKeys: null,
        itemKind: null,
        levelFrom: null,
        levelTo: null,
        quantity: 1,
        mesoAmount: 4_962_193,
        tariffMeso: null,
        pointAmount: null,
        pointPer100mMeso: null,
        mesoMarketFeePercent: null,
        cashAmount: null,
        hexa: null,
        recordedAt: '2026-08-23T00:00:00.000Z',
        exchange: { soldMeso: 500_000_000, sellPointPer100mMeso: 2_116, boughtMeso: null, buyPointPer100mMeso: null, mesoMarketFeePercent: 1 },
      }
      const onSave = jest.fn()
      const view = await 그리기({ editing, onSave, onDelete: jest.fn(), accounts: 메이플ID })

      expect(view.getByTestId('spend-sheet-title')).toHaveTextContent('메소마켓 환전 수수료')
      expect(줄글자(view, 'spend-sheet-exchange-sold')).toBe('500,000,000')

      await 카드칸에치기(view, 'spend-sheet-exchange-bought', '4')
      await 카드칸에치기(view, 'spend-sheet-exchange-buy-rate', '2200')
      await 누르기(view, '수정')

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          mesoAmount: 20_841_210,
          exchange: expect.objectContaining({ boughtMeso: 400_000_000, buyPointPer100mMeso: 2_200 }),
        }),
      )
    })
  })
})
