// 보스 고르기 본문. 파티 스케줄과 주간 보스 수입 계산기가 함께 쓴다.
import { fireEvent, within } from '@testing-library/react-native'
import { processColor, Text } from 'react-native'

import { flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { difficultyBadgeStyle } from '../../../atoms'
import { BossPickerBody, type BossPickerBodyProps } from '../BossPickerBody'

const 슬라임: PickerTile = { bossKey: 'guardian_angel_slime', difficulty: 'chaos' }
const 카링: PickerTile = { bossKey: 'kaling', difficulty: 'normal' }
const 자쿰: PickerTile = { bossKey: 'zakum', difficulty: 'chaos' }
const 숨김포함 = { includeHiddenElements: true } as const

function props(over: Partial<BossPickerBodyProps> = {}): BossPickerBodyProps {
  return {
    character: <Text>낟낟</Text>,
    groups: [
      { key: 'scheduler', label: '스케줄러', tiles: [슬라임, 카링] },
      { key: 'all', label: '모든 보스', tiles: [자쿰], onlyWithAll: true },
    ],
    selectedDifficulty: (tile) => (tile.bossKey === 'guardian_angel_slime' ? 'chaos' : null),
    onPressTile: jest.fn(),
    ...over,
  }
}

describe('BossPickerBody', () => {
  it('첫 줄에 여는 쪽이 준 캐릭터 자리와 모든 보스 토글이 선다', async () => {
    const view = await renderAtom(<BossPickerBody {...props()} />)

    expect(view.getByText('낟낟')).toBeTruthy()
    expect(view.getByLabelText('모든 보스')).toBeTruthy()
  })

  // 파티 스케줄은 드롭다운이 화면 폭을 다 쓴다. 토글을 한 줄에 두면 드롭다운이 좁아진다(사용자 지적).
  it('토글을 아랫줄에 두라고 하면 캐릭터 줄에 토글이 없다', async () => {
    const view = await renderAtom(<BossPickerBody {...props({ toggleBelow: true })} />)

    expect(within(view.getByTestId('boss-picker-character-row')).queryByLabelText('모든 보스')).toBeNull()
    expect(view.getByLabelText('모든 보스')).toBeTruthy()
  })

  // 이름은 별칭이고 한 줄에 다 적는다. 말줄임으로 자르지 않는다.
  it('타일 이름은 별칭이고 말줄임으로 자르지 않는다', async () => {
    const view = await renderAtom(<BossPickerBody {...props()} />)

    const 이름 = view.getByText('가엔슬')
    expect(이름.props.numberOfLines).toBeUndefined()
  })

  it('고른 타일에만 덮은 색과 체크가 서고, 이름은 남고 선택됨 글자는 없다', async () => {
    const view = await renderAtom(<BossPickerBody {...props()} />)

    expect(view.getByTestId('boss-picker-check-guardian_angel_slime')).toBeTruthy()
    expect(view.queryByTestId('boss-picker-check-kaling')).toBeNull()
    expect(view.getByText('가엔슬')).toBeTruthy()
    expect(view.queryByText('선택됨')).toBeNull()
  })

  // 난이도 배지는 선택 줄에 있다. 타일에는 고리 색만 남긴다.
  it('고른 타일의 고리는 타일의 난이도가 아니라 고른 난이도의 색이고 배지는 없다', async () => {
    const view = await renderAtom(
      <BossPickerBody {...props({ selectedDifficulty: (tile) => (tile.bossKey === 'kaling' ? 'extreme' : null) })} />,
    )

    const 고리 = view.getAllByTestId('boss-ring-border', 숨김포함)
    expect(고리).toHaveLength(1)
    expect(고리[0]!.props.stroke.payload).toBe(processColor(difficultyBadgeStyle('extreme').border.borderColor as string))
    expect(within(view.getByLabelText('카링 빼기')).queryByText('익스트림')).toBeNull()
  })

  // 폭 360 화면의 타일은 약 57 이라 고리(59)를 그대로 두면 이웃한 두 고리가 겹친다.
  it('타일이 고리보다 좁으면 고른 초상과 고리만 타일 폭에 맞춰 줄인다', async () => {
    const view = await renderAtom(<BossPickerBody {...props()} />)
    const 배율 = (key: string): unknown => flattenStyle(view.getByTestId(`boss-picker-portrait-${key}`).props.style).transform

    await fireEvent(view.getByTestId('boss-picker-tiles-scheduler'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 284, height: 80 } } })
    expect(배율('guardian_angel_slime')).toEqual([{ scale: (284 / 5 - 2) / 59 }])
    expect(배율('kaling')).toBeUndefined()

    await fireEvent(view.getByTestId('boss-picker-tiles-scheduler'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 314, height: 80 } } })
    expect(배율('guardian_angel_slime')).toBeUndefined()
  })

  it('토글을 켜야 모든 보스 묶음이 보인다', async () => {
    const view = await renderAtom(<BossPickerBody {...props()} />)
    expect(view.queryByText('자쿰')).toBeNull()

    await fireEvent.press(view.getByLabelText('모든 보스'))

    expect(view.getByText('자쿰')).toBeTruthy()
  })

  // 계산기는 12개를 고르면 나머지를 고를 수 없다.
  it('잠긴 타일은 흐리고 눌러도 부르지 않는다', async () => {
    const onPressTile = jest.fn()
    const view = await renderAtom(
      <BossPickerBody {...props({ onPressTile, isLocked: (tile) => tile.bossKey === 'kaling' })} />,
    )

    const 잠긴타일 = view.getByLabelText('카링 고르기')
    expect(잠긴타일.props.accessibilityState.disabled).toBe(true)
    expect(flattenStyle(잠긴타일.props.style).opacity as number).toBeLessThan(1)
    await fireEvent.press(잠긴타일)
    expect(onPressTile).not.toHaveBeenCalled()
  })

  // 파티 스케줄은 같은 기간에 이미 넣은 보스를 알리기만 한다. 중복 저장은 막지 않는다.
  it('등록된 타일에만 등록됨 알약이 선다', async () => {
    const view = await renderAtom(<BossPickerBody {...props({ isRegistered: (tile) => tile.bossKey === 'kaling' })} />)

    expect(within(view.getByLabelText('카링 고르기')).getByText('등록됨')).toBeTruthy()
    expect(view.getAllByText('등록됨')).toHaveLength(1)
  })

  // 먼저 그리면 고리가 알약 글자를 가로지른다.
  it('고른 타일의 등록됨 알약은 고리보다 나중에 그린다', async () => {
    const view = await renderAtom(<BossPickerBody {...props({ isRegistered: () => true })} />)

    const 그린순서 = JSON.stringify(view.toJSON())
    expect(그린순서.indexOf('boss-ring-stroke')).toBeGreaterThan(-1)
    expect(그린순서.indexOf('등록됨')).toBeGreaterThan(그린순서.indexOf('boss-ring-stroke'))
  })

  // 흐리면 잠긴 타일과 같은 모양이라 고를 수 없다고 읽힌다.
  // 누른 결과는 초상을 잰 뒤에 오는데, jest 는 `measureInWindow` 를 부르지 않아 막혀 있지 않은지로 본다.
  it('등록된 타일도 흐리지 않고 누를 수 있다', async () => {
    const view = await renderAtom(<BossPickerBody {...props({ isRegistered: (tile) => tile.bossKey === 'kaling' })} />)

    const 등록된타일 = view.getByLabelText('카링 고르기')
    expect(flattenStyle(등록된타일.props.style).opacity).toBeUndefined()
    expect(등록된타일.props.accessibilityState.disabled).toBe(false)
  })
})
