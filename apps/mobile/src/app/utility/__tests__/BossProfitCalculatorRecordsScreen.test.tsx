// 계산 기록. 기록을 열면 계산기로 돌아가고, 지우면 목록에서 빠진다. 기록 줄은 다른 화면의 카드와 같은 모양이다.
import { act, fireEvent } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { Card } from '../../../components/atoms'
import { flattenStyle, renderAtom, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { useBossProfitCalculatorStore } from '@maple-routine/core/features/boss-profit-calculator/store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { bossPayoutMeso } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { getBossProfitCalculatorRecords, setBossProfitCalculatorRecords, type BossProfitCalculatorRecord } from '@maple-routine/core/storage/boss-profit-calculator-records'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import { BossProfitCalculatorRecordsScreen } from '../BossProfitCalculatorRecordsScreen'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 자동 수수료가 읽는 등급 기록. ocid-1 은 다이아(3%) 메이플 ID 이고, ocid-2 는 등급을 고르지 않은 메이플 ID 라 일반(5%)이다.
jest.mock('@maple-routine/core/features/mvp-grade/fee-context', () => ({
  loadFeeContext: jest.fn(async () => ({
    histories: new Map([['A', [{ startDate: '2026-06-01', grade: 'diamond' }]]]),
    sightings: [
      { ocid: 'ocid-1', name: '아무개', accountId: 'A', firstSeenOn: '2026-06-01', lastSeenOn: '2026-11-20' },
      { ocid: 'ocid-2', name: '둘째', accountId: 'B', firstSeenOn: '2026-06-01', lastSeenOn: '2026-11-20' },
    ],
    fallbackOcid: 'ocid-1',
  })),
}))
// 캐릭터는 쿼리 캐시에서 온다. 기록 줄의 이름을 보는 테스트만 채우고 나머지는 추적 캐릭터가 없는 상태로 둔다.
const mockCharacters: { ocid: string; characterName: string; imageUrl: string }[] = []
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({
  useBossSchedule: () => ({ status: 'loaded', characters: mockCharacters, error: null, trackedOcids: [], refresh: jest.fn() }),
}))

const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }
const goBack = jest.fn()

// 2026-10-20 14:32 KST 와 2026-10-19 23:10 KST
const 새것: BossProfitCalculatorRecord = {
  id: 'new',
  savedAt: '2026-10-20T05:32:00.000Z',
  characters: [{ ocid: 'ocid-1', bosses: [{ bossKey: 'kaling', difficulty: 'normal', partySize: 1, shares: EVEN }] }],
}
const 옛것: BossProfitCalculatorRecord = { id: 'old', savedAt: '2026-10-19T14:10:00.000Z', characters: [{ ocid: 'ocid-1', bosses: [] }] }
const 둘이서: BossProfitCalculatorRecord = {
  id: 'pair',
  savedAt: '2026-10-18T03:00:00.000Z',
  characters: [
    { ocid: 'ocid-1', bosses: [] },
    { ocid: 'ocid-2', bosses: [{ bossKey: 'kaling', difficulty: 'normal', partySize: 1, shares: EVEN }] },
  ],
}

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

beforeEach(async () => {
  installFakePreferences()
  installNoopNativePorts()
  jest.mocked(useScreenNavigation).mockReturnValue({ goBack } as unknown as ReturnType<typeof useScreenNavigation>)
  goBack.mockClear()
  mockCharacters.length = 0
  await setBossProfitCalculatorRecords([새것, 옛것])
  useBossProfitCalculatorStore.setState({ loaded: true, records: [새것, 옛것], openedId: 'new', bossesByOcid: {} })
})

