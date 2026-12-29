/**
 * 하단바 한 행의 그림. 설정의 하단 탭 순서 페이지가 카드마다 하나씩 두고, 튜토리얼의 데모 화면이 하단바로 쓴다.
 *
 * 누를 수 없고 움직이지 않는다. 알약은 따로 안 고르면 맨 왼쪽 칸에 있다. 하위 행에서는 그 칸이 그룹을 처음 열 때 열리는 화면이다.
 * 치수 · 아이콘 · 색은 바와 같다. 유리는 쓰지 않고 유리가 없는 기기의 바와 같은 불투명 판으로 칠한다. 카드 위라 뒤에
 * 비칠 콘텐츠가 없다.
 */
import { View, type ViewStyle } from 'react-native'

import type { TutorialAnchor as TutorialAnchorName } from '@maple-routine/core/features/tutorial/steps'

import { BACK_CIRCLE, BAR_HEIGHT, BAR_PADDING, RAIL_BAR_WIDTH, resolveBarRowLayout } from '../../../lib/bottom-bar-metrics'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { FLOATING_PLATE_SHADOW } from '../../../lib/theme/floating-plate'
import { BAR_GROUPS, type GroupId } from '@maple-routine/core/navigation/bar-groups'
import type { TabRouteName } from '../../../navigation/routes'
import { TutorialAnchor } from '../../../lib/tutorial-anchor'
import { useThemeAppearance } from '../../../theme/context'
import { resolveBarColors } from './bar-colors'
import { BarBackGlyph, BarGlyph } from './BarGlyph'
import { PLATE_SHADOW } from './bar-shape'

export interface BarPreviewProps {
  items: readonly { id: GroupId | TabRouteName; label: string }[]
  /** 하위 행이면 바 왼쪽에 ← 원을 따로 두고, 바는 남은 폭을 네 칸으로 나눈다 */
  hasBack: boolean
  /** 그룹 행 바의 길이(가로 바는 폭, 세로 막대는 높이). 하위 행은 이 길이 안에 ← 원과 바를 함께 놓는다. */
  lengthPx: number
  /** 오른쪽 레일의 세로 막대인가 */
  vertical?: boolean
  /** 알약이 놓인 칸. 기본 맨 앞 */
  activeIndex?: number
  testID: string
}

/** 튜토리얼이 가리키는 칸 */
const TUTORIAL_ANCHORS: Readonly<Partial<Record<GroupId | TabRouteName, TutorialAnchorName>>> = {
  schedule: 'menu-schedule',
  utility: 'menu-utility',
  Inventory: 'menu-inventory',
}

/** 튜토리얼이 가리키는 하위 행. 그 행에 있는 페이지로 가른다 */
const ROW_ANCHORS: Readonly<Partial<Record<GroupId | TabRouteName, TutorialAnchorName>>> = {
  Appointments: 'schedule-pages',
  Profit: 'ledger-pages',
}

export function BarPreview(props: BarPreviewProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { vertical = false, activeIndex = 0 } = props
  const colors = resolveBarColors(definition)
  // 칸과 알약의 자리는 `BottomBar` 와 같은 함수에서 나온다. 그래야 그 바와 같은 그림이 된다.
  const row = resolveBarRowLayout({
    fullLengthPx: props.lengthPx,
    groupSlots: BAR_GROUPS.length,
    sub: props.hasBack,
    paddingPx: BAR_PADDING,
  })
  const thickness = vertical ? RAIL_BAR_WIDTH : BAR_HEIGHT
  /** 칸이 늘어선 방향의 시작과 길이, 그 옆 방향의 시작과 두께로 놓은 상자 */
  const box = (start: number, length: number, side: number, across: number): ViewStyle =>
    vertical
      ? { position: 'absolute', top: start, height: length, left: side, width: across }
      : { position: 'absolute', left: start, width: length, top: side, height: across }
  const slot = (index: number): ViewStyle =>
    box(row.firstCenterPx + index * row.spacingPx - row.pillLengthPx / 2, row.pillLengthPx, BAR_PADDING, thickness - BAR_PADDING * 2)
  const barShadow = boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW)
  const plate = { borderRadius: 999, backgroundColor: colors.bar, boxShadow: barShadow }
  const rowAnchor = props.items.flatMap(({ id }) => ROW_ANCHORS[id] ?? [])[0] ?? null

  return (
    <View
      testID={props.testID}
      style={vertical ? { width: thickness, height: props.lengthPx } : { width: props.lengthPx, height: thickness }}
    >
      {props.hasBack ? (
        <TutorialAnchor
          name="menu-back"
          className="items-center justify-center"
          style={[plate, box(0, BACK_CIRCLE, (thickness - BACK_CIRCLE) / 2, BACK_CIRCLE)]}
        >
          <BarBackGlyph color={colors.muted} />
        </TutorialAnchor>
      ) : null}
      <TutorialAnchor name={rowAnchor} style={[plate, box(row.offsetPx, row.lengthPx, 0, thickness)]}>
        <View
          style={[
            slot(activeIndex),
            { borderRadius: 999, backgroundColor: colors.pill, boxShadow: boxShadowOf(definition.shadowColor, PLATE_SHADOW) },
          ]}
        />
        {props.items.map((item, index) => (
          <TutorialAnchor
            key={item.id}
            name={TUTORIAL_ANCHORS[item.id] ?? null}
            className="items-center justify-center"
            style={slot(index)}
          >
            <BarGlyph id={item.id} label={item.label} active={index === activeIndex} accent={colors.accent} muted={colors.muted} />
          </TutorialAnchor>
        ))}
      </TutorialAnchor>
    </View>
  )
}
