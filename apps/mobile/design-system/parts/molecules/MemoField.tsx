/**
 * 시트 메모 칸 molecule 의 브라우저 판. 비어 있으면 파인 바탕의 `메모 추가` 칸, 적으면 `메모` 라벨 아래 표면색 칸에 본문 전체
 */
import type { MemoFieldProps } from '../../../src/components/molecules/MemoField/MemoField'
import { Pressable, View } from '../../native'
import { PlusIcon, StickyNoteIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

export function MemoField(props: MemoFieldProps): React.JSX.Element {
  if (props.memo.trim() === '') {
    return (
      <Pressable
        testID={props.testID}
        role="button"
        aria-label="메모 추가"
        onPress={props.onPress}
        className="h-[50px] flex-row items-center gap-2.5 rounded-xl bg-control-track px-3"
      >
        <View className="h-[30px] w-[30px] items-center justify-center">
          <StickyNoteIcon className="h-[15px] w-[15px] text-text-muted" strokeWidth={2} aria-hidden />
        </View>
        <Text className="flex-1 text-sm text-text-muted">메모 추가</Text>
        <PlusIcon className="h-4 w-4 text-text-muted" strokeWidth={2.6} aria-hidden />
      </Pressable>
    )
  }
  const body = (
    <>
      <Text className="text-xs text-text">메모</Text>
      <View className="rounded-xl bg-surface px-3 py-2.5">
        <Text testID={props.testID === undefined ? undefined : `${props.testID}-body`} className="text-sm text-text">
          {props.memo}
        </Text>
      </View>
    </>
  )
  if (props.onPress === undefined) {
    return (
      <View testID={props.testID} className="gap-1.5">
        {body}
      </View>
    )
  }
  return (
    <Pressable testID={props.testID} role="button" aria-label="메모 고치기" onPress={props.onPress} className="gap-1.5">
      {body}
    </Pressable>
  )
}
