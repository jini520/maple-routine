// 보스 수익의 캐릭터 카드. 화면 자체의 케이스는 `BossProfitScreen.test.tsx` 가 갖는다.
//
// 이 파일이 보지 않는 것 넷. **RN 에 자리가 없는** 것들이라 빠뜨린 것이 아니다.
//
// ① `sticky` · `overflow-clip` · `z-[5]` 같은 **클래스 문자열 회귀 가드**. 중첩 sticky 가 없어
//    그 클래스들이 존재하지 않는다. 대신 머리와 본문을 한 셸(`character-card-shell`)이 감싸는지를 본다.
// ② **배지 sticky 레일**(`h-0` + `top`). 레일이 sticky 와 함께 사라졌다. 고가 드롭 표시는 지금
//    카드 머리 오른쪽 열의 아이템 그림이다.
// ③ **stuck 헤더 하단 페이드**. 지나가는 콘텐츠가 없어 덮을 대상이 없다.
// ④ **스크롤로 팝오버 닫기**. 이 팝오버는 별도 창의 공용 팝오버라 화면을 덮고, 바깥을 누르면
//    닫힌다(스크롤로 닫을 이유가 사라졌다).
import { act, fireEvent, within } from '@testing-library/react-native'

import { bossesInSection } from '@maple-routine/core/lib/boss/bosses'
import { clearCountUpMemory } from '../../../hooks/useCountUp'
import itemsData from '@maple-routine/core/__fixtures__/game-data/items.json'
import { WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { AURORA_TEXT } from '@maple-routine/tokens/aurora'
import { 기본테마 } from '../../../components/__tests__/render-atom'
import { dropRowKey } from '@maple-routine/core/features/boss-profit/store'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { CharacterAccordion } from '../CharacterAccordion'
import { buildCharacterGroups } from '@maple-routine/core/features/boss-profit/character-groups'
import { 다른주간보스, 월간보스, PERIOD, renderProfit, 보스행, 주간보스, 주차소계, 컨텍스트값, 주간보스이름 } from './harness'

// 모션 줄이기는 분기로만 관측된다(`components/__tests__/reduced-motion.ts`).
// 직접 완료를 연 보스는 쿼리 캐시에서 온다. 이 테스트는 프로바이더 없이 그리므로 값만 돌려준다.
jest.mock('@maple-routine/core/features/manual-completion/query', () => ({ useManualCompletionBosses: jest.fn(() => null) }))
jest.mock('react-native-reanimated', () =>
  // 팩토리는 import 위로 끌어올려져 **밖의 값을 참조할 수 없다**. `require` 로만 된다.
  require('../../../components/__tests__/reduced-motion').reanimatedWithReducedMotion(),
)
import { mockReducedMotion } from '../../../components/__tests__/reduced-motion'

const 고가아이템 = itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key

function 드롭(overrides: Partial<RecordedDrop> = {}): RecordedDrop {
  return { itemKey: 'other_ring', itemName: '기타', ...overrides } as RecordedDrop
}

function 그룹(rows = [보스행()], subtotals: ReturnType<typeof 주차소계>[] = []) {
  return buildCharacterGroups(rows, subtotals)[0]
}

beforeEach(() => {
  clearCountUpMemory()
})

// `useCountUp` 은 직전에 그린 값을 **모듈 수준 Map** 에 기억한다. 케이스
// 사이에 비우지 않으면 다음 렌더가 옛 값에서 굴러간다(`AccordionBody` 테스트와 같은 자리).
beforeEach(() => {
  clearCountUpMemory()
})

afterEach(() => {
  mockReducedMotion(false)
})

describe('펼침 (#27)', () => {
  it('기본은 접힘이라 보스 행이 안 보인다. 펼칠 수 있다는 셰브런이 선다', async () => {
    const { queryByText, getByTestId } = await renderProfit(<CharacterAccordion group={그룹()} />)

    expect(queryByText(주간보스이름)).toBeNull()
    expect(getByTestId('accordion-chevron')).toBeTruthy()
  })

  it('헤더를 누르면 펼쳐지고 다시 누르면 접힌다', async () => {
    const { getByText, queryByText, getByRole } = await renderProfit(<CharacterAccordion group={그룹()} />)

    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: false }))
    })
    expect(getByText(주간보스이름)).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: true }))
    })
    expect(queryByText(주간보스이름)).toBeNull()
  })

  // 월간 보스 상세는 주간 탭의 그 캐릭터 목록 맨 위로 갔다(사용자 지정). 이 탭에는 주차별
  // 합계만 남는다. 행은 그룹에 실려 오지만(아바타 진행 링이 센다) 그리지 않는다.
  it('월간 탭은 주차별 합계만 그린다', async () => {
    const group = 그룹([보스행({ bossKey: 월간보스, cycle: 'monthly' })], [주차소계()])
    const { getByText, queryByTestId, getByRole } = await renderProfit(<CharacterAccordion group={group} />, 컨텍스트값({ tab: 'monthly' }))

    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: false }))
    })

    expect(getByText('주차별 합계')).toBeTruthy()
    expect(queryByTestId('boss-profit-boss-row')).toBeNull()
  })
})

