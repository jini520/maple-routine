// 보스 한 줄. 웹 `BossProfitScreen.test.tsx` 가 화면 통합으로 지키던 행 계약을 이 단위로 옮겼다.
//
// **"모르는 금액에 0을 쓰지 않는다"가 이 파일의 중심이다.** 미완료와
// 가격 미확정은 둘 다 `payoutMeso === null` 인데, 그 자리에 `0 메소` 를 그리면 "안 잡았다"와
// "0원 벌었다"가 같은 화면이 된다.
import { act, fireEvent, within } from '@testing-library/react-native'

import itemsData from '@maple-routine/core/__fixtures__/game-data/items.json'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { clearCountUpMemory } from '../../../hooks/useCountUp'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

import { BossProfitBossRow } from '../BossProfitBossRow'
import { PERIOD, 보스행, 주간보스, 컨텍스트값, renderProfit, 주간보스이름 } from './harness'
import { flushAnimationFrame } from '../../../components/__tests__/render-atom'
import { partyPlanKey } from '@maple-routine/core/features/boss-profit/party-plans'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'

// 직접 완료를 연 보스는 쿼리 캐시에서 온다. 이 테스트는 프로바이더 없이 그리므로 값만 돌려준다.
jest.mock('@maple-routine/core/features/manual-completion/query', () => ({ useManualCompletionBosses: jest.fn(() => null) }))

// 드롭 시트는 바텀시트 라이브러리를 세워야 그려진다. 이 파일은 줄이 시트에 넘기는 저장만 보므로 `추가 완료` 하나만 든 가짜로 둔다.
// 진짜 시트처럼 저장이 던진 것은 받는다. 던지면 시트를 열어 둘 뿐이다.
jest.mock('../BossDropSheet', () => {
  const { Pressable, Text } = jest.requireActual<typeof import('react-native')>('react-native')
  return {
    BossDropSheet: (props: { onSave: (drops: RecordedDrop[]) => void | Promise<void> }) => (
      <Pressable role="button" onPress={() => void Promise.resolve(props.onSave([])).catch(() => undefined)}>
        <Text>추가 완료</Text>
      </Pressable>
    ),
  }
})

// 카운트업은 모듈 수준 기억을 갖는다. 케이스 사이로 새지 않게 비운다.
beforeEach(() => {
  clearCountUpMemory()
})

const 값매긴드롭: RecordedDrop[] = [
  { dropRecordId: null,
    category: 'equipment',
    itemKey: 'papulatus_mark',
    itemName: '파풀라투스 마크',
    quantity: 1,
    priceState: 'entered',
    priceMeso: 3_000_000_000,
    priceShare: 3,
  },
]

describe('BossProfitBossRow: 금액을 모르는 행', () => {
  it('미완료 placeholder 는 금액 대신 `미완료` 배지다', async () => {
    const { getByText, queryByText } = await renderProfit(
      <BossProfitBossRow row={보스행({ isComplete: false, payoutMeso: null })} drops={[]} />,
    )

    expect(getByText('미완료')).toBeTruthy()
    expect(queryByText(/메소/)).toBeNull()
  })

  it('가격 미확정 보스는 금액 대신 `가격 미확정` 배지다', async () => {
    const { getByText, queryByText } = await renderProfit(
      <BossProfitBossRow row={보스행({ priceMeso: null, payoutMeso: null })} drops={[]} />,
    )

    expect(getByText('가격 미확정')).toBeTruthy()
    expect(queryByText(/메소/)).toBeNull()
  })

  // 가격을 모르는 완료 행에서만 파티 버튼을 걷는다. 그 버튼은 기록을 다시 세는 곳이라 가격이 없으면
  // 셀 수가 없다.
  it('가격 미확정 완료 행은 파티 요약을 누를 수 없다', async () => {
    const { queryByLabelText } = await renderProfit(
      <BossProfitBossRow row={보스행({ priceMeso: null, payoutMeso: null })} drops={[]} />,
    )

    expect(queryByLabelText(`지내우시 ${주간보스이름} 하드 파티 인원과 비율 변경`)).toBeNull()
  })
})

