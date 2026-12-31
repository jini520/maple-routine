// 시트의 보스 목록. 캐릭터 카드마다 그 캐릭터의 보스 고리가 늘어서고, 차례는 그 카드 안에서만 바꾼다.
import { fireEvent, within } from '@testing-library/react-native'

import { flattenStyle, renderAtom, 기본테마 } from '../../../components/__tests__/render-atom'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { AppointmentBossList, type AppointmentBossListProps } from '../AppointmentBossList'
import { CARD_GAP, bossCardSlotWidth } from '../boss-card-metrics'

let mock묶음프롭: Record<string, unknown>[] = []

// 정렬 라이브러리는 받은 프롭만 붙들고 고리는 그대로 그린다.
jest.mock('react-native-sortables', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    default: {
      Flex: (props: Record<string, unknown> & { children?: React.ReactNode }) => {
        mock묶음프롭.push(props)
        return React.createElement(React.Fragment, null, props.children)
      },
    },
  }
})

const 보스: PartyAppointmentBoss[] = [
  { bossKey: 'limbo', difficulty: 'hard', ocid: 'a' },
  { bossKey: 'jupiter', difficulty: 'normal', ocid: 'b' },
  { bossKey: 'kaling', difficulty: 'normal', ocid: 'a' },
]

function props(overrides: Partial<AppointmentBossListProps> = {}): AppointmentBossListProps {
  return {
    bosses: 보스,
    names: new Map([['a', '낟낟'], ['b', '낟넘']]),
    faces: new Map(),
    onChange: jest.fn(),
    onAdd: jest.fn(),
    ...overrides,
  }
}

describe('AppointmentBossList', () => {
  beforeEach(() => {
    mock묶음프롭 = []
  })

  it('캐릭터마다 카드 하나에 이름 하나와 보스 고리가 처음 고른 순서로 선다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const cards = view.getAllByTestId('appointment-boss-card')
    const portraitsOf = (card: (typeof cards)[number]): unknown[] =>
      within(card).getAllByLabelText(/^(림보|유피테르|카링)$/).map((node) => node.props['aria-label'] ?? node.props.accessibilityLabel)
    expect(cards.map(portraitsOf)).toEqual([['림보', '카링'], ['유피테르']])
    expect(within(cards[0]!).getAllByText('낟낟')).toHaveLength(1)
    expect(within(cards[1]!).getAllByText('낟넘')).toHaveLength(1)
    expect(flattenStyle(cards[0]!.props.style).backgroundColor).toBe(기본테마.surface)
  })

  // 회차 카드처럼 보스는 초상으로, 난이도는 고리와 배지로 읽는다.
  it('보스 이름은 적지 않고 난이도 배지를 고리마다 단다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    expect(view.queryByText(/림보|유피테르|카링/)).toBeNull()
    expect(view.getAllByTestId('boss-ring-stroke', { includeHiddenElements: true })).toHaveLength(3)
    expect(view.getAllByText(/^(하드|노멀)$/).map((node) => node.props.children)).toEqual(['하드', '노멀', '노멀'])
  })

  // 카드 안의 고리가 곧 그 캐릭터의 보스 수다.
  it('보스 수는 맨 위에 전부만 적고 캐릭터마다는 적지 않는다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    expect(view.getAllByText(/^보스/).map((node) => [node.props.children].flat().join(''))).toEqual(['보스 3', '보스 추가'])
  })

  it('`✕` 는 누른 보스만 빼고, 보이는 원보다 넓은 34 를 누를 수 있다', async () => {
    const onChange = jest.fn()
    const view = await renderAtom(<AppointmentBossList {...props({ onChange })} />)

    const remove = view.getByLabelText('낟낟 림보 빼기')
    const { width, height } = flattenStyle(remove.props.style)
    expect([Number(width) + remove.props.hitSlop * 2, Number(height) + remove.props.hitSlop * 2]).toEqual([34, 34])

    await fireEvent.press(remove)

    expect(onChange.mock.calls[0][0].map((boss: PartyAppointmentBoss) => boss.bossKey)).toEqual(['jupiter', 'kaling'])
  })

  it('끌어서 바꾸는 차례는 그 캐릭터 카드 안에서만이다', async () => {
    const onChange = jest.fn()
    await renderAtom(<AppointmentBossList {...props({ onChange })} />)

    const 낟낟줄 = mock묶음프롭[0]!
    ;(낟낟줄.onDragEnd as (p: { fromIndex: number; toIndex: number }) => void)({ fromIndex: 0, toIndex: 1 })

    expect(onChange.mock.calls[0][0].map((boss: PartyAppointmentBoss) => boss.bossKey)).toEqual(['kaling', 'limbo', 'jupiter'])
  })

  it('상세(읽기 모드)도 같은 카드이고 빼기와 끌기가 없다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props({ readOnly: true })} />)

    expect(view.getAllByTestId('appointment-boss-card')).toHaveLength(2)
    expect(view.getAllByTestId('boss-ring')).toHaveLength(3)
    expect(view.queryByLabelText(/빼기$/)).toBeNull()
    expect(view.queryByLabelText('보스 추가')).toBeNull()
    expect(mock묶음프롭).toHaveLength(0)
  })
})

// 둘씩 놓는 판단은 줄바꿈 상자가 한다. 자리는 반 폭보다 작아지지 않고 한 줄을 넘지 않는다.
describe('AppointmentBossList: 한 줄에 카드 둘', () => {
  it('카드 자리는 반 폭과 한 줄 사이이고, 고리를 한 줄에 놓을 폭을 바란다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const slots = view.getAllByTestId('appointment-boss-slot').map((slot) => flattenStyle(slot.props.style))
    expect(slots.map(({ width }) => width)).toEqual([bossCardSlotWidth(2), bossCardSlotWidth(1)])
    for (const slot of slots) expect(slot).toMatchObject({ flexGrow: 1, minWidth: '50%', maxWidth: '100%' })
  })

  // `flex: 1` 은 기준 크기가 0 이라, 보스를 빼거나 더해 다시 배치할 때 카드가 0 높이로 접힌다.
  it('짝의 높이에 맞춰 늘어나는 카드도 기준 높이는 내용이다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const card = flattenStyle(view.getAllByTestId('appointment-boss-card')[0]!.props.style)
    expect(card).toMatchObject({ flexGrow: 1 })
    expect([card.flex, card.flexBasis]).toEqual([undefined, undefined])
  })

  it.each([
    // 폰의 시트는 화면 양옆에서 10 씩 들어간다.
    ['폭 390 의 폰', 370, 2],
    ['폭 360 의 폰', 340, 1],
    ['태블릿', 640, 4],
  ])('%s 시트(폭 %i)의 반 폭에는 보스가 %i 까지인 카드가 든다', (_, sheetWidth, most) => {
    const half = (sheetWidth - 16 * 2 + CARD_GAP) / 2

    expect(bossCardSlotWidth(most)).toBeLessThanOrEqual(half)
    expect(bossCardSlotWidth(most + 1)).toBeGreaterThan(half)
  })
})