describe('BossProfitCalculatorRecordsScreen', () => {
  it('제목은 저장한 날짜와 시간이고, 연 기록에 열려 있음이 붙는다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    expect(view.getByText('10월 20일 (화)')).toBeTruthy()
    expect(view.getByText('14:32')).toBeTruthy()
    expect(view.getByText('10월 19일 (월)')).toBeTruthy()
    expect(view.getAllByText('열려 있음')).toHaveLength(1)
  })

  // 기록 하나에 캐릭터가 여럿이면 날짜와 금액 사이에 얼굴을 늘어놓을 폭이 모자란다. 글자 한 줄만 둔다.
  it('기록 줄은 첫 캐릭터 이름 외 n 이고, 얼굴과 보스 수는 없다', async () => {
    mockCharacters.push(
      { ocid: 'ocid-1', characterName: '아무개', imageUrl: 'https://example.test/a.png' },
      { ocid: 'ocid-2', characterName: '둘째', imageUrl: 'https://example.test/b.png' },
    )
    useBossProfitCalculatorStore.setState({ records: [새것, 옛것, 둘이서] })
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    expect(view.getByText('아무개 외 1')).toBeTruthy()
    expect(view.getAllByText('아무개')).toHaveLength(2)
    expect(view.queryByLabelText('아무개')).toBeNull()
    expect(view.queryByText(/^보스 \d+$/)).toBeNull()
  })

  it('기록을 누르면 그 기록을 열고 계산기로 돌아간다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    await press(view.getByLabelText('10월 19일 (월) 23:10 기록 열기'))

    expect(useBossProfitCalculatorStore.getState().openedId).toBe('old')
    expect(goBack).toHaveBeenCalled()
  })

  // 기록은 금액을 남기지 않고 열 때마다 오늘 가격으로 다시 센다. 자동 수수료도 캐릭터마다의 오늘 등급 요율이다.
  it('기록의 합계는 요율이 빈 비율 보스를 캐릭터마다 그 캐릭터의 오늘 등급 요율로 센다', async () => {
    const 비율 = { bossKey: 'kaling', difficulty: 'normal' as const, partySize: 2, shares: { myShare: 2, sharesTotal: 5, splitFeePercent: null } }
    const 둘다: BossProfitCalculatorRecord = {
      id: 'both',
      savedAt: '2026-10-21T03:00:00.000Z',
      characters: [
        { ocid: 'ocid-1', bosses: [비율] },
        { ocid: 'ocid-2', bosses: [비율] },
      ],
    }
    useBossProfitCalculatorStore.setState({ records: [둘다] })
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)
    const now = new Date()

    expect(await view.findByText(formatMesoUnits(bossPayoutMeso(비율, now, 3) + bossPayoutMeso(비율, now, 5)))).toBeTruthy()
  })

  it('지우면 목록과 저장소에서 빠진다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    await press(view.getByLabelText('10월 19일 (월) 23:10 기록 지우기'))

    expect(view.queryByText('10월 19일 (월)')).toBeNull()
    expect((await getBossProfitCalculatorRecords()).map((one) => one.id)).toEqual(['new'])
  })

  describe('서버 답을 기다리는 삭제', () => {
    const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)
    const 휴지통 = '10월 19일 (월) 23:10 기록 지우기'
    const 다른휴지통 = '10월 20일 (화) 14:32 기록 지우기'

    function holdDelete(): { settle: (error?: Error) => Promise<void>; deleteRecord: jest.Mock } {
      let resolve: () => void = () => undefined
      let reject: (error: Error) => void = () => undefined
      const deleteRecord = jest.fn(
        () =>
          new Promise<void>((done, fail) => {
            resolve = done
            reject = fail
          }),
      )
      useBossProfitCalculatorStore.setState({ deleteRecord })
      return {
        deleteRecord,
        settle: (error) =>
          act(async () => {
            if (error === undefined) resolve()
            else reject(error)
          }),
      }
    }

    beforeEach(() => useToastStore.setState({ toasts: [], queue: [] }))

    it('누른 휴지통은 아이콘 자리에 스피너를 그리고, 그동안 다른 기록의 휴지통도 눌리지 않는다', async () => {
      const held = holdDelete()
      const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

      await press(view.getByLabelText(휴지통))
      await press(view.getByLabelText(휴지통))
      await press(view.getByLabelText(다른휴지통))

      expect(held.deleteRecord).toHaveBeenCalledTimes(1)
      expect(view.getByLabelText(휴지통).props.accessibilityState).toMatchObject({ disabled: true, busy: true })
      expect(view.getByLabelText(다른휴지통).props.accessibilityState).toMatchObject({ disabled: true, busy: false })
      expect(view.getByTestId('calculator-record-old-busy')).toBeTruthy()
      expect(view.queryByTestId('calculator-record-new-busy')).toBeNull()

      await held.settle()

      expect(view.getByLabelText(다른휴지통).props.accessibilityState).toMatchObject({ disabled: false, busy: false })
    })

    it('서버가 받지 않으면 기록을 그대로 두고 알린다', async () => {
      const held = holdDelete()
      const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)
      await press(view.getByLabelText(휴지통))

      await held.settle(new ManualSaveError('failed'))

      expect(toasts()).toEqual(['기록을 지우지 못했습니다'])
      expect(view.getByText('10월 19일 (월)')).toBeTruthy()
      expect(view.getByLabelText(휴지통).props.accessibilityState).toMatchObject({ disabled: false, busy: false })
    })

    // 거절의 문구는 저장 실행기가 띄운다.
    it('다른 기기 때문에 거절되면 실패 문구를 겹쳐 띄우지 않는다', async () => {
      const held = holdDelete()
      const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)
      await press(view.getByLabelText(휴지통))

      await held.settle(new ManualSaveError('rejected', 'record_deleted'))

      expect(toasts()).toEqual([])
    })
  })

  // 연 기록과 나머지 기록은 바탕색으로만 갈린다. 그림자로 띄우면 다른 화면의 카드와 생김새가 갈린다.
  it('기록 줄은 연 기록이든 아니든 Card 와 같은 모서리에 그림자가 없다', async () => {
    const card = flattenStyle((await renderAtom(<Card testID="card" />)).getByTestId('card').props.style)
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    for (const id of ['new', 'old']) {
      const row = flattenStyle(view.getByTestId(`calculator-record-${id}`).props.style)
      expect(row.borderRadius).toBe(card.borderRadius)
      expect(row.boxShadow).toBeUndefined()
    }
  })
})

describe('BossProfitCalculatorRecordsScreen 태블릿', () => {
  afterEach(() => jest.restoreAllMocks())

  it.each([
    ['세로는 한 줄에 하나', 820, 1180, []],
    ['가로는 한 줄에 둘', 1180, 820, [2, 2]],
  ])('%s다', async (_, width, height, cells) => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
    useBossProfitCalculatorStore.setState({ records: [새것, 옛것, 둘이서] })
    const view = await renderOverlay(<BossProfitCalculatorRecordsScreen />)

    expect(view.getAllByTestId(/^calculator-record-(?!grid)/)).toHaveLength(3)
    expect(view.queryAllByTestId('calculator-record-grid-row').map((row) => row.children.length)).toEqual(cells)
  })
})