// 미완료 행은 아직 안 잡은 보스다. 그 자리에서 고치는 것은 금액이 아니라 나누는 약속이라,
// 파티 관리 값을 그리고 손대면 그 기간만 갈라진다.
describe('BossProfitBossRow: 미완료 행의 파티', () => {
  const 미완료행 = 보스행({ isComplete: false, payoutMeso: null, partySize: null })

  it('파티 관리 값을 그린다', async () => {
    const { getByText } = await renderProfit(
      <BossProfitBossRow row={미완료행} drops={[]} />,
      컨텍스트값({
        partyPlans: {
          [partyPlanKey('ocid-1', 주간보스, 'hard', PERIOD)]: {
            partySize: 3,
            crystalMyShare: null,
            crystalSharesTotal: null,
            splitFeePercent: null,
            splitFeeAuto: false,
          },
        },
      }),
    )

    expect(getByText('파티 3인')).toBeTruthy()
  })

  it('설정도 갈라진 값도 없으면 솔로다', async () => {
    const { getByText } = await renderProfit(<BossProfitBossRow row={미완료행} drops={[]} />)

    expect(getByText('솔로')).toBeTruthy()
  })

  it('비율을 정해 둔 보스는 그 몫을 그린다', async () => {
    const { getByText } = await renderProfit(
      <BossProfitBossRow row={미완료행} drops={[]} />,
      컨텍스트값({
        partyPlans: {
          [partyPlanKey('ocid-1', 주간보스, 'hard', PERIOD)]: {
            partySize: 2,
            crystalMyShare: 2,
            crystalSharesTotal: 3,
            splitFeePercent: null,
            splitFeeAuto: false,
          },
        },
      }),
    )

    expect(getByText('66.667%')).toBeTruthy()
  })

  // 보스 관리와 같은 모양이다. `변경` 글자 대신 연필이 배지와 한 버튼으로 선다.
  it('파티 요약이 `변경` 글자 없이 연필과 배지 한 버튼으로 열려 있다', async () => {
    const { getByLabelText, queryByText } = await renderProfit(<BossProfitBossRow row={미완료행} drops={[]} />)

    const button = getByLabelText(`지내우시 ${주간보스이름} 하드 파티 인원과 비율 변경`)
    expect(within(button).getByTestId('party-share-pencil', { includeHiddenElements: true })).toBeTruthy()
    expect(within(button).getByTestId('party-share-badge')).toBeTruthy()
    expect(queryByText('변경')).toBeNull()
  })
})

describe('BossProfitBossRow: 금액과 아이템 칩', () => {
  it('드롭이 없으면 결정석 금액만 낸다. 칩 래퍼조차 만들지 않는다', async () => {
    const { getByText, queryByLabelText } = await renderProfit(<BossProfitBossRow row={보스행()} drops={[]} />)

    expect(getByText('6,800,000,000 메소')).toBeTruthy()
    expect(queryByLabelText(`${주간보스이름} 아이템 수입 확인`)).toBeNull()
  })

  // 칩을 걷고 **금액 자체가 버튼**이 됐다(사용자 지시). 숫자만 남으면 눌린다는 것이 안 보이므로
  // 점선 밑줄이 그것을 말한다.
  it('값을 매긴 드롭이 있으면 금액에 더하고 금액이 버튼이 된다', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await renderProfit(
      <BossProfitBossRow row={보스행()} drops={값매긴드롭} />,
    )

    // 결정석 68억 + 아이템 30억/3인 = 10억
    expect(getByText('7,800,000,000 메소')).toBeTruthy()
    expect(getByLabelText(`${주간보스이름} 아이템 수입 확인`)).toBeTruthy()
    expect(getByTestId('item-revenue-mark')).toBeTruthy()
    expect(queryByText(/^아이템 \+/)).toBeNull()
  })

  // 결정석뿐인 줄은 열어도 볼 것이 없다. 어포던스가 붙으면 거짓말이다.
  it('아이템이 없으면 화살표도 버튼도 없다', async () => {
    const { queryByTestId, queryByLabelText } = await renderProfit(
      <BossProfitBossRow row={보스행()} drops={[]} />,
    )

    expect(queryByTestId('item-revenue-mark')).toBeNull()
    expect(queryByLabelText(`${주간보스이름} 아이템 수입 확인`)).toBeNull()
  })

  // 값이 안 매겨진 드롭은 금액을 바꾸지 않는다. 칩도 서지 않는다.
  it('미입력 드롭만 있으면 금액도 칩도 종전 그대로다', async () => {
    const { getByText, queryByLabelText } = await renderProfit(
      <BossProfitBossRow
        row={보스행()}
        drops={[{ dropRecordId: null, category: 'equipment', itemKey: 'guardian_angel_ring', itemName: '가디언 엔젤 링', quantity: 1 }]}
      />,
    )

    expect(getByText('6,800,000,000 메소')).toBeTruthy()
    expect(queryByLabelText(`${주간보스이름} 아이템 수입 확인`)).toBeNull()
  })

  it('칩을 누르면 내역 팝오버가 뜬다', async () => {
    const { getByLabelText, queryByTestId, getByTestId } = await renderProfit(
      <BossProfitBossRow row={보스행()} drops={값매긴드롭} />,
    )

    expect(queryByTestId('item-revenue-popover')).toBeNull()
    await act(async () => {
      fireEvent.press(getByLabelText(`${주간보스이름} 아이템 수입 확인`))
    })

    expect(getByTestId('item-revenue-popover')).toBeTruthy()
  })
})

