/**
 * 설정 화면의 카드 안에서 반복되는 행의 브라우저 판. 행 하나가 `card-inset` 칸 하나이고, 오른쪽은 값과 chevron 을 함께 둔다
 */
import type { ReactNode } from 'react'

import { SETTINGS_ROW_CLASS } from '../../../src/app/settings/row-class'
import { Pressable, View } from '../../native'
import { ChevronRightIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'

export interface SettingsRowProps {
  label: string
  onPress: () => void
  rightContent?: ReactNode
  danger?: boolean
  /** rightContent 유무와 무관하게 chevron 을 그릴지. 기본 true */
  showChevron?: boolean
}

export function SettingsRow(props: SettingsRowProps): React.JSX.Element {
  const showChevron = props.showChevron ?? true

  return (
    <Pressable role="button" onPress={props.onPress} className={SETTINGS_ROW_CLASS}>
      <Text className={props.danger === true ? 'text-sm font-semibold text-error-ink' : 'text-sm font-semibold text-text'}>{props.label}</Text>
      <View className="flex-row items-center gap-2">
        {props.rightContent}
        {showChevron && (
          <View testID="settings-row-chevron">
            <ChevronRightIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
          </View>
        )}
      </View>
    </Pressable>
  )
}
