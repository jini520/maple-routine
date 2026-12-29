import { useEffect } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { vars } from 'nativewind'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { TUTORIAL_GROUP } from '@maple-routine/core/features/tutorial/placement'
import type { TutorialIntro } from '@maple-routine/core/features/tutorial/steps'
import { acceptTutorial, declineTutorial } from '@maple-routine/core/features/tutorial/store'
import { useTutorialFigure } from '@maple-routine/core/features/tutorial/use-tutorial-figure'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import { Text } from '../../components/atoms'
import { Button } from '../../components/atoms/Button/Button'
import { PopoverCaret } from '../../components/molecules/Popover/Popover'
import { FLOATING_PLATE_SHADOW } from '../../lib/theme/floating-plate'
import { useThemeAppearance } from '../../theme/context'
import { buildPopoverScopeVariables } from '../../theme/theme-vars'
import { StandingFigure } from './StandingFigure'

const HIT_SLOP = { top: 6, bottom: 6 }
const BUTTON_CLASS = 'h-9 flex-1 items-center justify-center'

/** 내 화면을 어둡게 하고 가운데에서 그 페이지를 소개하며 가이드를 볼지 묻는 첫 화면. */
export function TutorialAsk({ intro }: { intro: TutorialIntro }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const insets = useSafeAreaInsets()
  const figure = useTutorialFigure()

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      declineTutorial()
      return true
    })
    return () => subscription.remove()
  }, [])

  return (
    <View
      testID="tutorial-ask"
      accessibilityViewIsModal
      className="items-center justify-center bg-scrim"
      style={[StyleSheet.absoluteFill, { paddingLeft: TUTORIAL_GROUP.edge, paddingRight: TUTORIAL_GROUP.edge + insets.right }]}
    >
      <View className="w-full" style={{ maxWidth: TUTORIAL_GROUP.width, paddingLeft: TUTORIAL_GROUP.lane }}>
        {figure !== null && (
          <View style={{ position: 'absolute', left: TUTORIAL_GROUP.figureCenter, bottom: -TUTORIAL_GROUP.feetBelow }}>
            <StandingFigure figure={figure} left={0} top={0} flip={false} />
          </View>
        )}
        <View
          testID="tutorial-ask-bubble"
          className="gap-1.5 rounded-[14px] bg-surface px-4 py-3.5"
          style={[vars(buildPopoverScopeVariables(definition)), { boxShadow: boxShadowOf(definition.shadowColor, FLOATING_PLATE_SHADOW) }]}
        >
          <PopoverCaret edge="left" bottom={53} />
          <Text className="text-sm font-bold text-text">{intro.label}</Text>
          <Text className="text-sm text-text" lineBreakStrategyIOS="hangul-word">
            {intro.text}
          </Text>
          <Text className="text-sm text-text">가이드를 볼까요?</Text>
          <View className="mt-1.5 flex-row gap-2">
            <Button variant="tint" size="sm" onPress={declineTutorial} hitSlop={HIT_SLOP} className={BUTTON_CLASS}>
              건너뛰기
            </Button>
            <Button variant="primary" size="sm" onPress={acceptTutorial} hitSlop={HIT_SLOP} className={BUTTON_CLASS}>
              보기
            </Button>
          </View>
        </View>
      </View>
    </View>
  )
}
