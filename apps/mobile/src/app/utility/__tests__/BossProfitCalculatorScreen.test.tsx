// 주간 보스 수입 계산기 화면. 합계 · 난이도 펼침 · 결과 저장의 두 경우 · 카드 모양을 본다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { Card } from '../../../components/atoms'
import { columnsOf, flattenStyle, renderAtom, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { useBossProfitCalculatorStore } from '@maple-routine/core/features/boss-profit-calculator/store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { partySizeKey, useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { readBossCharacters, type BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import { bossPayoutMeso, formatEok } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { matchBossContent, type MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { bossKeyOfApiName } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { getBossProfitCalculatorRecords } from '@maple-routine/core/storage/boss-profit-calculator-records'
import { installFakePreferences } from '@maple-routine/core/storage/__tests__/fake-preferences'
import type { BossDifficulty } from '@maple-routine/core/types'
import { BossProfitCalculatorScreen } from '../BossProfitCalculatorScreen'

const mockShowSuccess = jest.fn()
const mockShowError = jest.fn()
// 가운데 창이 자기 안에 토스트 스택을 두어 훅으로도 읽힌다. 띄운 토스트는 없다.
jest.mock('@maple-routine/core/features/toast/store', () => ({
  useToastStore: Object.assign(() => ({ toasts: [], dismiss: () => undefined }), {
    getState: () => ({ showSuccess: mockShowSuccess, showError: mockShowError, showInfo: jest.fn() }),
  }),
}))
jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 자동 수수료가 읽는 등급 기록. ocid-1 은 다이아(3%) 메이플 ID 이고, ocid-2 는 등급을 고르지 않은 메이플 ID 라 일반(5%)이다.
jest.mock('@maple-routine/core/features/mvp-grade/fee-context', () => ({
  loadFeeContext: jest.fn(async () => ({
    histories: new Map([['A', [{ startDate: '2026-06-01', grade: 'diamond' }]]]),
    sightings: [
      { ocid: 'ocid-1', name: '단풍전사', accountId: 'A', firstSeenOn: '2026-06-01', lastSeenOn: '2026-11-20' },
      { ocid: 'ocid-2', name: '도토리법사', accountId: 'B', firstSeenOn: '2026-06-01', lastSeenOn: '2026-11-20' },
    ],
    fallbackOcid: 'ocid-1',
  })),
}))
// 캐릭터는 쿼리 캐시에서 온다. 화면은 훅으로, 계산기 스토어는 `readBossCharacters` 로 같은 캐시를 보므로
// 둘을 같은 목록으로 세운다. 보스 스토어(파티 인원 · 수동 추적)는 실물이다.
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({ useBossSchedule: jest.fn() }))
jest.mock('@maple-routine/core/features/boss-scheduler/views', () => ({ readBossCharacters: jest.fn() }))

const mockedUseBossSchedule = jest.mocked(useBossSchedule)
const mockedReadBossCharacters = jest.mocked(readBossCharacters)

const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }
/** 등급을 고르지 않은 메이플 ID 의 요율. 균등 분배는 수수료를 안 보므로 몫과 상관이 없다 */
const NORMAL_FEE = 5

function registered(name: string, difficulty: BossDifficulty): MatchedBoss {
  return matchBossContent({
    bossKey: bossKeyOfApiName(name),
    apiName: name,
    difficulty,
    cycle: 'weekly',
    isRegistered: true,
    isComplete: false,
    ownComplete: false,
  })
}

function character(ocid: string, characterName: string, weeklyBosses: MatchedBoss[]): BossCharacterView {
  return {
    ocid,
    characterName,
    weeklyBosses,
    monthlyBosses: [],
    weeklyBossClearCount: null,
    weeklyBossClearLimitCount: null,
    isStale: false,
    syncedAt: null,
    error: null,
  }
}

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

/** 스토어의 진짜 저장. 답을 미루는 테스트가 바꿔 끼운 것을 되돌린다 */
const realSave = useBossProfitCalculatorStore.getState().save

