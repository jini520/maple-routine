/**
 * 파티 분배 줄 molecule 의 브라우저 판. `솔로` · `파티 N인` · 비율 · `제외` 배지와 연필이 한 버튼
 */
import type { ComponentProps } from 'react'

import { formatShareRatio } from '@maple-routine/core/lib/boss/party-shares'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PartyShareSummary as AppPartyShareSummary } from '../../../src/components/molecules/PartyShareSummary/PartyShareSummary'
import { Pressable, View } from '../../native'
import { Badge } from '../atoms/Badge'
import { PencilIcon } from '../atoms/Icon'

/** 크기 두 벌. `sm` 은 보스 수익 카드라 배지가 작다 */
const BADGE_SIZES = { md: 'md', sm: 'xs' } as const

export function PartyShareSummary(props: ComponentProps<typeof AppPartyShareSummary>): React.JSX.Element {
  const badgeSize = BADGE_SIZES[props.size ?? 'md']
  const crystalRatio = formatShareRatio(props.crystal)
  const end = props.side === 'end'
  const editable = props.disabled !== true

  const badges = (
    <>
      {props.crystal.excluded === true ? (
        <Badge testID="party-share-badge" variant="muted" size={badgeSize}>
          제외
        </Badge>
      ) : (
        <Badge testID="party-share-badge" variant="primary" size={badgeSize} style={TABULAR_NUMS}>
          {crystalRatio ?? (props.partySize <= 1 ? '솔로' : `파티 ${props.partySize}인`)}
        </Badge>
      )}
      {props.overCrystalLimit === true && props.crystal.excluded !== true && (
        <Badge testID="party-share-over-limit-badge" variant="muted" size={badgeSize}>
          제외
        </Badge>
      )}
    </>
  )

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
    <Pressable
      testID="party-share-summary"
      role="button"
      aria-label={`${props.label} 파티 인원과 비율 변경`}
      onPress={props.onPress}
      className="flex-row items-center gap-1"
    >
      {row}
    </Pressable>
  ) : (
    <View testID="party-share-summary" className="flex-row items-center gap-1 opacity-40">
      {row}
    </View>
  )
}
