// 회차 카드와 today 위젯의 캐릭터 칸. 머리(얼굴 · 월드 · 이름)와 보스 고리 한 줄이다.
import { fireEvent, type RenderResult } from '@testing-library/react-native'
import { Dimensions, StyleSheet } from 'react-native'

import { renderAtom } from '../../../components/__tests__/render-atom'
import { __resetTextScaleForTest, setTextScale } from '@maple-routine/core/features/text-size/scale'
import { BADGE_SPILL } from '../../../components/organisms/BossRingPortrait/boss-ring-box'
import { __resetNameWidthsForTest } from '../../../components/molecules/CharacterName/name-widths'
import { CELL_SIZES, characterSlotBasis } from '../character-cell-metrics'
import type { OccurrenceCharacter } from '../occurrence-characters'
import { OccurrenceCharacterCells } from '../OccurrenceCharacterCells'

function 캐릭터(name: string, overrides: Partial<OccurrenceCharacter> = {}): OccurrenceCharacter {
  return {
    ocid: `ocid-${name}`,
    name,
    imageUrl: null,
    worldKey: 'scania',
    bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: `ocid-${name}` }],
    ...overrides,
  }
}

/** 한글 9 · `M` 9.5 · 그 밖 6 인 가짜 잣대. 기준 글자(한글 네 글자)가 36 이다 */
function widthOf(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (char === 'M' ? 9.5 : /[가-힣]/.test(char) ? 9 : 6), 0)
}

/** 숨은 잣대 글자마다 기기가 잰 폭을 돌려준 것처럼 레이아웃 이벤트를 쏜다 */
async function 재기(view: RenderResult): Promise<void> {
  for (const probe of view.queryAllByTestId('character-name-probe', { includeHiddenElements: true })) {
    const text = String(probe.props.children)
    await fireEvent(probe, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: widthOf(text), height: 15 } } })
  }
}

function 이름글자(view: RenderResult): string[] {
  return view.getAllByTestId('character-name').map((node) => String(node.props.children))
}

beforeEach(() => {
  __resetNameWidthsForTest()
  __resetTextScaleForTest()
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('OccurrenceCharacterCells', () => {
  // 보스는 초상으로, 난이도는 고리 색과 배지로 읽는다(사용자 지정).
  it('캐릭터마다 칸 하나에 이름과 보스 초상 · 난이도 배지를 그리고 보스 이름은 적지 않는다', async () => {
    const view = await renderAtom(
      <OccurrenceCharacterCells
        characters={[
          캐릭터('낟낟', {
            bosses: [
              { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-낟낟' },
              { bossKey: 'jupiter', difficulty: 'normal', ocid: 'ocid-낟낟' },
            ],
          }),
          캐릭터('낟넘'),
        ]}
      />,
    )

    expect(view.getAllByTestId('occurrence-character-cell')).toHaveLength(2)
    expect(view.getAllByTestId('boss-ring')).toHaveLength(3)
    expect(view.getAllByLabelText('림보')).toHaveLength(2)
    expect(view.queryByText('림보')).toBeNull()
    expect(view.getAllByText('하드')).toHaveLength(2)
    expect(view.getByText('노멀')).toBeTruthy()
  })

  it('재기 전에는 이름을 숨겨 두고, 잰 뒤에 보인다', async () => {
    const view = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('낟낟')]} />)

    expect(StyleSheet.flatten(view.getByTestId('character-name').props.style).opacity).toBe(0)

    await 재기(view)

    expect(StyleSheet.flatten(view.getByTestId('character-name').props.style).opacity).toBeUndefined()
  })

  // 다섯 글자는 3 · 2, 여섯 글자는 3 · 3 이다(사용자 지정).
  it('칸보다 넓은 이름은 잰 폭으로 반에서 나눠 두 줄로 적는다', async () => {
    const view = await renderAtom(
      <OccurrenceCharacterCells characters={[캐릭터('세나'), 캐릭터('가나다라마'), 캐릭터('abcdefg')]} />,
    )

    await 재기(view)

    expect(이름글자(view)).toEqual(['세나', '가나다\n라마', 'abcd\nefg'])
  })

  // 세 줄로 늘리지 않는다. 둘째 줄은 칸 폭 안에서 말줄임으로 자른다.
  it('반으로 나눠도 넘치면 둘째 줄을 칸 폭에서 말줄임으로 자른다', async () => {
    const view = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('MMMMMMMMMMMM')]} />)

    await 재기(view)

    const name = view.getByTestId('character-name')
    expect(String(name.props.children)).toBe('MMM\nMMMMMMMMM')
    expect(name.props.numberOfLines).toBe(2)
    expect(name.props.ellipsizeMode).toBe('tail')
    expect(StyleSheet.flatten(name.props.style).width).toBe(widthOf('가나다라'))
  })

  it('같은 글자 크기에서 한 번 잰 이름은 다시 재지 않는다', async () => {
    const first = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('가나다라마')]} />)
    await 재기(first)
    await first.unmount()

    const again = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('가나다라마')]} />)

    expect(again.queryAllByTestId('character-name-probe', { includeHiddenElements: true })).toHaveLength(0)
    expect(이름글자(again)).toEqual(['가나다\n라마'])
  })

  // 둘씩 놓는 판단은 줄바꿈 상자가 한다. 칸 자리는 반 칸보다 작아지지 않고 한 줄을 넘지 않아서, 한 줄에 셋이 서거나 옆으로
  // 넘치지 않는다.
  it('칸 자리는 반 칸과 한 줄 사이의 폭이다', async () => {
    const view = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('낟낟'), 캐릭터('낟넘')]} />)

    for (const slot of view.getAllByTestId('occurrence-character-slot')) {
      const style = StyleSheet.flatten(slot.props.style)
      expect(style.minWidth).toBe('50%')
      expect(style.maxWidth).toBe('100%')
    }
  })

  // flexBasis 는 Yoga 가 처음 계산한 기준 폭을 기억하고 Fabric 이 그 기억을 지우지 않아, 이름 칸을 재기 전의 짝이 남는다.
  // 앱을 처음 켜면 보스 둘인 캐릭터끼리 한 줄에 둘씩 섰다(사용자 지적).
  it('칸 자리가 바라는 폭은 width 로 주고, 이름 칸 폭을 잰 뒤 그 폭으로 바뀐다', async () => {
    const view = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('낟낟')]} />)
    const slotStyle = () => StyleSheet.flatten(view.getByTestId('occurrence-character-slot').props.style)
    expect(slotStyle().width).toBe(characterSlotBasis(1, 0))

    await 재기(view)

    expect(slotStyle().width).toBe(characterSlotBasis(1, widthOf('가나다라')))
    expect(slotStyle().flexBasis).toBeUndefined()
  })

  // 보드 열에서는 고리와 칸 좌우 여백을 줄인 작은 칸을 쓴다(사용자 선택).
  it('작은 칸은 작은 고리를 그리고 그 치수로 칸 자리의 폭을 정한다', async () => {
    const view = await renderAtom(<OccurrenceCharacterCells compact characters={[캐릭터('낟낟')]} />)
    await 재기(view)

    expect(StyleSheet.flatten(view.getByTestId('boss-ring').props.style).width).toBe(CELL_SIZES.compact.ringWidth)
    const slot = view.getByTestId('occurrence-character-slot')
    expect(StyleSheet.flatten(slot.props.style).width).toBe(characterSlotBasis(1, widthOf('가나다라'), 'compact'))
  })

  // 배지 자리를 고리 폭에 묶으면 작은 칸의 `익스트림` 이 두 줄이 된다(사용자 지적). 넓힌 대신 옆 배지와 겹치지 않게 글자
  // 배수를 묶는다.
  it('난이도 배지 자리는 고리보다 넓고, 작은 칸의 배지 글자는 크게 단계까지만 커진다', async () => {
    // 좁은 폰은 글자 배수의 상한이 크게 단계보다 낮다.
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 440, height: 956, scale: 3, fontScale: 1 })
    setTextScale(1.2)
    const view = await renderAtom(
      <OccurrenceCharacterCells
        compact
        characters={[캐릭터('낟낟', { bosses: [{ bossKey: 'limbo', difficulty: 'extreme', ocid: 'ocid-낟낟' }] })]}
      />,
    )

    const badgeSlot = StyleSheet.flatten(view.getByTestId('boss-ring-badge').props.style)
    expect([badgeSlot.left, badgeSlot.right]).toEqual([-BADGE_SPILL, -BADGE_SPILL])
    expect(StyleSheet.flatten(view.getByText('익스트림').props.style).fontSize).toBeCloseTo(9 * 1.1)
  })
})