describe('처치 진행 링', () => {
  it('주간 탭은 한도(12)를 분모로 삼는다. 리터럴이 아니라 참조 데이터에서 온다', async () => {
    const group = 그룹([보스행(), 보스행({ bossKey: 다른주간보스 })])
    const { getByLabelText } = await renderProfit(<CharacterAccordion group={group} />)

    expect(getByLabelText(`주간 보스 처치 2 / ${WEEKLY_BOSS_CLEAR_LIMIT}`)).toBeTruthy()
  })

  it('월간 탭은 월간 보스 종류 수를 분모로 삼는다. 주간 처치 수를 끌어오지 않는다', async () => {
    const group = 그룹([보스행({ bossKey: 월간보스, cycle: 'monthly' })])
    const { getByLabelText } = await renderProfit(<CharacterAccordion group={group} />, 컨텍스트값({ tab: 'monthly' }))

    expect(getByLabelText(`월간 보스 처치 1 / ${bossesInSection('monthly').length}`)).toBeTruthy()
  })
})

describe('고가 드롭 강조', () => {
  const 고가드롭 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [드롭({ itemKey: 고가아이템, itemName: 고가아이템 })] }
  const 평범한드롭 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [드롭()] }

  it('고가 아이템을 먹으면 홀로그램 빛과 아이템 표시가 붙고, 테두리는 없다', async () => {
    const { getByTestId, getByLabelText, queryByTestId } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 고가드롭 }),
    )

    expect(getByTestId('character-card-sheen')).toBeTruthy()
    expect(getByLabelText('고가 드롭')).toBeTruthy()
    expect(queryByTestId('valuable-drop-card-ring')).toBeNull()
  })

  it('고가가 아닌 드롭만 있으면 강조가 하나도 안 붙는다', async () => {
    const { queryByTestId, queryByLabelText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 평범한드롭 }),
    )

    expect(queryByTestId('character-card-sheen')).toBeNull()
    expect(queryByLabelText('고가 드롭')).toBeNull()
  })

  // 카드 겉면은 그 안에 무엇이 있는지에 대한 주장이다. 미완료 행은 금액 자리에 `미완료` 를
  // 세우므로, 같은 드롭이 카드를 빛나게 하면 펼쳐 봐도 없는 것을 겉면에서 주장하게 된다.
  it('미완료 행의 고가 드롭이면 빛도 표시도 안 붙는다', async () => {
    const { queryByTestId, queryByLabelText } = await renderProfit(
      <CharacterAccordion group={그룹([보스행({ isComplete: false, payoutMeso: null })])} />,
      컨텍스트값({ dropsByRowKey: 고가드롭 }),
    )

    expect(queryByTestId('character-card-sheen')).toBeNull()
    expect(queryByLabelText('고가 드롭')).toBeNull()
  })

  it('펼치면 빛이 머리만이 아니라 본문까지 카드 전체를 덮는다', async () => {
    const { getByTestId, getByRole } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 고가드롭 }),
    )

    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: false }))
    })

    // 카드의 빛은 머리가 아니라 본문을 함께 감싸는 셸에 붙는다.
    const shell = within(getByTestId('character-card-shell'))
    expect(shell.getByTestId('character-card-sheen')).toBeTruthy()
    expect(shell.getByTestId('accordion-body')).toBeTruthy()
  })

  it('고가 드롭이 있으면 금액을 오로라 글자로 칠한다', async () => {
    const valuable = await renderProfit(<CharacterAccordion group={그룹()} />, 컨텍스트값({ dropsByRowKey: 고가드롭 }))
    expect(valuable.getByTestId('character-amount-aurora')).toBeTruthy()

    const plain = await renderProfit(<CharacterAccordion group={그룹()} />, 컨텍스트값({ dropsByRowKey: 평범한드롭 }))
    expect(plain.queryByTestId('character-amount-aurora')).toBeNull()
  })

  // 원인 배지와 아이템 그림이 금액 위 같은 칸에 선다. 실패를 말하는 카드가 빛나면 앞뒤가 안 맞는다.
  it.each(['failed', 'unavailable'] as const)('%s 배지가 서면 드롭이 있어도 강조가 모두 빠진다', async (issue) => {
    const view = await renderProfit(
      <CharacterAccordion group={그룹()} issue={issue} />,
      컨텍스트값({ dropsByRowKey: 고가드롭 }),
    )

    expect(view.getByTestId('character-issue-badge')).toBeTruthy()
    expect(view.queryByTestId('character-card-sheen')).toBeNull()
    expect(view.queryByLabelText('고가 드롭')).toBeNull()
    expect(view.queryByTestId('character-amount-aurora')).toBeNull()
  })

  // 금액을 말할 수 없다는 카드가 빛나도 앞뒤가 안 맞는다.
  it('금액 칸에 `조회 불가` 알약이 서도 강조가 빠진다', async () => {
    const view = await renderProfit(
      <CharacterAccordion group={그룹([보스행({ isComplete: true, payoutMeso: 0 })])} issue="unavailable" />,
      컨텍스트값({ dropsByRowKey: 고가드롭 }),
    )

    expect(view.getByTestId('character-issue-amount')).toBeTruthy()
    expect(view.queryByTestId('character-card-sheen')).toBeNull()
    expect(view.queryByLabelText('고가 드롭')).toBeNull()
  })

  // 월간의 조회 불가는 주차 줄이 말하므로 머리에 배지가 없다. 끌 까닭도 없다.
  it('월간 탭의 조회 불가 카드는 배지가 없어 강조가 남는다', async () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 4_000_000 })
    const view = await renderProfit(
      <CharacterAccordion group={그룹([월간행])} issue="unavailable" />,
      컨텍스트값({
        tab: 'monthly',
        dropsByRowKey: {
          [dropRowKey(월간행.ocid, 월간행.bossKey, 월간행.difficulty, 월간행.periodKey)]: [
            드롭({ itemKey: 고가아이템, itemName: 고가아이템 }),
          ],
        },
      }),
    )

    expect(view.queryByTestId('character-issue-badge')).toBeNull()
    expect(view.getByTestId('character-card-sheen')).toBeTruthy()
  })
})