beforeEach(() => {
  installFakePreferences()
  installNoopNativePorts()
  jest.mocked(useScreenNavigation).mockReturnValue({ navigate: jest.fn(), goBack: jest.fn() } as unknown as ReturnType<
    typeof useScreenNavigation
  >)
  useTrackingModeStore.setState({ mode: 'auto' })
  useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
  const characters = [
    character('ocid-1', '단풍전사', [registered('루시드', 'hard'), registered('카링', 'normal')]),
    character('ocid-2', '도토리법사', [registered('윌', 'hard')]),
  ]
  mockedUseBossSchedule.mockReturnValue({
    status: 'loaded',
    characters,
    error: null,
    trackedOcids: ['ocid-1', 'ocid-2'],
    manualCompletedByOcid: {},
    refresh: jest.fn(),
  })
  mockedReadBossCharacters.mockReturnValue(characters)
  useBossSchedulerStore.setState({
    partySizes: { [partySizeKey('ocid-1', 'kaling', 'normal')]: 3 },
    partyShares: {},
    manualTrackedByOcid: {},
  })
  useBossProfitCalculatorStore.setState({ loaded: false, records: [], openedId: null, bossesByOcid: {}, save: realSave })
  mockShowSuccess.mockClear()
  mockShowError.mockClear()
})

/** 고른 캐릭터(ocid-1)를 더 보기 메뉴의 스케줄러 데이터 가져오기로 채운다 */
async function importSelected(view: Awaited<ReturnType<typeof renderOverlay>>): Promise<void> {
  await press(view.getByLabelText('더 보기'))
  await press(view.getByLabelText('스케줄러 데이터 가져오기'))
}