describe('BossProfitBossRow: 결정석 `제외`', () => {
  it('한도를 넘긴 처치는 인원 배지 옆에 `제외` 배지가 서고 금액이 `0 메소` 다', async () => {
    const { getByTestId, getByText } = await renderProfit(
      <BossProfitBossRow row={보스행({ partySize: 3, payoutMeso: 0, overCrystalLimit: true })} drops={[]} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('파티 3인')
    expect(getByTestId('party-share-over-limit-badge')).toHaveTextContent('제외')
    expect(getByText('0 메소')).toBeTruthy()
  })

  it('분배 방식 `제외` 인 처치는 배지가 `제외` 하나다', async () => {
    const { getByTestId, queryByTestId } = await renderProfit(
      <BossProfitBossRow row={보스행({ partySize: 3, payoutMeso: 0, crystalExcluded: true })} drops={[]} />,
    )

    expect(getByTestId('party-share-badge')).toHaveTextContent('제외')
    expect(queryByTestId('party-share-over-limit-badge')).toBeNull()
  })
})

describe('BossProfitBossRow: 드롭 지시자', () => {
  it('드롭이 없으면 "＋ 드롭 추가" 칩이다', async () => {
    const { getByText } = await renderProfit(<BossProfitBossRow row={보스행()} drops={[]} />)

    expect(getByText('＋ 드롭 추가')).toBeTruthy()
  })

  it('네 개 이상이면 셋만 보이고 나머지는 개수로 접는다', async () => {
    const drops: RecordedDrop[] = ['가', '나', '다', '라', '마'].map((name) => ({
      dropRecordId: null,
      category: 'equipment',
      itemKey: null,
      itemName: name,
      quantity: 1,
    }))

    const { getByText, queryByText } = await renderProfit(<BossProfitBossRow row={보스행()} drops={drops} />)

    expect(getByText('+2')).toBeTruthy()
    expect(queryByText('＋ 드롭 추가')).toBeNull()
  })
})

describe('BossProfitBossRow: 드롭 저장 실패', () => {
  // 시트는 서버가 받지 않으면 열려 있다. 왜 안 닫히는지 아무도 말하지 않으면 다시 누르기만 한다.
  it('드롭 기록을 저장하지 못하면 오류 토스트를 띄운다', async () => {
    useToastStore.setState({ toasts: [], queue: [] })
    const context = 컨텍스트값({ setBossDrops: jest.fn().mockRejectedValue(new Error('저장 실패')) })
    const { getByLabelText, getByText } = await renderProfit(<BossProfitBossRow row={보스행()} drops={[]} />, context)

    await act(async () => {
      fireEvent.press(getByLabelText(/드롭 아이템 관리$/))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료'))
    })

    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toContain('드롭 기록을 저장하지 못했습니다')
  })
})

// 아이콘 스택은 셋만 보여준다. 이 순서가 곧 무엇이 보이는가라, 그 판의 사건이 `+N` 뒤에 숨으면
// 안 된다. 규칙 자체는 `lib/drop/drop-order` 가 갖고 여기서는 **화면이 그것을 쓰는가**만 본다.
// 차례는 팝오버 목록에서 읽는다. 스택은 그림뿐이라 이름을 안 든다.
describe('BossProfitBossRow: 아이템 차례', () => {
  const 고가키 = itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key
  const 고가아이템 = dropItemNameOf(고가키, 고가키)

  /** 팝오버를 열고 목록에 선 이름을 **선 차례대로** 읽는다. */
  async function 목록(drops: RecordedDrop[]): Promise<string[]> {
    const { getByLabelText, getByTestId } = await renderProfit(
      <BossProfitBossRow row={보스행()} drops={drops} />,
    )
    await act(async () => {
      fireEvent.press(getByLabelText(`${주간보스이름} 아이템 수입 확인`))
    })

    // 이름 줄의 자식은 `[이름, 레벨 배지 또는 false]` 라 통째로 문자열로 만들면 안 된다.
    const 이름 = new RegExp(`^(${drops.map((drop) => drop.itemName).join('|')})$`)
    return within(getByTestId('item-revenue-popover'))
      .getAllByText(이름)
      .map((node) => {
        const children = node.props.children as unknown
        return String(Array.isArray(children) ? children[0] : children)
      })
  }

  it('연출이 나는 아이템이 더 비싼 것보다 앞이다', async () => {
    const 이름들 = await 목록([
      { dropRecordId: null,
        category: 'equipment',
        itemKey: null,
        itemName: '평범한 것',
        quantity: 1,
        priceState: 'entered',
        priceMeso: 9_000_000_000,
        priceShare: 1,
      },
      { dropRecordId: null, category: 'equipment', itemKey: 고가키, itemName: 고가아이템, quantity: 1, priceState: 'entered', priceMeso: 1, priceShare: 1 },
    ])

    expect(이름들).toEqual([고가아이템, '평범한 것'])
  })

  // 미입력 신호는 아이템 가격 입력 버튼의 배지가 받는다. 행 상자도 미입력을 싣지 않는다.
  it('값을 안 매긴 드롭은 행 상자에도 안 선다', async () => {
    const 이름들 = await 목록([
      { dropRecordId: null,
        category: 'equipment',
        itemKey: null,
        itemName: '평범한 것',
        quantity: 1,
        priceState: 'entered',
        priceMeso: 9_000_000_000,
        priceShare: 1,
      },
      { dropRecordId: null, category: 'equipment', itemKey: 고가키, itemName: 고가아이템, quantity: 1 },
    ])

    expect(이름들).toEqual(['평범한 것'])
  })

  it('연출이 없는 것끼리는 비싼 순이다', async () => {
    const 이름들 = await 목록([
      { dropRecordId: null, category: 'equipment', itemKey: null, itemName: '싼 것', quantity: 1, priceState: 'entered', priceMeso: 100, priceShare: 1 },
      { dropRecordId: null, category: 'equipment', itemKey: null, itemName: '비싼 것', quantity: 1, priceState: 'entered', priceMeso: 900, priceShare: 1 },
    ])

    expect(이름들.indexOf('비싼 것')).toBeLessThan(이름들.indexOf('싼 것'))
  })
})

describe('BossProfitBossRow: 파티원 수', () => {
  // 완료 행의 모달은 그 기록 한 건을 다시 센다. 받는 금액이 그 기록에 적힐 값과 같아야 하므로 그 기록의 가격을 쓴다.
  it('모달의 받는 금액은 그 기록의 가격으로 센다', async () => {
    const row = 보스행({ priceMeso: 1_200_000_000 })
    const { getByLabelText, getByTestId } = await renderProfit(<BossProfitBossRow row={row} drops={[]} />)

    await act(async () => {
      fireEvent.press(getByLabelText(`지내우시 ${주간보스이름} 하드 파티 인원과 비율 변경`))
    })

    expect(getByTestId('party-payout')).toHaveTextContent(`${(1_200_000_000 / (row.partySize ?? 1)).toLocaleString()} 메소`)
  })

  // 행에는 스테퍼가 없다. 수 하나만 올리고 내릴 수 있어 비율이 들어갈 자리가 없다.
  it('파티 요약을 누르면 모달이 열리고 그 안의 + 가 이 기록만 다시 센다', async () => {
    const setRowParty = jest.fn().mockResolvedValue(undefined)
    const row = 보스행()
    const { getByLabelText, getByText } = await renderProfit(
      <BossProfitBossRow row={row} drops={[]} />,
      컨텍스트값({ setRowParty }),
    )

    await act(async () => {
      fireEvent.press(getByLabelText(`지내우시 ${주간보스이름} 하드 파티 인원과 비율 변경`))
    })
    await act(async () => {
      fireEvent.press(getByLabelText(`${주간보스이름} 파티원 수 증가`))
    })
    // 적용을 눌러야만 쓴다(사용자 결정). 고르개를 만지는 동안은 아무것도 안 나간다.
    expect(setRowParty).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.press(getByText('적용'))
    })

    expect(setRowParty).toHaveBeenCalledWith(row, {
      partySize: 4,
      shares: { myShare: null, sharesTotal: null, splitFeePercent: null, splitFeeAuto: undefined, excluded: false },
    })
  })

  // 비율은 결정석에만 있다. 아이템 몫은 드롭마다 달라 이 줄이 한 수로 못 말한다.
  it('비율이 있으면 인원 대신 결정석 몫 하나를 적는다', async () => {
    const { getByText, queryByText } = await renderProfit(
      <BossProfitBossRow
        row={보스행({ partySize: 2, crystalMyShare: 2, crystalSharesTotal: 3, splitFeePercent: 3 })}
        drops={[]}
      />,
    )

    // 소수 셋째 자리까지다(사용자 지정). 보스 관리 화면과 같은 수를 말한다.
    expect(getByText('66.667%')).toBeTruthy()
    expect(queryByText('결정석')).toBeNull()
    expect(queryByText('아이템')).toBeNull()
  })

  describe('서버 답을 기다리는 적용', () => {
    async function 적용을누른모달(setRowParty: jest.Mock) {
      const view = await renderProfit(<BossProfitBossRow row={보스행()} drops={[]} />, 컨텍스트값({ setRowParty }))
      await act(async () => {
        fireEvent.press(view.getByLabelText(`지내우시 ${주간보스이름} 하드 파티 인원과 비율 변경`))
      })
      await act(async () => {
        fireEvent.press(view.getByText('적용'))
      })
      return view
    }

    // 먼저 닫으면 실패했을 때 고친 인원이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
    it('창은 서버가 받은 뒤에 닫힌다', async () => {
      let release: () => void = () => undefined
      const view = await 적용을누른모달(jest.fn(() => new Promise<void>((resolve) => (release = resolve))))

      expect(view.getByTestId('party-size-modal-apply').props.accessibilityState).toMatchObject({ busy: true })

      await act(async () => release())

      expect(view.queryByTestId('party-size-modal')).toBeNull()
    })

    it('서버가 받지 않으면 창을 연 채로 두고 알린다', async () => {
      const view = await 적용을누른모달(jest.fn().mockRejectedValue(new ManualSaveError('failed')))
      // 창 안에 선 토스트가 다음 프레임에 들어선다. 그 갱신까지 마친다.
      await flushAnimationFrame()

      expect(view.getByTestId('party-size-modal')).toBeTruthy()
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toContain('파티원 수를 저장하지 못했습니다')
    })

    // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
    it('다른 기기 때문에 거절되면 문구 없이 닫는다', async () => {
      useToastStore.setState({ toasts: [], queue: [] })
      const view = await 적용을누른모달(jest.fn().mockRejectedValue(new ManualSaveError('rejected', 'record_deleted')))

      expect(view.queryByTestId('party-size-modal')).toBeNull()
      expect(useToastStore.getState().toasts).toEqual([])
    })
  })
})


