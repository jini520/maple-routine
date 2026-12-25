/**
 * 앱을 떠나 다른 앱 · 브라우저로 가는 행의 브라우저 판. 오른쪽 표식이 chevron 이 아니라 외부 링크 표식이다. 장면은 멈춘 한 장이라 주소를 열지 않는다
 */
import { SETTINGS_ROW_CLASS } from '../../../src/app/settings/row-class'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { ExternalLinkIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'

/** 주소를 바로 여는 행과, 앱을 떠나기 전에 고르는 모달을 먼저 여는 행 */
export type SettingsLinkRowProps = { label: string } & ({ href: string } | { onPress: () => void })

export function SettingsLinkRow(props: SettingsLinkRowProps): React.JSX.Element {
  const opensModal = 'onPress' in props
  const isTablet = isTabletLayout(useDesignLayout())
  return (
    <Pressable role={opensModal ? 'button' : 'link'} onPress={opensModal ? props.onPress : undefined} className={SETTINGS_ROW_CLASS}>
      <Text className={`text-sm font-semibold text-text${isTablet ? ' shrink' : ''}`}>{props.label}</Text>
      <View testID="settings-row-external">
        <ExternalLinkIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
      </View>
    </Pressable>
  )
}