describe('BossProfitCalculatorScreen', () => {
  // 캐릭터 하나만 따져 볼 때 다른 캐릭터의 값을 먼저 걷어 내지 않아도 되게 한다(사용자 결정).
  it('처음 열면 모든 캐릭터가 비어 있고, 카드 머리에 안내와 보스 선택이 선다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorScreen />)

    expect(view.getByText('0캐릭터 · 보스 0')).toBeTruthy()
    expect(view.getByText('이 캐릭터가 잡을 보스를 선택하세요')).toBeTruthy()
    expect(view.getByLabelText('보스 선택')).toBeTruthy()
    expect(view.getByTestId('calculator-character-total').props.children).toBe('0')
  })

  // 계산기는 유틸리티에서 여는 하위 페이지다. 스케줄러의 페이지 안 선택을 이어받지도 바꾸지도 않는다.
  it('스케줄러에서 고른 캐릭터와 상관없이 첫 캐릭터로 열리고, 고른 것을 스케줄러에 넘기지 않는다', async () => {
    useCharacterSelectionStore.setState({ selectedOcidByPage: { content: 'ocid-2', boss: 'ocid-2' } })
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    const selected = (): boolean[] =>
      view.getAllByTestId('character-portrait').map((one) => one.props.accessibilityState?.selected === true)
    expect(selected()).toEqual([true, false])

    await press(view.getAllByTestId('character-portrait')[1])
    await act(async () => {
      useCharacterSelectionStore.setState({ selectedOcidByPage: { content: null, boss: null } })
    })

    expect(selected()).toEqual([false, true])
  })

  it('스케줄러 데이터 가져오기는 고른 캐릭터만 채우고, 바닥에 그 캐릭터의 수익이 선다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    const now = new Date()
    const 루시드 = bossPayoutMeso({ bossKey: 'lucid', difficulty: 'hard', partySize: 1, shares: EVEN }, now, NORMAL_FEE)
    const 카링 = bossPayoutMeso({ bossKey: 'kaling', difficulty: 'normal', partySize: 3, shares: EVEN }, now, NORMAL_FEE)

    await importSelected(view)

    expect(view.getByText('1캐릭터 · 보스 2')).toBeTruthy()
    expect(view.getByTestId('calculator-boss-count').props.children).toBe('2 / 12')
    expect(view.getByTestId('calculator-character-total').props.children).toBe(formatMesoUnits(루시드 + 카링))
    expect(view.getByTestId('calculator-total').props.children).toBe(formatMesoUnits(루시드 + 카링))
    expect(view.getByText(formatEok(루시드 + 카링))).toBeTruthy()
    expect(view.getByTestId('calculator-boss-payout-kaling').props.children).toBe(formatMesoUnits(카링))
  })

  // 로그인이 만료돼 동기화가 실패해도 캐시는 마지막으로 본 캐릭터를 든다. 그 값으로 연다.
  it('스케줄러 동기화가 실패한 상태여도 들고 있는 캐릭터로 연다', async () => {
    mockedUseBossSchedule.mockReturnValue({ ...mockedUseBossSchedule(), status: 'error' })

    const view = await renderOverlay(<BossProfitCalculatorScreen />)

    expect(view.getByText('0캐릭터 · 보스 0')).toBeTruthy()
  })

  // 금액은 값을 고칠 때마다 다시 센다. 계산 버튼이 없다.
  it('난이도를 펼쳐 바꾸면 그 줄의 몫이 바로 바뀐다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)

    await press(view.getByLabelText('루시드 난이도 하드, 눌러서 바꾸기'))
    await press(view.getByLabelText('루시드 노멀'))

    const 노멀 = bossPayoutMeso({ bossKey: 'lucid', difficulty: 'normal', partySize: 1, shares: EVEN }, new Date(), NORMAL_FEE)
    expect(view.getByTestId('calculator-boss-payout-lucid').props.children).toBe(formatMesoUnits(노멀))
  })

  // 계산기는 저장한 날이 아니라 오늘을 센다. 자동 수수료도 그 캐릭터의 오늘 등급 요율이다.
  it('요율이 빈 비율 보스는 그 캐릭터의 오늘 등급 요율로 세고, 파티 모달이 그 등급의 자동으로 열려 적용해도 요율을 비워 둔다', async () => {
    useBossSchedulerStore.setState({
      partyShares: {
        [partySizeKey('ocid-1', 'kaling', 'normal')]: { crystalMyShare: 2, crystalSharesTotal: 5, splitFeePercent: null, splitFeeAuto: true },
      },
    })
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)
    const now = new Date()
    const 비율 = { bossKey: 'kaling', difficulty: 'normal' as const, partySize: 3, shares: { myShare: 2, sharesTotal: 5, splitFeePercent: null } }
    const 루시드 = bossPayoutMeso({ bossKey: 'lucid', difficulty: 'hard', partySize: 1, shares: EVEN }, now, NORMAL_FEE)
    const 다이아 = bossPayoutMeso(비율, now, 3)

    expect(formatMesoUnits(다이아)).not.toBe(formatMesoUnits(bossPayoutMeso(비율, now, NORMAL_FEE)))
    expect(view.getByTestId('calculator-boss-payout-kaling').props.children).toBe(formatMesoUnits(다이아))
    expect(view.getByTestId('calculator-character-total').props.children).toBe(formatMesoUnits(루시드 + 다이아))

    await press(view.getByLabelText('카링 파티 인원과 비율 변경'))
    const modal = view.getByTestId('party-size-modal')
    expect(within(modal).getByLabelText('MVP 다이아')).toBeTruthy()
    expect(within(modal).getByText('3%')).toBeTruthy()
    await press(within(modal).getByTestId('party-size-modal-apply'))

    const 카링 = useBossProfitCalculatorStore.getState().bossesByOcid['ocid-1']?.find((boss) => boss.bossKey === 'kaling')
    expect(카링?.shares).toEqual({ myShare: 2, sharesTotal: 5, splitFeePercent: null })
  })

  // 계산기 카드만 그림자로 띄우거나 모서리를 키우면 Card 를 쓰는 다른 화면의 카드와 생김새가 갈린다.
  it('합계 카드와 보스 카드는 Card 와 같은 모서리에 그림자가 없다', async () => {
    const card = flattenStyle((await renderAtom(<Card testID="card" />)).getByTestId('card').props.style)
    const view = await renderOverlay(<BossProfitCalculatorScreen />)

    for (const id of ['calculator-total-card', 'calculator-boss-card']) {
      const style = flattenStyle(view.getByTestId(id).props.style)
      expect(style.borderRadius).toBe(card.borderRadius)
      expect(style.boxShadow).toBeUndefined()
    }
  })

  // 보스를 다 빼도 카드는 사라지지 않고 머리만 남는다. 지울 보스가 없으면 초기화를 두지 않는다.
  it('초기화하면 카드가 머리만 남고, 빈 카드의 메뉴에는 초기화가 없다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)

    await press(view.getByLabelText('더 보기'))
    await press(view.getByLabelText('초기화'))

    expect(view.getByText('이 캐릭터가 잡을 보스를 선택하세요')).toBeTruthy()
    await press(view.getByLabelText('더 보기'))
    expect(view.queryByLabelText('초기화')).toBeNull()
  })

  // 기록을 연 뒤 묻지 않고 덮기만 하면 그 기록에서 고쳐 새 기록을 만들 방법이 없다.
  it('연 기록이 없으면 묻지 않고 남기고, 연 기록이 있으면 덮을지 새로 남길지 묻는다', async () => {
    const view = await renderOverlay(<BossProfitCalculatorScreen />)

    await press(view.getByLabelText('결과 저장'))
    expect(await getBossProfitCalculatorRecords()).toHaveLength(1)
    expect(mockShowSuccess).toHaveBeenCalledWith('결과를 저장했어요')
    expect(view.queryByText('기존 저장된 기록에 덮어쓸까요?')).toBeNull()

    await press(view.getByLabelText('결과 저장'))
    expect(view.getByText('기존 저장된 기록에 덮어쓸까요?')).toBeTruthy()
    await press(view.getByText('새 기록으로'))

    expect(await getBossProfitCalculatorRecords()).toHaveLength(2)
  })

  describe('서버 답을 기다리는 저장', () => {
    /** 스토어의 저장을 테스트가 풀 때까지 기다리게 한다 */
    function holdSave(): { settle: (error?: Error) => Promise<void>; save: jest.Mock } {
      let resolve: () => void = () => undefined
      let reject: (error: Error) => void = () => undefined
      const save = jest.fn(
        () =>
          new Promise<void>((done, fail) => {
            resolve = done
            reject = fail
          }),
      )
      useBossProfitCalculatorStore.setState({ save })
      return {
        save,
        settle: (error) =>
          act(async () => {
            if (error === undefined) resolve()
            else reject(error)
          }),
      }
    }

    /** 기록을 연 계산기에서 `결과 저장` 을 눌러 묻는 창을 띄운다. 화면이 열릴 때 연 기록을 비워서 그린 뒤에 세운다 */
    async function askingView(): Promise<Awaited<ReturnType<typeof renderOverlay>>> {
      const view = await renderOverlay(<BossProfitCalculatorScreen />)
      await act(async () => useBossProfitCalculatorStore.setState({ openedId: 'opened' }))
      await press(view.getByLabelText('결과 저장'))
      return view
    }

    it('연 기록이 없으면 `결과 저장` 이 스피너를 그리고 다시 눌리지 않으며, 받은 뒤에 저장했다고 알린다', async () => {
      const held = holdSave()
      const view = await renderOverlay(<BossProfitCalculatorScreen />)

      await press(view.getByLabelText('결과 저장'))
      await press(view.getByLabelText('결과 저장'))

      expect(view.getByLabelText('결과 저장').props.accessibilityState).toMatchObject({ disabled: true, busy: true })
      expect(view.getByTestId('calculator-save-busy')).toBeTruthy()
      expect(held.save).toHaveBeenCalledTimes(1)
      expect(mockShowSuccess).not.toHaveBeenCalled()

      await held.settle()

      expect(mockShowSuccess).toHaveBeenCalledWith('결과를 저장했어요')
      expect(view.getByLabelText('결과 저장').props.accessibilityState).toMatchObject({ disabled: false, busy: false })
    })

    it('묻는 창은 누른 버튼이 스피너를 그리고 다른 버튼과 닫기를 잠그며, 받은 뒤에 닫힌다', async () => {
      const held = holdSave()
      const view = await askingView()

      await press(view.getByTestId('calculator-save-choice-primary'))

      expect(held.save).toHaveBeenCalledWith('overwrite', expect.any(Date))
      expect(view.getByTestId('calculator-save-choice-primary').props.accessibilityState).toMatchObject({ disabled: true, busy: true })
      expect(view.getByTestId('calculator-save-choice-secondary').props.accessibilityState).toMatchObject({ disabled: true, busy: false })
      expect(view.getByTestId('calculator-save-choice-close').props.accessibilityState).toMatchObject({ disabled: true })

      await held.settle()

      expect(view.queryByText('기존 저장된 기록에 덮어쓸까요?')).toBeNull()
      expect(mockShowSuccess).toHaveBeenCalledWith('결과를 저장했어요')
    })

    // 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
    it('서버가 받지 않으면 묻는 창을 연 채로 두고 알린다', async () => {
      const held = holdSave()
      const view = await askingView()
      await press(view.getByText('새 기록으로'))

      await held.settle(new ManualSaveError('failed'))

      expect(mockShowError).toHaveBeenCalledWith('결과를 저장하지 못했습니다')
      expect(view.getByText('기존 저장된 기록에 덮어쓸까요?')).toBeTruthy()
      expect(view.getByTestId('calculator-save-choice-secondary').props.accessibilityState).toMatchObject({ disabled: false, busy: false })
    })

    // 거절의 문구는 저장 실행기가 띄운다. 다시 눌러도 같은 답이라 닫는다.
    it('다른 기기 때문에 거절되면 실패 문구 없이 묻는 창을 닫는다', async () => {
      const held = holdSave()
      const view = await askingView()
      await press(view.getByTestId('calculator-save-choice-primary'))

      await held.settle(new ManualSaveError('rejected', 'record_deleted'))

      expect(mockShowError).not.toHaveBeenCalled()
      expect(mockShowSuccess).not.toHaveBeenCalled()
      expect(view.queryByText('기존 저장된 기록에 덮어쓸까요?')).toBeNull()
    })
  })
})