describe('BossProfitBossRow: 미완료 행도 기존 동작 그대로', () => {
  // 생김새만 바뀌고 동작은 그대로다(사용자 지정). 미완료 행도 드롭을 적고 인원을 고칠 수 있다.
  it('`＋ 드롭 추가` 와 누를 수 있는 파티 요약이 함께 선다', async () => {
    const row = 보스행({ isComplete: false, payoutMeso: null })
    const { getByText, getByLabelText } = await renderProfit(<BossProfitBossRow row={row} drops={[]} />)

    expect(getByText('＋ 드롭 추가')).toBeTruthy()
    expect(getByLabelText(`${row.characterName} ${row.bossName} 하드 파티 인원과 비율 변경`)).toBeTruthy()
  })
})

describe('BossProfitBossRow: 고가 드롭 행의 약한 빛', () => {
  const 고가 = itemsData.items.filter((item) => item.isDrop && item.isValuable)[0].key
  const 고가드롭 = [{ itemKey: 고가, itemName: 고가 } as RecordedDrop]

  it('완료한 행에 고가 아이템이 있을 때만 빛이 깔린다', async () => {
    const valuable = await renderProfit(<BossProfitBossRow row={보스행()} drops={고가드롭} />)
    expect(valuable.getByTestId('boss-row-sheen')).toBeTruthy()

    // 세 행은 금액 숫자의 키가 같아서 앞 렌더의 금액에서 굴러가고, 그 갱신이 테스트가 끝난 뒤에 남는다.
    // 렌더마다 기억을 비워 목표 금액에서 바로 서게 한다.
    clearCountUpMemory()
    const plain = await renderProfit(<BossProfitBossRow row={보스행()} drops={값매긴드롭} />)
    expect(plain.queryByTestId('boss-row-sheen')).toBeNull()

    // 카드 강조와 같은 규칙이다. 미완료 행의 드롭은 그 기간에 번 것이 아니다.
    clearCountUpMemory()
    const incomplete = await renderProfit(
      <BossProfitBossRow row={보스행({ isComplete: false, payoutMeso: null })} drops={고가드롭} />,
    )
    expect(incomplete.queryByTestId('boss-row-sheen')).toBeNull()
  })
})
