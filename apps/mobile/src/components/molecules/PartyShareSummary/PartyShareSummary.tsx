/**
 * 파티 분배를 적고 고치는 자리로 보내는 줄. **배지 하나와 고치는 표시**다.
 *
 * 배지는 `솔로` · `파티 3인` · `67%` · `제외` 넷 중 하나다. 비율은 결정석에만 있어(아이템은 건마다 값이 달라 드롭 기록이 든다)
 * 무엇의 비율인지 물을 일이 없고, 그래서 라벨이 없다. 한도를 넘긴 처치는 그 옆에 `제외` 배지가 하나 더 선다.
 *
 * 값은 백분율이다. `나 : 나머지` 로 적으면 2:1 과 4:2 가 다른 값처럼 보이는데 둘은 같은 약속이다.
 *
 * 이 줄이 서는 자리가 둘이다(보스 관리 카드 · 보스 수익 행). 두 곳이 같은 값을 같은 배지로 적어야 값이 무엇을 뜻하는지
 * 자리마다 다시 읽지 않는다. 고치는 표시만 다르다. 보스 관리는 연필, 보스 수익은 `변경` 글자다.
 */
import { Pressable, View } from 'react-native'

import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { formatShareRatio, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import { Badge, PencilIcon, Text } from '../../atoms'

/**
 * 크기 두 벌. **`sm` 은 보스 수익 카드**라 배지가 작다. 적는 수는 두 벌이 같다.
 *
 * 그 카드는 금액과 한 줄을 나눠 쓰므로 이 줄이 커지면 카드가 통째로 커진다.
 */
const SIZES = {
  md: { badge: 'md', gap: 'gap-2' },
  sm: { badge: 'xs', gap: 'gap-[7px]' },
} as const

export function PartyShareSummary(props: {
  /** aria-label 접두. 목록에서 어느 행인지 구분한다(보스명). */
  label: string
  partySize: number
  /** 결정석 비율. 균등이면 인원을, 비율이면 내 몫을, `제외` 면 `제외` 를 적는다. */
  crystal: PartyShares
  /** 주간 결정석 판매 한도를 넘겨 0 메소로 센 처치 */
  overCrystalLimit?: boolean
  size?: keyof typeof SIZES
  /** 고칠 수 없는 행. 글자만 흐리게 서고 고치는 표시가 사라진다. */
  disabled?: boolean
  /** 줄이 붙은 쪽. 배지가 그 가장자리에 서고 고치는 표시는 안쪽에 선다. 그래야 행마다 값의 자리가 맞는다 */
  side?: 'start' | 'end'
  /**
   * 고치는 표시. 기본 `text` 는 `변경` 글자 버튼이고, `pencil` 은 연필과 배지를 한 버튼으로 묶는다.
   *
   * `변경` 글자 옆의 배지는 눌러야 할 것으로 보이지 않았다(사용자). 연필은 배지를 고칠 수 있다는 표시라 배지까지 누를 수 있어야 한다.
   */
  editMark?: 'text' | 'pencil'
  onPress: () => void
}): React.JSX.Element {
  const size = SIZES[props.size ?? 'md']
  const crystalRatio = formatShareRatio(props.crystal)
  const end = props.side === 'end'
  const editable = props.disabled !== true
  const ariaLabel = `${props.label} 파티 인원과 비율 변경`

  const badges = (
    <>
      {/* 혼자면 인원을 세지도 않는다. `파티 1인` 은 파티가 아니다. */}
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
    // lucide 아이콘은 testID 를 삼켜서 감싼 View 가 이름을 든다. 연필은 그림 카드의 흐린 글자색이다.
    const pencil = editable ? (
      <View testID="party-share-pencil" aria-hidden>
        <PencilIcon className="h-3 w-3 text-text-muted" strokeWidth={2} />
      </View>
    ) : null
    const row = (
      <>
        {/* 읽는 차례도 보이는 차례와 같아야 해서 `flex-row-reverse` 로 뒤집지 않고 그리는 차례를 바꾼다. */}
        {end && pencil}
        {badges}
        {!end && pencil}
      </>
    )
    return editable ? (
      <Pressable
        testID="party-share-summary"
        role="button"
        aria-label={ariaLabel}
        onPress={props.onPress}
        hitSlop={HIT_SLOP}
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

  const change = editable ? (
    <Pressable role="button" aria-label={ariaLabel} onPress={props.onPress} hitSlop={HIT_SLOP}>
      {/* 조용한 글자 버튼이다. 이 줄의 주인공은 값이고 `변경` 은 곁들이다. 디자인 시스템의
          Text 버튼과 같은 잉크(`초기화` 가 쓰는 것)를 쓴다. */}
      <Text className="text-xs font-semibold text-text-muted">변경</Text>
    </Pressable>
  ) : null

  return (
    <View testID="party-share-summary" className={`flex-row items-center ${size.gap}${editable ? '' : ' opacity-40'}`}>
      {/* 읽는 차례도 보이는 차례와 같아야 해서 `flex-row-reverse` 로 뒤집지 않고 그리는 차례를 바꾼다. */}
      {end && change}
      {badges}
      {!end && change}
    </View>
  )
}

/** 글자 높이와 권장 타깃(44px)의 차이를 사방으로 나눈 몫. */
const HIT_SLOP = { top: 12, bottom: 12, left: 10, right: 10 }
