/**
 * 파티 분배 줄 molecule 의 브라우저 판. `솔로` · `파티 N인` · 비율 · `제외` 배지와 고치는 표시(`변경` 글자나 연필)
 */
import type { ComponentProps } from 'react'

import { formatShareRatio } from '@maple-routine/core/lib/boss/party-shares'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PartyShareSummary as AppPartyShareSummary } from '../../../src/components/molecules/PartyShareSummary/PartyShareSummary'
import { Pressable, View } from '../../native'
import { Badge } from '../atoms/Badge'
import { PencilIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 크기 두 벌. `sm` 은 보스 수익 카드라 배지가 작다 */
const SIZES = {
  md: { badge: 'md', gap: 'gap-2' },
  sm: { badge: 'xs', gap: 'gap-[7px]' },
} as const

export function PartyShareSummary(props: ComponentProps<typeof AppPartyShareSummary>): React.JSX.Element {
  const size = SIZES[props.size ?? 'md']
  const crystalRatio = formatShareRatio(props.crystal)
  const end = props.side === 'end'
  const editable = props.disabled !== true
  const ariaLabel = `${props.label} 파티 인원과 비율 변경`

  const badges = (
    <>
      {props.crystal.excluded === true ? (
        <Badge testID="party-share-badge" variant="muted" size={size.badge}>
          제외
        </Badge>
      ) : (
        <Badge testID="party-share-badge" variant="primary" size={size.badge} style={TABULAR_NUMS}>
          {crystalRatio ?? (props.partySize <= 1 ? '솔로' : `파티 ${props.partySize}인`)}
        </Badge>
      )}
      {props.overCrystalLimit === true && props.crystal.excluded !== true && (
        <Badge testID="party-share-over-limit-badge" variant="muted" size={size.badge}>
          제외
        </Badge>
      )}
    </>
  )

  if (props.editMark === 'pencil') {
    const pencil = editable ? (
      <View testID="party-share-pencil" aria-hidden>
        <PencilIcon className="h-3 w-3 text-text-muted" strokeWidth={2} />
      </View>
    ) : null
    const row = (
      <>
        {end && pencil}
        {badges}
        {!end && pencil}
      </>
    )
    return editable ? (
      <Pressable testID="party-share-summary" role="button" aria-label={ariaLabel} onPress={props.onPress} className="flex-row items-center gap-1">
        {row}
      </Pressable>
    ) : (
      <View testID="party-share-summary" className="flex-row items-center gap-1 opacity-40">
        {row}
      </View>
    )
  }

  const change = editable ? (
    <Pressable role="button" aria-label={ariaLabel} onPress={props.onPress}>
      <Text className="text-xs font-semibold text-text-muted">변경</Text>
    </Pressable>
  ) : null

  return (
    <View testID="party-share-summary" className={`flex-row items-center ${size.gap}${editable ? '' : ' opacity-40'}`}>
      {end && change}
      {badges}
      {!end && change}
    </View>
  )
}