describe('아이템 수입', () => {
  const 값매긴드롭 = {
    [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [
      드롭({ priceState: 'entered', priceMeso: 1_000_000_000, priceShare: 1 }),
    ],
  }

  it('값을 매긴 아이템이 있으면 금액이 버튼이 되고 잉크가 갈린다', async () => {
    const { getByLabelText, getByTestId, queryByText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 값매긴드롭 }),
    )

    expect(getByLabelText('지내우시 아이템 수입 확인')).toBeTruthy()
    expect(getByTestId('item-revenue-mark')).toBeTruthy()
    expect(queryByText(/^아이템 \+/)).toBeNull()
  })

  // 아래 화살표와 금액은 한 버튼이다. 금액만 오로라이고 화살표가 테마색이면 한 버튼이 두 색으로 갈려 보인다.
  it('고가 드롭 카드는 화살표를 오로라 그라디언트의 첫 색으로 칠하고, 아니면 테마 잉크로 둔다', async () => {
    const 값매긴고가드롭 = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [
        드롭({ itemKey: 고가아이템, itemName: 고가아이템, priceState: 'entered', priceMeso: 1_000_000_000, priceShare: 1 }),
      ],
    }
    const 화살표색 = (view: Awaited<ReturnType<typeof renderProfit>>): unknown =>
      (view.getByTestId('item-revenue-mark', { includeHiddenElements: true }).children[0] as { props: { stroke?: unknown } }).props.stroke

    const valuable = await renderProfit(<CharacterAccordion group={그룹()} />, 컨텍스트값({ dropsByRowKey: 값매긴고가드롭 }))
    expect(화살표색(valuable)).toBe(AURORA_TEXT[기본테마.mode][0])

    const plain = await renderProfit(<CharacterAccordion group={그룹()} />, 컨텍스트값({ dropsByRowKey: 값매긴드롭 }))
    expect(화살표색(plain)).toBe(기본테마.primaryInk)
  })

  it('값을 안 매긴 드롭만 있으면 칩이 없다. 미입력은 0원이 아니다', async () => {
    const 미입력 = { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [드롭()] }
    const { queryByLabelText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 미입력 }),
    )

    expect(queryByLabelText('지내우시 아이템 수입 확인')).toBeNull()
  })

  it('`priceMeso` 는 있는데 `priceState` 가 없으면 여전히 칩이 없다. 여기가 값이 새는 자리다', async () => {
    const 상태없음 = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [드롭({ priceMeso: 9_000_000_000 })],
    }
    const { queryByLabelText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 상태없음 }),
    )

    expect(queryByLabelText('지내우시 아이템 수입 확인')).toBeNull()
  })

  it('스킵한 아이템은 칩을 만들지 않는다', async () => {
    const 스킵 = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [
        드롭({ priceState: 'excluded', priceMeso: 5_000_000_000 }),
      ],
    }
    const { queryByLabelText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 스킵 }),
    )

    expect(queryByLabelText('지내우시 아이템 수입 확인')).toBeNull()
  })

  it('칩을 눌러도 아코디언이 펼쳐지지 않는다. 내역 상자만 뜬다', async () => {
    const { getByLabelText, getByTestId, queryByText } = await renderProfit(
      <CharacterAccordion group={그룹()} />,
      컨텍스트값({ dropsByRowKey: 값매긴드롭 }),
    )

    await act(async () => {
      fireEvent.press(getByLabelText('지내우시 아이템 수입 확인'))
    })

    expect(getByTestId('item-revenue-popover')).toBeTruthy()
    expect(queryByText(주간보스이름)).toBeNull()
  })
})

