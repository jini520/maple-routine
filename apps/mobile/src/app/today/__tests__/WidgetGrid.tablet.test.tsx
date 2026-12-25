// 태블릿의 위젯 격자. 이 파일이 묻는 것 셋.
// ① 위젯이 세로 · 가로에서 어느 줄에 어떤 폭으로 서는가
// ② 타일을 누르면 폰과 같은 화면이 열리는가
// ③ 화면을 돌려도 고른 탭 · 펼친 행 · 연 시트가 남는가

import { act, fireEvent, within } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { useScreenNavigation } from '../../../hooks/useScreenNavigation'
import {
  공유계열,
  공유항목,
  대표_캐릭터,
  메이플ID한도,
  빈_뷰모델,
  뷰모델,
  스케줄목록,
  이번주수익,
  수익캐릭터셋,
  한도줄,
} from '../widgets/__tests__/widget-fixture'
import { 태블릿_창, 폰_창으로 } from '../widgets/__tests__/tablet-window'
import { WidgetGrid } from '../WidgetGrid'

jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: jest.fn() }))
// 시트 안은 시트 테스트가 본다. 여기서는 돌린 뒤에도 열려 있는지만 본다.
jest.mock('../FigureMotionSheet', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { FigureMotionSheet: () => <View testID="figure-motion-sheet" /> }
})
jest.mock('../QuickLinksSheet', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  return { QuickLinksSheet: () => <View testID="quick-links-sheet" /> }
})

const navigate = jest.fn()

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

const 채운_뷰모델 = 뷰모델({
  representative: 대표_캐릭터,
  schedule: 스케줄목록(6),
  weeklyIncome: 이번주수익(수익캐릭터셋()),
  crystalLimits: [메이플ID한도([한도줄()], 'maple-a'), 메이플ID한도([한도줄()], 'maple-b')],
  sharedContentsByMapleId: [{ accountId: null, name: '', groups: [공유계열('monster_park', [공유항목('일일')])] }],
})

async function 격자(data = 채운_뷰모델): Promise<Rendered> {
  return renderOverlay(<WidgetGrid data={data} />)
}

function 줄마다(view: Rendered): string[][] {
  return view
    .getAllByTestId(/^widget-row-/)
    .map((row) => within(row).getAllByTestId(/^widget-tile-/).map((tile) => String(tile.props.testID).replace('widget-tile-', '')))
}

function 폭(view: Rendered, testID: string): unknown {
  return flattenStyle(view.getByTestId(testID).props.style).width
}

async function 누르기(target: Parameters<typeof fireEvent.press>[0]): Promise<void> {
  await act(async () => {
    fireEvent.press(target)
  })
}

// 초기화까지 타일이 1초마다 다시 그려서 시계를 멈춰 둔다.
beforeEach(() => {
  jest.useFakeTimers()
  jest.mocked(useScreenNavigation).mockReturnValue({
    navigate,
    dispatch: jest.fn(),
    getParent: () => undefined,
  } as unknown as ReturnType<typeof useScreenNavigation>)
})

afterEach(async () => {
  await 폰_창으로()
  jest.clearAllMocks()
  jest.useRealTimers()
})

const 회차 = {
  appointmentId: 'p1',
  dateKey: '2099-01-01',
  timeKst: '21:00',
  endClock: '22:00',
  startsAtMs: Date.parse('2099-01-01T12:00:00Z'),
  endsAtMs: Date.parse('2099-01-01T13:00:00Z'),
  groups: [{ ocid: 'a', name: '낟낟', imageUrl: null, worldKey: null, bosses: [{ bossKey: 'limbo', difficulty: 'hard' as const, ocid: 'a' }] }],
  leadMinutes: 30,
  repeats: false,
}

describe('세로', () => {
  beforeEach(() => 태블릿_창('세로'))

  it('초기화까지가 카드 한 줄이고, 최고가와 가격 미입력이 수입 아래에 나란히 선다', async () => {
    expect(줄마다(await 격자({ ...채운_뷰모델, nextParty: [회차] }))).toEqual([
      ['representative-character'],
      ['reset-countdown'],
      ['quick-links', 'maspi'],
      ['shared-contents'],
      ['crystal-limit'],
      ['remaining-schedule'],
      ['next-party-schedule'],
      ['weekly-income'],
      ['top-valuable-item', 'unpriced-drops'],
    ])
  })

  // 본문 폭은 820 − 24 × 2 = 772 이고 타일 사이는 16 이다.
  it('한 줄 위젯은 본문 폭을 다 쓰고, 나란한 위젯은 2:1 이나 1:1 로 나눈다', async () => {
    const view = await 격자()

    expect(폭(view, 'widget-tile-remaining-schedule')).toBe(772)
    expect(폭(view, 'widget-tile-quick-links')).toBe(504)
    expect(폭(view, 'widget-tile-maspi')).toBe(252)
    expect(폭(view, 'widget-tile-top-valuable-item')).toBe(378)
    expect(폭(view, 'widget-tile-unpriced-drops')).toBe(378)
  })

  it('대표 캐릭터만 카드 없이 배경 위에 선다', async () => {
    const view = await 격자()

    expect(view.queryByTestId('widget-card-representative-character')).toBeNull()
    expect(view.getByTestId('widget-card-reset-countdown')).toBeTruthy()
  })
})

