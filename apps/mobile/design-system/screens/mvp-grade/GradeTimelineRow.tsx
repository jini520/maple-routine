/**
 * 등급 이력 타임라인 한 줄의 브라우저 판. 점 · `시작 날짜 부터` · 명패이고, 지금 기록은 채운 점과 `지금` 칩이다. 누를 수 있으면 오른쪽에
 * 화살표가 선다
 */
import { formatDayLabel } from '@maple-routine/core/lib/calendar'
import { findMvpGrade } from '@maple-routine/core/lib/mvp/grades'

import type { GradeTimelineRow as AppGradeTimelineRow } from '../../../src/app/mvp-grade/GradeTimelineRow'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { ChevronRightIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { MvpPlate } from '../../parts/molecules/MvpPlate'

/**
 * 등급 이력 타임라인의 한 줄
 * @example <GradeTimelineRow entry={entry} isNow connector plateHeight={15} onPress={noop} />
 */
export function GradeTimelineRow(props: Parameters<typeof AppGradeTimelineRow>[0]): React.JSX.Element {
  const { entry } = props
  const name = findMvpGrade(entry.grade)?.name ?? ''

  const body = (
    <>
      <View className="h-5 w-3 shrink-0 justify-center">
        <View className={`h-3 w-3 rounded-full border-2 ${props.isNow ? 'border-primary bg-primary' : 'border-border bg-surface'}`} />
        {props.connector && <View style={{ left: 5, top: 22, bottom: -14, width: 2 }} className="absolute bg-border" />}
      </View>
      <View className="min-w-0 flex-1 flex-row items-center">
        <Text className="text-xs text-text" style={TABULAR_NUMS}>
          {formatDayLabel(entry.startDate)}
        </Text>
        <Text className="text-xs text-text-muted"> 부터</Text>
        {props.isNow && (
          <View className="ml-1.5 rounded-full bg-primary-tint px-1.5">
            <Text className="text-10 font-bold text-primary-ink">지금</Text>
          </View>
        )}
      </View>
      <MvpPlate grade={entry.grade} height={props.plateHeight} />
      {props.onPress !== undefined && <ChevronRightIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />}
    </>
  )

  if (props.onPress === undefined) return <View className="flex-row items-center gap-2.5 py-2">{body}</View>
  return (
    <Pressable
      role="button"
      aria-label={`${formatDayLabel(entry.startDate)}부터 ${name} 고치기`}
      onPress={props.onPress}
      className="flex-row items-center gap-2.5 py-2"
    >
      {body}
    </Pressable>
  )
}
