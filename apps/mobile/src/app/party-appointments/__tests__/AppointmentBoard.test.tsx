import { fireEvent, within } from '@testing-library/react-native'
import { Dimensions, ScrollView, StyleSheet } from 'react-native'

import { leavePage } from '../../../components/__tests__/leave-page'
import { TestPage } from '../../../components/__tests__/TestPage'
import { renderAtom } from '../../../components/__tests__/render-atom'
import { occurrencesInWeek } from '@maple-routine/core/features/party-appointments/occurrences'
import { weekTimeline } from '@maple-routine/core/features/party-appointments/timeline'
import { capTextScale, TEXT_SIZE_SCALE, TEXT_SIZES } from '@maple-routine/core/lib/text-size'
import type { PartyAppointment } from '@maple-routine/core/types/party-appointment'
import { resolveScreenLayout } from '../../../lib/resolve-screen-layout'
import { AppointmentBoard, type AppointmentBoardProps } from '../AppointmentBoard'
import { boardLaneWidthOf } from '../board-metrics'
import { CELL_SIZES, characterCellMinWidth, characterSlotBasis, PAIR_GAP } from '../character-cell-metrics'

function once(id: string, dateKey: string, timeKst: string): PartyAppointment {
  return {
    id,
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
    timeKst,
    durationMinutes: 60,
    leadMinutes: null,
    schedule: { type: 'once', dateKey },
    exceptions: {},
  }
}

// 2026-10-22 는 목요일이고 그 리셋 주의 시작이다. 지금은 토요일 10/24 18:40(KST).
const WEEK = '2026-10-22'
const NOW = Date.parse('2026-10-24T18:40:00+09:00')

function props(appointments: PartyAppointment[], overrides: Partial<AppointmentBoardProps> = {}): AppointmentBoardProps {
  return {
    days: weekTimeline(occurrencesInWeek(appointments, WEEK), WEEK, NOW, new Set()),
    todayKey: '2026-10-24',
    weekLabel: '이번 주',
    nowMs: NOW,
    characters: new Map([['ocid-1', { name: '낟낟', imageUrl: null, worldKey: 'scania' }]]),
    onPressOccurrence: jest.fn(),
    ...overrides,
  }
}

describe('AppointmentBoard', () => {
  it('요일 일곱 열이고, 열 머리에 회차 수를 적고, 빈 열은 스케줄 없음이다', async () => {
    const view = await renderAtom(
      <AppointmentBoard {...props([once('a', '2026-10-24', '21:00'), once('b', '2026-10-24', '23:00')])} />,
    )

    const lanes = view.getAllByTestId('board-lane')
    expect(lanes).toHaveLength(7)
    expect(within(lanes[2]!).getByText('2개')).toBeTruthy()
    expect(within(lanes[2]!).getAllByTestId('occurrence-card')).toHaveLength(2)
    expect(within(lanes[0]!).getByText('스케줄 없음')).toBeTruthy()
  })

  it('페이지를 떠나면 처음 자리(오늘 열)로 돌린다', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo')
    const view = await renderAtom(<TestPage><AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} /></TestPage>)
    const { x } = view.getByTestId('board-scroll').props.contentOffset as { x: number }
    expect(x).toBeGreaterThan(0)

    await leavePage()

    expect(scrollTo).toHaveBeenCalledWith({ x, animated: false })
    scrollTo.mockRestore()
  })

  it('자정을 넘는 회차는 시작 날 열에만 카드가 서고, 다음 날 열 머리 줄에는 남은 부분이 막대로 선다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '23:30')])} />)

    const lanes = view.getAllByTestId('board-lane')
    expect(within(lanes[3]!).queryAllByTestId('occurrence-card')).toHaveLength(0)
    expect(within(lanes[3]!).getAllByTestId('board-strip-bar')).toHaveLength(1)
  })

  it('지금 선은 오늘 열의 머리 줄에만 있다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-25', '21:00')])} />)

    expect(view.getAllByTestId('board-strip-now')).toHaveLength(1)
  })

  it('그 주에 스케줄이 하나도 없으면 열 대신 빈 상태다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([])} />)

    expect(view.queryAllByTestId('board-lane')).toHaveLength(0)
    expect(view.getByText('이번 주 파티 스케줄이 없어요')).toBeTruthy()
  })

  // 열 폭이 화면 폭을 따르므로, 처음 자리도 그린 열 폭으로 계산해야 오늘 열이 왼쪽에 온다.
  it('이번 주를 열면 그린 열 폭만큼 넘겨 오늘 열 앞에서 연다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} />)

    const laneWidth = StyleSheet.flatten(view.getAllByTestId('board-lane')[0]!.props.style)?.width as number
    expect(view.getByTestId('board-scroll').props.contentOffset).toEqual({ x: 2 * (laneWidth + 8) - 20, y: 0 })
  })

  it('보드의 캐릭터 칸은 작은 고리를 쓴다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} />)

    expect(StyleSheet.flatten(view.getByTestId('boss-ring').props.style)?.width).toBe(CELL_SIZES.compact.ringWidth)
  })

  it('카드를 누르면 그 회차로 부른다', async () => {
    const onPressOccurrence = jest.fn()
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')], { onPressOccurrence })} />)

    await fireEvent.press(view.getByTestId('occurrence-card'))

    expect(onPressOccurrence).toHaveBeenCalledWith(expect.objectContaining({ dateKey: '2026-10-24' }))
  })

  // 앱에는 뾰족한 모서리를 두지 않는다(사용자 지정). 열 머리의 24시간 줄은 높이가 낮아 작은 반경이면 각져 보인다.
  it('열 머리 24시간 줄의 바탕과 막대는 양 끝이 둥근 알약이다', async () => {
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} />)

    const pieces = [...view.getAllByTestId('board-strip'), ...view.getAllByTestId('board-strip-bar')]
    for (const piece of pieces) {
      expect(StyleSheet.flatten(piece.props.style)?.borderRadius).toBe(9999)
    }
  })
})