describe('카드 수입 내역 상자', () => {
  function 값매김(itemName: string, priceMeso: number): RecordedDrop {
    return 드롭({ itemKey: null, itemName, priceState: 'entered', priceMeso, priceShare: 1 })
  }

  async function 상자열기(
    group: ReturnType<typeof 그룹>,
    context: ReturnType<typeof 컨텍스트값>,
  ): Promise<ReturnType<typeof renderProfit>> {
    const view = await renderProfit(<CharacterAccordion group={group} />, context)
    await act(async () => {
      fireEvent.press(view.getByLabelText('지내우시 아이템 수입 확인'))
    })
    return view
  }

  it('주간 탭은 비싼 순 상위 5건과 나머지 한 줄이다', async () => {
    const drops = {
      [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [1, 2, 3, 4, 5, 6, 7].map((n) =>
        값매김(`아이템${n}`, n * n * 100_000_000),
      ),
    }
    const view = await 상자열기(그룹(), 컨텍스트값({ dropsByRowKey: drops }))

    expect(view.getByText('아이템7')).toBeTruthy()
    expect(view.getByText('아이템3')).toBeTruthy()
    expect(view.queryByText('아이템2')).toBeNull()
    // 순위 밖 둘(1억 · 4억)의 몫 합.
    expect(view.getByText('외 2건')).toBeTruthy()
    expect(view.getByText('5.0억')).toBeTruthy()
  })

  // 주간 탭 카드에도 그 주에 선 월간 보스가 든다. 총 수익 상자와 같은 말을 해야 한다.
  it('주간 탭 카드도 월간 보스 결정석을 갈라 말한다', async () => {
    const group = 그룹([
      보스행({ payoutMeso: 6_000_000 }),
      보스행({ bossKey: 월간보스, cycle: 'monthly', payoutMeso: 4_000_000 }),
    ])
    const view = await 상자열기(
      group,
      컨텍스트값({
        dropsByRowKey: { [dropRowKey('ocid-1', 주간보스, 'hard', PERIOD)]: [값매김('아이템', 1_000_000)] },
      }),
    )

    expect(view.getByText('주간 결정석')).toBeTruthy()
    expect(view.getByText('6,000,000')).toBeTruthy()
    expect(view.getByText('월간 결정석')).toBeTruthy()
    expect(view.getByText('4,000,000')).toBeTruthy()
    expect(view.queryByText('결정석')).toBeNull()
  })

  // 월간 탭 카드는 주차 소계(주간 결정석)와 월간 보스 행을 함께 든다. 주간 몫은 총합에서 뺀
  // 나머지라, 소계에 뭉쳐 들어와 낱개로 못 펼치는 결정석도 주간 줄에 그대로 선다.
  it('월간 탭 카드는 주차 소계를 주간 결정석으로 둔다', async () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 4_000_000 })
    const group = 그룹(
      [월간행],
      [주차소계({ periodKey: '2026-08-06', totalMeso: 6_000_000, drops: [값매김('주간 아이템', 1_000_000)] })],
    )
    const view = await 상자열기(group, 컨텍스트값({ tab: 'monthly' }))

    // 소계 6,000,000 에서 아이템 1,000,000 을 뺀 5,000,000 이 주간 결정석이다.
    expect(view.getByText('주간 결정석')).toBeTruthy()
    expect(view.getByText('5,000,000')).toBeTruthy()
    expect(view.getByText('월간 결정석')).toBeTruthy()
    expect(view.getByText('4,000,000')).toBeTruthy()
    expect(view.getByText('10,000,000')).toBeTruthy()
  })

  // 상자는 주차 소계의 드롭에 **월간 보스 행의 드롭**을 더한다. 소계는 그 보스의 것을 안 담으므로
  // (금액과 같은 규칙) 겹치지 않는다. 둘 중 한쪽만 읽으면 아이템 줄과 결정석 줄이 어긋난다.
  it('월간 탭은 주차 소계와 월간 보스 행의 드롭을 함께 읽는다', async () => {
    const 월간행 = 보스행({ bossKey: 월간보스, cycle: 'monthly', periodKey: '2026-08', payoutMeso: 0 })
    const 월간드롭 = 값매김('월간 아이템', 400_000_000)
    const 주간드롭 = 값매김('주간 아이템', 100_000_000)
    const group = 그룹(
      [월간행],
      [주차소계({ periodKey: '2026-08-06', totalMeso: 1_100_000_000, drops: [주간드롭] })],
    )
    const view = await 상자열기(
      group,
      컨텍스트값({
        tab: 'monthly',
        dropsByRowKey: { [dropRowKey(월간행.ocid, 월간행.bossKey, 월간행.difficulty, 월간행.periodKey)]: [월간드롭] },
      }),
    )

    expect(view.getByText('주간 아이템')).toBeTruthy()
    expect(view.getByText('월간 아이템')).toBeTruthy()
    // 합계 1,500,000,000 = 결정석 1,000,000,000 + 아이템 500,000,000
    expect(view.getByText('500,000,000')).toBeTruthy()
    expect(view.getByText('1,000,000,000')).toBeTruthy()
    expect(view.getByText('1,500,000,000')).toBeTruthy()
  })
})

