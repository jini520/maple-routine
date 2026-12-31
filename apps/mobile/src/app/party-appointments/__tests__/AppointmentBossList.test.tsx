// 시트의 보스 목록. 보스는 캐릭터별로 묶이고, 차례는 그 묶음 안에서만 바꾼다.
import { within } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

import { flattenStyle, renderAtom, 기본테마 } from '../../../components/__tests__/render-atom'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { AppointmentBossList, type AppointmentBossListProps } from '../AppointmentBossList'

let mock묶음프롭: Record<string, unknown>[] = []

// 정렬 라이브러리는 받은 프롭만 붙들고 줄은 그대로 그린다.
jest.mock('react-native-sortables', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    default: {
      Grid: (props: { data: unknown[]; renderItem: (p: { item: unknown; index: number }) => React.ReactNode }) => {
        mock묶음프롭.push(props as unknown as Record<string, unknown>)
        return React.createElement(React.Fragment, null, ...props.data.map((item, index) => props.renderItem({ item, index })))
      },
      Handle: (props: { children: React.ReactNode }) => props.children,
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

  it('캐릭터마다 카드 하나에 이름 하나와 보스 줄이 처음 고른 순서로 선다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const cards = view.getAllByTestId('appointment-boss-card')
    const textsOf = (card: (typeof cards)[number]): unknown[] =>
      within(card).getAllByText(/^(낟낟|낟넘|림보|유피테르|카링)$/).map((node) => node.props.children)
    expect(cards.map(textsOf)).toEqual([['낟낟', '림보', '카링'], ['낟넘', '유피테르']])
    expect(flattenStyle(cards[0]!.props.style).backgroundColor).toBe(기본테마.surface)
  })

  // 카드 안의 줄이 곧 그 캐릭터의 보스 수다.
  it('보스 수는 맨 위에 전부만 적고 캐릭터마다는 적지 않는다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    expect(view.getAllByText(/^보스/).map((node) => [node.props.children].flat().join(''))).toEqual(['보스 3', '보스 추가'])
  })

  // 끄는 줄이 비치면 아래로 지나가는 줄의 글자와 겹쳐 보인다.
  it('끌 수 있는 줄은 카드와 같은 색을 깐다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const rows = view.getAllByTestId('appointment-boss-row')
    expect(rows).toHaveLength(3)
    for (const row of rows) expect(flattenStyle(row.props.style).backgroundColor).toBe(기본테마.surface)
  })

  it('끌어서 바꾸는 차례는 그 캐릭터 묶음 안에서만이다', async () => {
    const onChange = jest.fn()
    await renderAtom(<AppointmentBossList {...props({ onChange })} />)

    const 낟낟줄 = mock묶음프롭[0]!
    ;(낟낟줄.onDragEnd as (p: { fromIndex: number; toIndex: number }) => void)({ fromIndex: 0, toIndex: 1 })

    expect(onChange.mock.calls[0][0].map((boss: PartyAppointmentBoss) => boss.bossKey)).toEqual(['kaling', 'limbo', 'jupiter'])
  })

  it('상세(읽기 모드)도 같은 카드이고 손잡이와 빼기가 없다', async () => {
    const view = await renderAtom(<AppointmentBossList {...props({ readOnly: true })} />)

    const order = view.getAllByText(/^(낟낟|낟넘|림보|유피테르|카링)$/).map((node) => node.props.children)
    expect(order).toEqual(['낟낟', '림보', '카링', '낟넘', '유피테르'])
    expect(view.getAllByTestId('appointment-boss-card')).toHaveLength(2)
    expect(view.queryByTestId('drag-handle')).toBeNull()
    expect(view.queryByLabelText(/빼기$/)).toBeNull()
  })
})

describe('AppointmentBossList: 태블릿', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('캐릭터 묶음은 두 열이고 보스 추가는 그 아래 한 줄이다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1 })
    const view = await renderAtom(<AppointmentBossList {...props()} />)

    const row = view.getByTestId('appointment-boss-columns-row')
    expect(within(row).getByText('낟낟')).toBeTruthy()
    expect(within(row).getByText('낟넘')).toBeTruthy()
    expect(within(view.getByTestId('appointment-boss-columns')).queryByLabelText('보스 추가')).toBeNull()
    expect(view.getByLabelText('보스 추가')).toBeTruthy()
  })
})