/** 오늘 열로 열 때 그 열의 왼쪽에 서는 폭. 화면 여백 16 과 앞 열이 비치는 20 */
const TODAY_LEFT = 36

/** 그려진 열과 카드의 좌우 안쪽 여백 합. 열 폭에서 이것을 빼면 캐릭터 칸이 쓰는 폭이다 */
async function sidePaddingOf(): Promise<number> {
  const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} />)
  const lane = StyleSheet.flatten(view.getAllByTestId('board-lane')[0]!.props.style)
  const card = StyleSheet.flatten(view.getByTestId('occurrence-card').props.style)
  // 좌우와 위아래 여백이 다르면 방향별 값으로 풀린다.
  return 2 * (lane.padding as number) + ((card.paddingLeft ?? card.padding) as number) + ((card.paddingRight ?? card.padding) as number)
}

// 앱의 이름 칸은 Pretendard SemiBold 10 의 한글 네 글자다. 한 글자 1770/2048 em. 글자 크기는 화면 폭으로 상한이 걸린 값이 쓰인다.
function nameCellsOf(screen: number): number[] {
  return TEXT_SIZES.map((size) => 4 * 10 * (1770 / 2048) * capTextScale(TEXT_SIZE_SCALE[size], screen))
}

describe('보드 열 폭', () => {
  // 320 은 안드로이드의 가장 좁은 폭, 744 는 태블릿이다. 두 칸이 한 줄에 서려면 칸 자리가 바라는 폭 둘이 줄바꿈 상자(카드 안
  // 폭 + 간격)에 들어야 한다.
  it.each([320, 360, 375, 390, 402, 440, 744])(
    '폭 %i 화면에서 글자 크기가 무엇이든 보스 넷이 한 줄에 들고, 보스 하나인 캐릭터 둘이 한 줄에 서고, 오늘 열이 잘리지 않는다',
    async (screen) => {
      const inner = boardLaneWidthOf(screen) - (await sidePaddingOf())
      for (const nameCell of nameCellsOf(screen)) {
        expect(characterCellMinWidth(4, nameCell, 'compact')).toBeLessThanOrEqual(inner)
        expect(2 * characterSlotBasis(1, nameCell, 'compact')).toBeLessThanOrEqual(inner + PAIR_GAP)
      }
      expect(TODAY_LEFT + boardLaneWidthOf(screen)).toBeLessThanOrEqual(screen)
    },
  )
})

/** 창 크기. 그리기 전에 부른다 */
function 창(width: number, height: number): void {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
}

describe('AppointmentBoard: 태블릿', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  // 스크롤 셸이 본문 좌우에 비운 폭만큼 밖으로 나가야 넘기는 열이 화면 끝까지 보인다. 처음 위치가 그 폭을 따르면 화면을 돌릴 때
  // 값이 바뀌어 보던 요일을 잃는다.
  it('본문 여백 밖 화면 끝까지 이어지고, 이번 주를 여는 위치는 화면을 돌려도 같다', async () => {
    창(1180, 820)
    const view = await renderAtom(<AppointmentBoard {...props([once('a', '2026-10-24', '21:00')])} />)
    const board = view.getByTestId('board-scroll')
    const { bodyInsetPx } = resolveScreenLayout({ windowWidthPx: 1180, windowHeightPx: 820, insetRightPx: 0, platform: 'ios' })

    expect(StyleSheet.flatten(board.props.style)?.marginHorizontal).toBe(-bodyInsetPx)
    expect(StyleSheet.flatten(board.props.contentContainerStyle)?.paddingHorizontal).toBe(16 + bodyInsetPx)
    expect(StyleSheet.flatten(view.getAllByTestId('board-lane')[0]!.props.style)?.width).toBe(292)
    expect(board.props.contentOffset).toEqual({ x: 2 * (292 + 8) - 20, y: 0 })
  })
})