describe('실패 표식', () => {
  it('issue 가 없으면 배지를 붙이지 않는다', async () => {
    const { queryByTestId } = await renderProfit(<CharacterAccordion group={그룹()} />)

    expect(queryByTestId('character-issue-badge')).toBeNull()
  })

  // 아이콘만으로는 원인을 읽을 수 없었고 금액의 첫 자리를 가렸다. 금액 위 칸에 글자로 적는다.
  it.each([
    ['failed', '동기화 실패'],
    ['unavailable', '조회 불가'],
  ] as const)('%s 면 금액 위 칸에 `%s` 를 적는다', async (issue, label) => {
    const { getByTestId } = await renderProfit(<CharacterAccordion group={그룹()} issue={issue} />)

    const 윗칸 = within(getByTestId('character-header-mark-slot'))
    expect(윗칸.getByTestId('character-issue-badge')).toBeTruthy()
    expect(윗칸.getByText(label)).toBeTruthy()
  })

  it('배지를 탭하면 설명이 열리고 아코디언은 펼쳐지지 않는다', async () => {
    const { getByTestId, queryByText } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="failed" />,
    )

    await act(async () => {
      fireEvent.press(getByTestId('character-issue-badge'))
    })

    expect(getByTestId('character-issue-popover')).toBeTruthy()
    expect(queryByText(주간보스이름)).toBeNull()
  })

  it('다시 탭하면 닫힌다', async () => {
    const { getByTestId, queryByTestId } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="failed" />,
    )

    await act(async () => {
      fireEvent.press(getByTestId('character-issue-badge'))
    })
    await act(async () => {
      fireEvent.press(getByTestId('character-issue-badge'))
    })

    expect(queryByTestId('character-issue-popover')).toBeNull()
  })

  it('카드를 펼치면 닫힌다. 펼침이 레이아웃을 바꿔 잰 위치가 낡은 값이 된다', async () => {
    const { getByTestId, queryByTestId, getByRole } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="failed" />,
    )

    await act(async () => {
      fireEvent.press(getByTestId('character-issue-badge'))
    })
    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: false }))
    })

    expect(queryByTestId('character-issue-popover')).toBeNull()
  })

  it('조회 불가는 영구라 다른 문구를 준다. 추적 해제 경로를 알린다', async () => {
    const { getByTestId, getByText } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="unavailable" />,
    )

    await act(async () => {
      fireEvent.press(getByTestId('character-issue-badge'))
    })

    expect(getByText('조회할 수 없는 캐릭터입니다')).toBeTruthy()
  })
})

