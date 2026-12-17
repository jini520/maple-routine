/**
 * today 머리의 `넥슨 ID 연동하기` 브라우저 판. 캐릭터 관리 버튼 왼쪽의 글자 버튼이고, 누르면 아무 일도 없는 멈춘 장면
 */
import { Pressable } from '../../native'
import { Text } from '../../parts/atoms/Text'

const LABEL = '넥슨 ID 연동하기'

export function NexonLinkButton(props: {
  /** 넥슨 로그인이 없는 장면이면 `true`. 기본은 로그인이 있는 장면이라 아무것도 그리지 않는다 */
  visible?: boolean
}): React.JSX.Element | null {
  if (props.visible !== true) return null

  return (
    <Pressable role="button" aria-label={LABEL} className="px-3.5 py-1.5">
      <Text className="text-xs font-semibold text-primary-ink">{LABEL}</Text>
    </Pressable>
  )
}
