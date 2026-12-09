/**
 * 조회 불가를 적는 알약 molecule 의 브라우저 판. 누를 곳이 있으면 버튼이고 없으면 그림인 것은 앱과 같다
 */
import type { ComponentProps } from 'react'

import type { UnavailableBadge as AppUnavailableBadge } from '../../../src/components/molecules/UnavailableBadge/UnavailableBadge'
import { Pressable, View, joinClass } from '../../native'
import { BanIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 상자 · 아이콘 · 글자. 앱 부품과 같은 클래스 */
const BOX_CLASS = 'flex-row items-center gap-1 rounded-full bg-error-tint px-2 py-0.5'

export function UnavailableBadge(props: ComponentProps<typeof AppUnavailableBadge>): React.JSX.Element {
  const box = joinClass(BOX_CLASS, props.className)
  const inside = (
    <>
      <BanIcon className="h-3 w-3 text-error-ink" strokeWidth={2.5} aria-hidden />
      <Text className="text-11 font-bold text-error-ink">{props.label}</Text>
    </>
  )
  if (props.onPress === undefined) {
    return (
      <View testID={props.testID} className={box}>
        {inside}
      </View>
    )
  }
  return (
    <Pressable testID={props.testID} role="button" aria-label={props.label} onPress={props.onPress} className={box}>
      {inside}
    </Pressable>
  )
}