// 월드 이전으로 조회할 수 없게 된 캐릭터는 이번 주에 행이 0개다. 그래도 카드는 서야 하고
// (안 그러면 화면이 빠진 것과 0원인 것을 같게 말한다) 배지가 그 이유를 말한다.
describe('행이 없는 조회 불가 카드', () => {
  const 빈그룹 = { ocid: 'stranded', characterName: '지내우시', imageUrl: null, bossRows: [], weeklySubtotals: [] }

  it('행이 0개여도 이름을 그린다', async () => {
    const { getByText } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="unavailable" />,
    )

    expect(getByText('지내우시')).toBeTruthy()
  })

  // `0 메소` 는 **0원을 벌었다**는 단정이다. 조회를 못 한 캐릭터에 그 말을 쓰면 안 되고, 그
  // 자리가 비어 있을 수도 없어 배지가 대신 선다.
  it('금액 자리에 `조회 불가` 배지가 서고 금액은 안 그린다', async () => {
    const { getByTestId, queryByText } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="unavailable" />,
    )

    expect(getByTestId('character-issue-amount')).toBeTruthy()
    expect(queryByText(/메소/)).toBeNull()
  })

  // 같은 말을 두 번 하지 않는다. 금액 자리 배지가 이미 조회 불가 를 글자로 말한다.
  it('금액 자리 배지가 서면 금액 위 배지는 안 그린다', async () => {
    const { queryByTestId } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="unavailable" />,
    )

    expect(queryByTestId('character-issue-badge')).toBeNull()
  })

  it('그 배지를 탭하면 조회할 수 없다는 설명이 열린다', async () => {
    const { getByTestId, getByText } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="unavailable" />,
    )

    await act(async () => {
      fireEvent.press(getByTestId('character-issue-amount'))
    })

    expect(getByText('조회할 수 없는 캐릭터입니다')).toBeTruthy()
  })

  // 금액이 0 이 아니면 그 돈은 기록에서 온 **아는 사실**이다. 조회 불가여도 배지로 덮지 않는다.
  it('번 돈이 있는 조회 불가 캐릭터는 금액을 그대로 그린다', async () => {
    const 번카드 = 그룹([보스행({ isComplete: true, payoutMeso: 1_000 })])
    const { getByTestId, queryByTestId } = await renderProfit(
      <CharacterAccordion group={번카드} issue="unavailable" />,
    )

    expect(queryByTestId('character-issue-amount')).toBeNull()
    expect(getByTestId('character-issue-badge')).toBeTruthy()
  })

  // 조회는 못 하는데 낡은 스케줄 캐시가 행을 만든 자리다. 행이 있어도 금액이 0 이면 그 0 을
  // 말할 수 없다.
  it('행이 있어도 금액이 0 이면 배지가 선다', async () => {
    const 빈돈카드 = 그룹([보스행({ isComplete: false, payoutMeso: 0 })])
    const { getByTestId, queryByText } = await renderProfit(
      <CharacterAccordion group={빈돈카드} issue="unavailable" />,
    )

    expect(getByTestId('character-issue-amount')).toBeTruthy()
    expect(queryByText(/메소/)).toBeNull()
  })

  // 네트워크 실패는 마지막으로 확인한 기록을 보여주는 상태라 금액 자리를 안 건드린다.
  it('행이 없어도 `failed` 면 금액 위 배지 그대로다', async () => {
    const { getByTestId, queryByTestId } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="failed" />,
    )

    expect(queryByTestId('character-issue-amount')).toBeNull()
    expect(getByTestId('character-issue-badge')).toBeTruthy()
  })
})

