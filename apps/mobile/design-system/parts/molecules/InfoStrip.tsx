/**
 * 화면 머리글 아래 안내 띠 molecule 의 브라우저 판. 아이콘 · 두 줄 문구 · 닫기를 모서리도 그림자도 없는 띠에 세운 것
 */
import type { InfoStripProps } from '../../../src/components/molecules/InfoStrip/InfoStrip'
import { fullWidthStripStyle } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { XIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 색 묶음. `settlement` 는 앱의 상태를 말하는 띠의 전용 색이고, `primary` 는 기능의 색 */
const TONE = {
  settlement: {
    box: 'bg-settlement-tint',
    mark: 'text-settlement-mark',
    title: 'text-settlement-ink',
    muted: 'text-settlement-ink-muted',
  },
  primary: { box: 'bg-primary-tint', mark: 'text-primary', title: 'text-primary-ink', muted: 'text-text-muted' },
} as const

export function InfoStrip(props: InfoStripProps): React.JSX.Element {
  const tone = TONE[props.tone]
  const Icon = props.icon
  return (
    <View
      testID={props.testID}
      className={`flex-row items-center gap-2.5 px-4 py-2.5 ${tone.box}`}
      style={fullWidthStripStyle(useDesignLayout())}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${tone.mark}`} strokeWidth={2} aria-hidden />
      <Pressable role="button" aria-label={props.infoLabel} onPress={props.onPressInfo} disabled={props.infoDisabled} className="shrink grow">
        <Text className={`text-xs font-semibold ${tone.title}`}>{props.title}</Text>
        <Text className={`text-11 ${tone.muted}`}>{props.detail}</Text>
      </Pressable>
      <Pressable role="button" aria-label={props.closeLabel} onPress={props.onClose} className="shrink-0">
        <XIcon className={`h-4 w-4 ${tone.muted}`} strokeWidth={2} aria-hidden />
      </Pressable>
    </View>
  )
}
