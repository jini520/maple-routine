/**
 * 펼치는 ＋ organism 의 브라우저 판. 앱처럼 하단 바 위 층(`BottomBarOverlay`)에 스크림 · 알약 줄 · ＋ 를 그린다
 *
 * 움직임은 옮기지 않고 접힌 끝과 펼친 끝을 그린다. 펼친 장면은 브라우저 판에만 있는 `initialOpen` 으로 연다. 알약 폭은 앱처럼 가장 긴 글자를
 * 재서 정하고, 재기 전에는 원 크기다. 자리는 `design-system/device.ts` 의 기기를 앱의 ＋ 자리 계산에 넣은 것이다
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react'

import type { SpeedDialAction, SpeedDialProps } from '../../../src/components/organisms/SpeedDial/SpeedDial'
import { OPEN_FAB_LABEL } from '../../../src/components/organisms/SpeedDial/fab-label'
import {
  DIAL_GAP_PX,
  DIAL_RISE_START_SCALE,
  FAB_OPEN_ROTATION_DEG,
  ICON_CIRCLE_PX,
  ICON_INSET_PX,
  LABEL_BOX_PX,
  PILL_HEIGHT_PX,
  PILL_ICON_SLOT_PX,
  pillWidth,
  riseOffsetPx,
} from '../../../src/components/organisms/SpeedDial/speed-dial-motion'
import { resolveBottomBarSpace } from '../../../src/lib/bottom-bar-metrics'
import { resolveFabPlacement } from '../../../src/lib/fab-metrics'
import { DESIGN_BAR_EDGE, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { PlusIcon } from '../atoms/Icon'
import { IconBadge } from '../atoms/IconBadge'
import { Text } from '../atoms/Text'
import { Fab } from '../molecules/Fab'
import { BottomBarOverlay } from './BottomBar'

function DialPill(props: {
  action: SpeedDialAction
  index: number
  count: number
  width: number
  isOpen: boolean
  onMeasure: (key: string, width: number) => void
  onPress: () => void
}): React.JSX.Element {
  const { action, onMeasure } = props
  const { definition } = useThemeAppearance()
  const label = useRef<HTMLDivElement>(null)
  // 펼침 정도. 솟음 · 늘어남 · 이름이 모두 끝난 값(1)이거나 시작 전 값(0)이다
  const step = props.isOpen ? 1 : 0
  const offset = riseOffsetPx(props.count - 1 - props.index)

  useLayoutEffect(() => {
    if (label.current !== null) onMeasure(action.key, label.current.getBoundingClientRect().width)
  }, [action.key, action.label, action.description, onMeasure])

  return (
    <Pressable
      testID={`speed-dial-row-${action.key}`}
      role="button"
      aria-label={action.accessibilityLabel ?? action.label}
      disabled={!props.isOpen}
      onPress={props.onPress}
      className="items-end"
      style={props.isOpen ? undefined : { pointerEvents: 'none' }}
    >
      <View
        style={{
          opacity: step,
          transform: [{ translateY: (1 - step) * offset }, { scale: DIAL_RISE_START_SCALE + step * (1 - DIAL_RISE_START_SCALE) }],
        }}
      >
        <View
          testID={`speed-dial-pill-${action.key}`}
          style={{
            height: PILL_HEIGHT_PX,
            borderRadius: PILL_HEIGHT_PX / 2,
            backgroundColor: definition.surface,
            overflow: 'hidden',
            width: PILL_HEIGHT_PX + step * (props.width - PILL_HEIGHT_PX),
          }}
        >
          <View testID={`speed-dial-icon-${action.key}`} style={{ position: 'absolute', left: ICON_INSET_PX, top: ICON_INSET_PX }}>
            <IconBadge icon={action.Icon} size={ICON_CIRCLE_PX} />
          </View>
          <View
            style={{
              position: 'absolute',
              left: PILL_ICON_SLOT_PX,
              top: 0,
              bottom: 0,
              width: LABEL_BOX_PX,
              justifyContent: 'center',
              opacity: step,
            }}
          >
            {/* 글자 폭을 재는 상자. 브라우저 판의 `View` 는 ref 를 받지 않아 같은 클래스의 DOM 상자로 둔다 */}
            <div ref={label} data-testid={`speed-dial-label-${action.key}`} className="rn-view" style={{ alignSelf: 'flex-start' }}>
              <Text className="text-sm font-semibold text-text" numberOfLines={1}>
                {action.label}
              </Text>
              {action.description !== undefined && (
                <Text testID={`speed-dial-description-${action.key}`} className="text-11 text-text-muted" numberOfLines={1}>
                  {action.description}
                </Text>
              )}
            </div>
          </View>
        </View>
      </View>
    </Pressable>
  )
}

/**
 * 하단 바 위의 ＋ 와 펴는 항목. `initialOpen` 이면 스크림이 장면 상자를 덮고 알약이 펼친 장면이다
 * @example <SpeedDial label="기록 추가" actions={ACTIONS} initialOpen={props.open} />
 */
export function SpeedDial(props: SpeedDialProps & { initialOpen?: boolean }): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(props.initialOpen === true)
  const [labelWidths, setLabelWidths] = useState<Readonly<Record<string, number>>>({})
  const { definition } = useThemeAppearance()
  const layout = useDesignLayout()
  // 하단 바 위에 앉는 자리. 기기 창의 아래 · 오른쪽 끝에서 잰다
  const placement = resolveFabPlacement({
    layout,
    bottomSafeAreaPx: DESIGN_BAR_EDGE.bottomSafeAreaPx,
    barSpacePx: resolveBottomBarSpace(layout, DESIGN_BAR_EDGE).spacePx,
  })
  const width = pillWidth(Math.max(0, ...props.actions.map((action) => labelWidths[action.key] ?? 0)))

  const measure = useCallback((key: string, measured: number): void => {
    setLabelWidths((current) => (current[key] === measured ? current : { ...current, [key]: measured }))
  }, [])

  return (
    <BottomBarOverlay>
      {props.beneath}
      <View
        testID="speed-dial-scrim"
        pointerEvents={isOpen ? undefined : 'none'}
        className="absolute inset-0"
        style={{ backgroundColor: definition.scrim, opacity: isOpen ? 1 : 0 }}
      >
        <Pressable testID="speed-dial-scrim-button" onPress={() => setIsOpen(false)} className="absolute inset-0" />
      </View>

      <View testID="speed-dial-actions" className="absolute items-end" style={{ bottom: placement.bottomPx, right: placement.rightPx, gap: DIAL_GAP_PX }}>
        {props.actions.map((action, index) => (
          <View key={action.key} data-tutorial={action.tutorialAnchor}>
            <DialPill
              action={action}
              index={index}
              count={props.actions.length}
              width={width}
              isOpen={isOpen}
              onMeasure={measure}
              onPress={() => {
                setIsOpen(false)
                action.onSelect()
              }}
            />
          </View>
        ))}
        <View data-tutorial={props.tutorialAnchor}>
          <Fab elevationTestID="speed-dial-fab-elevation" label={isOpen ? OPEN_FAB_LABEL : props.label} onPress={() => setIsOpen((open) => !open)}>
            <View style={{ transform: [{ rotate: `${isOpen ? FAB_OPEN_ROTATION_DEG : 0}deg` }] }}>
              <PlusIcon className="h-6 w-6 text-on-primary" strokeWidth={2.2} aria-hidden />
            </View>
          </Fab>
        </View>
      </View>
    </BottomBarOverlay>
  )
}