// 금액 자리를 알약이 차지한 카드는 본문에 그릴 것이 없다. 알약이 서는 조건이 조회 불가 +
// 합계 0 메소 라서 주간은 낡은 캐시가 만든 미완료 행뿐이고 월간은 주차 줄마다 같은 알약이다.
describe('금액을 말할 수 없는 카드는 안 펼쳐진다', () => {
  const 빈그룹 = { ocid: 'stranded', characterName: '지내우시', imageUrl: null, bossRows: [], weeklySubtotals: [] }

  it('머리가 버튼이 아니고 셰브런도 안 선다', async () => {
    const { queryByRole, queryByTestId } = await renderProfit(
      <CharacterAccordion group={빈그룹} issue="unavailable" />,
    )

    expect(queryByRole('button', { expanded: false })).toBeNull()
    expect(queryByTestId('accordion-chevron')).toBeNull()
  })

  // 조회는 못 하는데 낡은 스케줄 캐시가 행을 만든 자리다. 행이 있어도 지금의 사실이 아니다.
  it('행이 있어도 열 길이 없다', async () => {
    const 빈돈카드 = 그룹([보스행({ isComplete: false, payoutMeso: 0 })])
    const { queryByRole, queryByText } = await renderProfit(
      <CharacterAccordion group={빈돈카드} issue="unavailable" />,
    )

    expect(queryByRole('button', { expanded: false })).toBeNull()
    expect(queryByText(주간보스이름)).toBeNull()
  })

  // 월간 탭은 주차 줄이 전부 조회 불가라 카드 합계도 0 이다. 같은 말을 주차 수만큼 반복한다.
  it('월간 탭의 주차 줄이 전부 조회 불가여도 마찬가지다', async () => {
    const group = 그룹([], [주차소계({ state: 'outOfRange', totalMeso: 0 })])
    const { queryByRole, queryByTestId } = await renderProfit(
      <CharacterAccordion group={group} issue="unavailable" />,
      컨텍스트값({ tab: 'monthly' }),
    )

    expect(queryByRole('button', { expanded: false })).toBeNull()
    expect(queryByTestId('accordion-body')).toBeNull()
  })

  // 금액이 0 이 아니면 그 돈을 만든 보스 행이 본문에 실제로 있다. 조회가 막혔다고 이미 받아 둔
  // 기록을 못 보게 할 이유가 없다.
  it('번 돈이 있는 조회 불가 캐릭터는 그대로 펼쳐진다', async () => {
    const 번카드 = 그룹([보스행({ isComplete: true, payoutMeso: 1_000 })])
    const { getByRole, getByText } = await renderProfit(
      <CharacterAccordion group={번카드} issue="unavailable" />,
    )

    await act(async () => {
      fireEvent.press(getByRole('button', { expanded: false }))
    })

    expect(getByText(주간보스이름)).toBeTruthy()
  })
})

