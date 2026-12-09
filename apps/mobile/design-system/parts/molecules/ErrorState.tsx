/**
 * 실패 상태 molecule 의 브라우저 판. 화면을 채우는 실패(`ErrorState`)와 지난 값 위에 서는 실패 띠(`StaleBanner`)
 */
import type { ErrorStateProps } from '../../../src/components/molecules/ErrorState/ErrorState'
import type { StaleBannerProps } from '../../../src/components/molecules/ErrorState/StaleBanner'
import { Pressable, View } from '../../native'
import { AlertTriangleIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

export function ErrorState(props: ErrorStateProps): React.JSX.Element {
  return (
    <View testID="error-state" role="alert" className="min-h-[120px] flex-1 items-center justify-center gap-3 px-4">
      <AlertTriangleIcon className="h-7 w-7 text-error-ink" strokeWidth={1.75} aria-hidden />
      <View className="gap-1">
        <Text testID="error-state-title" className="text-center text-sm font-bold text-text">
          {props.title}
        </Text>
        {props.description !== undefined && (
          <Text testID="error-state-description" className="mx-auto max-w-[240px] text-center text-xs text-text-muted">
            {props.description}
          </Text>
        )}
      </View>
      {props.action !== undefined && (
        <Pressable role="button" onPress={props.action.onClick} className="rounded-full bg-primary px-4 py-2">
          <Text className="text-xs font-semibold text-on-primary">{props.action.label}</Text>
        </Pressable>
      )}
    </View>
  )
}

export function StaleBanner(props: StaleBannerProps): React.JSX.Element {
  return (
    <View testID="stale-banner" role="alert" className="mb-3 flex-row items-center gap-2 rounded-[10px] bg-error-tint px-3 py-2.5">
      <AlertTriangleIcon className="h-4 w-4 shrink-0 text-error-ink" strokeWidth={2} aria-hidden />
      <Text className="min-w-0 flex-1 text-left text-xs text-text">{props.message}</Text>
      {props.action !== undefined && (
        <Pressable role="button" onPress={props.action.onClick} className="shrink-0">
          <Text className="text-xs font-semibold text-primary-ink">{props.action.label}</Text>
        </Pressable>
      )}
    </View>
  )
}