describe('BossProfitCalculatorScreen 태블릿', () => {
  const 폰 = Dimensions.get('window')

  // `Dimensions.set` 은 다음 테스트까지 남아 폰 크기로 되돌린다.
  afterEach(async () => {
    jest.restoreAllMocks()
    await act(async () => {
      Dimensions.set({ window: 폰 })
    })
  })

  function 창(width: number, height: number): void {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
  }

  /** 그려진 채로 화면을 돌린다. 훅은 알림을 받은 뒤 `Dimensions.get` 도 다시 읽는다 */
  async function 돌리기(width: number, height: number): Promise<void> {
    창(width, height)
    await act(async () => {
      Dimensions.set({ window: { ...폰, width, height } })
    })
  }

  it.each([
    ['세로', 820, 1180],
    ['가로', 1180, 820],
  ])('%s는 바닥 고정 영역이 없고, 결과 저장은 제목 줄에, 고른 캐릭터의 합계는 보스 카드 맨 위에 선다', async (_, width, height) => {
    창(width, height)
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)

    expect(view.queryByTestId('calculator-save-bar')).toBeNull()
    const card = within(view.getByTestId('calculator-boss-card'))
    expect(card.getByText('단풍전사 주간 수입')).toBeTruthy()
    expect(card.getByTestId('calculator-character-total')).toBeTruthy()

    const header = within(view.getByTestId('page-header'))
    expect(header.getByLabelText('계산 기록')).toBeTruthy()
    await press(header.getByText('결과 저장'))
    expect(await getBossProfitCalculatorRecords()).toHaveLength(1)
  })

  it('제목 줄의 결과 저장도 서버 답을 기다리는 동안 스피너를 그리고 다시 눌리지 않는다', async () => {
    창(820, 1180)
    let settle: () => void = () => undefined
    const save = jest.fn(() => new Promise<void>((done) => (settle = done)))
    useBossProfitCalculatorStore.setState({ save })
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    const saveButton = () => within(view.getByTestId('page-header')).getByRole('button', { name: '결과 저장' })

    await press(saveButton())
    await press(saveButton())

    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: true, busy: true })
    expect(save).toHaveBeenCalledTimes(1)

    await act(async () => settle())

    expect(mockShowSuccess).toHaveBeenCalledWith('결과를 저장했어요')
    expect(saveButton().props.accessibilityState).toMatchObject({ disabled: false, busy: false })
  })

  it('캐릭터가 없으면 제목 줄에 결과 저장을 두지 않는다', async () => {
    창(820, 1180)
    mockedUseBossSchedule.mockReturnValue({ ...mockedUseBossSchedule(), characters: [], trackedOcids: [] })
    const view = await renderOverlay(<BossProfitCalculatorScreen />)

    expect(view.getByLabelText('계산 기록')).toBeTruthy()
    expect(view.queryByText('결과 저장')).toBeNull()
  })

  it('보스는 한 줄에 둘이다', async () => {
    창(820, 1180)
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)

    const cells = view.getAllByTestId('calculator-boss-grid-cell')
    expect(cells.map(columnsOf)).toEqual([2, 2])
    expect(view.getByTestId('calculator-boss-lucid')).toBeTruthy()
    expect(view.getByTestId('calculator-boss-kaling')).toBeTruthy()
  })

  it('세로는 초상화 레일로, 가로는 왼쪽 목록에서 캐릭터를 고른다. 화면을 돌려도 고른 캐릭터와 펼친 난이도가 남는다', async () => {
    창(820, 1180)
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    expect(view.getAllByTestId('character-portrait')).toHaveLength(2)
    expect(view.queryByTestId('calculator-character-ocid-2')).toBeNull()

    await 돌리기(1180, 820)
    expect(view.queryAllByTestId('character-portrait')).toHaveLength(0)
    await press(view.getByTestId('calculator-character-ocid-2'))
    expect(view.getByTestId('calculator-character-ocid-2').props.accessibilityState?.selected).toBe(true)
    expect(view.getByText('도토리법사 주간 수입')).toBeTruthy()
    await importSelected(view)
    await press(view.getByLabelText('윌 난이도 하드, 눌러서 바꾸기'))

    await 돌리기(820, 1180)
    expect(view.getByText('도토리법사 주간 수입')).toBeTruthy()
    expect(view.getByTestId('difficulty-expander-lane')).toBeTruthy()
  })

  it('가로의 캐릭터 목록은 캐릭터마다 이름과 그 캐릭터의 주간 수입을 적는다', async () => {
    창(1180, 820)
    const view = await renderOverlay(<BossProfitCalculatorScreen />)
    await importSelected(view)
    const now = new Date()
    const 합 =
      bossPayoutMeso({ bossKey: 'lucid', difficulty: 'hard', partySize: 1, shares: EVEN }, now, NORMAL_FEE) +
      bossPayoutMeso({ bossKey: 'kaling', difficulty: 'normal', partySize: 3, shares: EVEN }, now, NORMAL_FEE)

    const first = within(view.getByTestId('calculator-character-ocid-1'))
    expect(first.getByText('단풍전사')).toBeTruthy()
    expect(first.getByText(formatMesoUnits(합))).toBeTruthy()
    expect(within(view.getByTestId('calculator-character-ocid-2')).getByText('0')).toBeTruthy()
  })
})