/** 창 크기. 그리기 전에 부른다 */
function 창(width: number, height: number): void {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 2, fontScale: 1 })
}

describe('OccurrenceCharacterCells: 태블릿', () => {
  const 보스여럿 = (name: string, count: number): OccurrenceCharacter =>
    캐릭터(name, {
      bosses: ['limbo', 'jupiter', 'kaling', 'lotus', 'lucid'].slice(0, count).map((bossKey) => ({ bossKey, difficulty: 'hard', ocid: `ocid-${name}` })),
    })
  const 폭들 = (view: RenderResult): number[] =>
    view.getAllByTestId('occurrence-character-slot').map((slot) => parseFloat(String(StyleSheet.flatten(slot.props.style).width)))

  it.each([
    [820, 1180, 3],
    [1180, 820, 4],
  ])('창 %i × %i 에서 한 줄에 %i칸이다', async (width, height, columns) => {
    창(width, height)
    const view = await renderAtom(<OccurrenceCharacterCells characters={['가', '나', '다', '라'].map((name) => 캐릭터(name))} />)
    await 재기(view)

    for (const slot of 폭들(view)) expect(Math.floor(100 / slot)).toBe(columns)
  })

  it('고리가 한 열에 들지 않는 칸은 두 열을 차지한다', async () => {
    창(820, 1180)
    const view = await renderAtom(<OccurrenceCharacterCells characters={[캐릭터('가'), 보스여럿('나', 5)]} />)
    await 재기(view)

    const [one, two] = 폭들(view)
    expect(two).toBeCloseTo(one! * 2, 1)
  })

  // 보드 열은 폭이 292 그대로라 태블릿에서도 폰의 규칙이다.
  it('작은 칸은 태블릿에서도 폰과 같다', async () => {
    창(1180, 820)
    const view = await renderAtom(<OccurrenceCharacterCells compact characters={[캐릭터('낟낟')]} />)
    await 재기(view)

    expect(StyleSheet.flatten(view.getByTestId('occurrence-character-slot').props.style).minWidth).toBe('50%')
  })
})
