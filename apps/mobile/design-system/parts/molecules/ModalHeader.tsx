/**
 * 가운데 모달 머리 줄 molecule 의 브라우저 판. 왼쪽 40 원 배지 옆에 제목과 설명을 세로로 둔 것
 */
import type { ModalHeaderProps } from '../../../src/components/molecules/ModalHeader/ModalHeader'
import { View } from '../../native'
import { IconBadge } from '../atoms/IconBadge'
import { Text } from '../atoms/Text'

export function ModalHeader(props: ModalHeaderProps): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-3">
      {props.bare !== true && (
        <IconBadge
          testID={props.testId === undefined ? undefined : `${props.testId}-badge`}
          icon={props.icon}
          size={40}
          tone={props.tone}
          busy={props.busy}
        />
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text testID={props.titleTestId} className="text-base font-bold text-text">
          {props.title}
        </Text>
        {props.description !== undefined && (
          <Text testID={props.testId === undefined ? undefined : `${props.testId}-description`} className="text-xs text-text-muted">
            {props.description}
          </Text>
        )}
      </View>
    </View>
  )
}