// 카드의 얼굴에도 표식이 붙는다. 금액 자리의 배지만으로는 목록을 훑는 눈에 안 들어온다.
describe('조회 불가 카드의 얼굴', () => {
  it('조회 불가면 얼굴에 표식이 붙는다', async () => {
    const { getByTestId } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="unavailable" />,
    )

    expect(getByTestId('portrait-unavailable')).toBeTruthy()
  })

  it('동기화 실패에는 안 붙는다', async () => {
    const { queryByTestId } = await renderProfit(
      <CharacterAccordion group={그룹()} issue="failed" />,
    )

    expect(queryByTestId('portrait-unavailable')).toBeNull()
  })
})

// 월간 탭의 두 자리가 서로 다른 말을 한다. 머리는 **그 달에 확실히 번 돈**을 말하고, 주차 행은
// 그 주를 아는가를 말한다. 한 주라도 기록이 있으면 그 달의 합계는 아는 값이다.
describe('월간 탭의 조회 불가 카드', () => {
  const 월간컨텍스트 = 컨텍스트값({ tab: 'monthly' })

  it('그 달 수입이 0이면 머리의 금액 자리에 배지가 선다', async () => {
    const 빈달 = 그룹([], [주차소계({ state: 'confirmedEmpty', totalMeso: 0 })])
    const { getByTestId } = await renderProfit(
      <CharacterAccordion group={빈달} issue="unavailable" />,
      월간컨텍스트,
    )

    expect(getByTestId('character-issue-amount')).toBeTruthy()
  })

  // 한 주라도 기록이 있으면 그 돈은 이미 받아 둔 사실이다. 배지로 덮으면 번 돈을 숨긴다.
  it('한 주라도 수입이 있으면 머리는 금액을 그린다', async () => {
    const 번달 = 그룹([], [주차소계({ state: 'recorded', totalMeso: 1_000 })])
    const { queryByTestId } = await renderProfit(
      <CharacterAccordion group={번달} issue="unavailable" />,
      월간컨텍스트,
    )

    expect(queryByTestId('character-issue-amount')).toBeNull()
  })

  // 주차 줄이 주마다 조회 불가 를 적으므로(`subtotal-issue`) 머리의 배지는 같은 말을 한 번 더
  // 하는 것이다(사용자 지정).
  it('금액을 그릴 때 머리의 배지는 안 선다', async () => {
    const 번달 = 그룹([], [주차소계({ state: 'recorded', totalMeso: 1_000 })])
    const { getByText, queryByTestId } = await renderProfit(
      <CharacterAccordion group={번달} issue="unavailable" />,
      월간컨텍스트,
    )

    expect(queryByTestId('character-issue-badge')).toBeNull()
    expect(getByText(/메소/)).toBeTruthy()
  })

  // `failed` 는 한 주가 아니라 카드 전체의 사실이라 주차 줄이 대신 말해 주지 않는다.
  it('`failed` 는 월간에서도 배지가 선다', async () => {
    const 번달 = 그룹([], [주차소계({ state: 'recorded', totalMeso: 1_000 })])
    const { getByTestId } = await renderProfit(
      <CharacterAccordion group={번달} issue="failed" />,
      월간컨텍스트,
    )

    expect(getByTestId('character-issue-badge')).toBeTruthy()
  })

  it('그때 모르는 주에는 주차 행에 배지가 선다', async () => {
    const 번달 = 그룹([], [
      주차소계({ periodKey: '2026-09-03', state: 'recorded', totalMeso: 1_000 }),
      주차소계({ periodKey: '2026-09-10', state: 'inProgress', totalMeso: 0 }),
    ])
    const { getByRole, getAllByTestId } = await renderProfit(
      <CharacterAccordion group={번달} issue="unavailable" />,
      월간컨텍스트,
    )

    await act(async () => {
      fireEvent.press(getByRole('button', { name: /지내우시/ }))
    })

    expect(getAllByTestId('subtotal-issue')).toHaveLength(1)
  })
})
