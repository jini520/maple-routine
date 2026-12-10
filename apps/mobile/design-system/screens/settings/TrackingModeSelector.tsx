/**
 * 스케줄 관리 방법 모달 안의 선택 목록 브라우저 판. 선택지마다 아이콘 · 제목 · 설명 · 고지 한 줄이고, 고른 칸은 `primary-tint` 바탕이다
 */
import { TRACKING_MODE_OPTIONS } from '@maple-routine/core/features/tracking-mode/copy'
import { withAlpha } from '@maple-routine/core/lib/color'

import type { TrackingModeSelectorProps } from '../../../src/app/settings/TrackingModeSelector'
import { Pressable, View } from '../../native'
import { CheckIcon, Gamepad2Icon, InfoIcon, ListChecksIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { useThemeAppearance } from '../../theme'

const OPTION_ICONS = { auto: Gamepad2Icon, manual: ListChecksIcon } as const

/**
 * 스케줄 관리 방법 선택 목록
 * @example <TrackingModeSelector mode="auto" isApplying={false} onSelect={setSelected} />
 */
export function TrackingModeSelector(props: TrackingModeSelectorProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View className="gap-1.5">
      {TRACKING_MODE_OPTIONS.map((option) => {
        const isSelected = props.mode === option.mode
        const Icon = OPTION_ICONS[option.mode]
        return (
          <Pressable
            key={option.mode}
            role="button"
            aria-selected={isSelected}
            disabled={props.isApplying}
            onPress={() => props.onSelect(option.mode)}
            className={`gap-1.5 rounded-[10px] px-3 py-2.5 ${isSelected ? 'bg-primary-tint' : 'bg-card-inset'}${
              props.isApplying ? ' opacity-50' : ''
            }`}
          >
            <View className="flex-row items-start gap-2.5">
              <Icon className="mt-px h-[18px] w-[18px] flex-none text-primary-ink" aria-hidden />
              <View className="min-w-0 flex-1 gap-px">
                <Text className="text-sm font-semibold text-text">{option.title}</Text>
                <Text className="text-xs text-text-muted">{option.description}</Text>
              </View>
              {isSelected ? (
                <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary">
                  <CheckIcon className="h-3 w-3 text-on-primary" strokeWidth={2.5} aria-hidden />
                </View>
              ) : (
                <View className="h-[18px] w-[18px] rounded-full" style={{ backgroundColor: withAlpha(definition.text, 0.14) }} />
              )}
            </View>
            <View className="flex-row items-start gap-1.5 pl-7">
              <InfoIcon className="mt-0.5 h-[13px] w-[13px] flex-none text-text-muted" strokeWidth={2} aria-hidden />
              <Text className="min-w-0 flex-1 text-xs text-text-muted">{option.caution}</Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