describe('가로', () => {
  beforeEach(() => 태블릿_창('가로'))

  it('초기화까지가 대표 캐릭터 줄에 들고, 결정석 판매 · 최고가 · 가격 미입력이 오른쪽 칸으로 간다', async () => {
    expect(줄마다(await 격자({ ...채운_뷰모델, nextParty: [회차] }))).toEqual([
      ['representative-character', 'reset-countdown'],
      ['quick-links', 'maspi'],
      ['shared-contents', 'crystal-limit'],
      ['remaining-schedule'],
      ['next-party-schedule'],
      ['weekly-income', 'top-valuable-item', 'unpriced-drops'],
    ])
  })

  // 본문 폭은 1040 이고 타일 사이는 16 이다.
  it('나란한 위젯은 2:1 로 나누고, 최고가와 가격 미입력은 1 의 칸에 위아래로 쌓인다', async () => {
    const view = await 격자()

    expect(폭(view, 'widget-tile-shared-contents')).toBeCloseTo(682.67, 1)
    expect(폭(view, 'widget-tile-crystal-limit')).toBeCloseTo(341.33, 1)
    expect(폭(view, 'widget-tile-weekly-income')).toBeCloseTo(682.67, 1)

    const 쌓은_칸 = view.getByTestId('widget-stack')
    expect(flattenStyle(쌓은_칸.props.style)).toMatchObject({ gap: 16 })
    expect(폭(view, 'widget-stack')).toBeCloseTo(341.33, 1)
    expect(within(쌓은_칸).getAllByTestId(/^widget-tile-/)).toHaveLength(2)
  })

  // 숫자 타일이 배경 그림 위에 바로 선다. 카드가 있으면 대표 캐릭터 줄이 둘로 갈려 보인다.
  it('대표 캐릭터 줄에는 카드가 없다', async () => {
    const view = await 격자()

    expect(view.queryByTestId('widget-card-representative-character')).toBeNull()
    expect(view.queryByTestId('widget-card-reset-countdown')).toBeNull()
  })
})

describe('다음 파티 스케줄', () => {
  it.each(['세로', '가로'] as const)('%s. 보여 줄 회차도 정할 파티도 없으면 맨 아래 줄로 간다', async (방향) => {
    await 태블릿_창(방향)
    const 줄 = 줄마다(await 격자({ ...빈_뷰모델, nextParty: [] }))

    expect(줄.at(-1)).toEqual(['next-party-schedule'])
    expect(줄.filter((row) => row.includes('next-party-schedule'))).toHaveLength(1)
  })
})

describe('타일 누르기', () => {
  it.each([
    ['maspi', 'UtilityMaspi'],
    ['top-valuable-item', 'DropPrice'],
    ['unpriced-drops', 'DropPrice'],
  ])('%s 타일은 %s 화면을 연다', async (id, 화면) => {
    await 태블릿_창('가로')
    const view = await 격자()
    await 누르기(within(view.getByTestId(`widget-tile-${id}`)).getAllByRole('button')[0])

    expect(navigate).toHaveBeenCalledWith(화면)
  })

  it('결정석 판매 타일은 보스 수익을 연다', async () => {
    await 태블릿_창('세로')
    const view = await 격자()
    await 누르기(within(view.getByTestId('widget-tile-crystal-limit')).getByRole('button'))

    expect(navigate).toHaveBeenCalledWith('Main', { screen: 'LedgerSubs', params: { screen: 'Profit' } }, { pop: true })
  })
})

// 세로와 가로를 다른 컴포넌트로 그리면 돌리는 순간 새로 마운트되어 고른 것이 처음으로 돌아간다.
describe('화면을 돌려도 남는 것', () => {
  it('남은 스케줄의 탭과 펼친 행', async () => {
    await 태블릿_창('세로')
    const view = await 격자()
    await 누르기(within(view.getByTestId('widget-remaining-schedule')).getByLabelText('주간'))
    await 누르기(view.getAllByTestId('schedule-toggle')[0])
    expect(view.getByTestId('schedule-detail')).toBeTruthy()

    await 태블릿_창('가로')
    expect(within(view.getByTestId('widget-remaining-schedule')).getByLabelText('주간').props.accessibilityState?.selected).toBe(true)

    await 태블릿_창('세로')
    expect(within(view.getByTestId('widget-remaining-schedule')).getByLabelText('주간').props.accessibilityState?.selected).toBe(true)
    expect(view.getAllByTestId('schedule-detail')).toHaveLength(1)
  })

  it('이번 주 수입의 세그먼트', async () => {
    await 태블릿_창('가로')
    const view = await 격자()
    await 누르기(within(view.getByTestId('widget-weekly-income')).getByLabelText('지출'))
    await 태블릿_창('세로')

    expect(within(view.getByTestId('widget-weekly-income')).getByLabelText('지출').props.accessibilityState?.selected).toBe(true)
  })

  it('대표 캐릭터의 동작 시트와 빠른 이동의 편집 시트', async () => {
    await 태블릿_창('세로')
    const view = await 격자()
    await 누르기(view.getByTestId('representative-figure-press'))
    await 누르기(view.getByLabelText('빠른 이동 편집'))
    await 태블릿_창('가로')

    expect(view.getByTestId('figure-motion-sheet')).toBeTruthy()
    expect(view.getByTestId('quick-links-sheet')).toBeTruthy()
  })
})
