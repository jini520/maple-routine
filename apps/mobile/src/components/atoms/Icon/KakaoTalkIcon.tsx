/**
 * 카카오톡 원형 아이콘. 카카오디벨로퍼스 `카카오 로그인` 리소스의 `kakao_login_light.svg` 를 좌표 그대로 옮긴 것.
 *
 * **색과 모양을 받지 않는다.** 카카오 운영정책이 상표의 수정 · 변형을 금지해서, 테마 색으로 칠하거나 네모로
 * 자르면 안 된다. 그래서 `className` 을 받는 `Svg` 가 아니라 `react-native-svg` 의 것을 쓴다. 좌표와 색은 웹과 함께 쓰려고
 * `packages/tokens` 에 있다.
 */
import { KAKAOTALK_ICON } from '@maple-routine/tokens/icon-paths'
import Svg, { Path, Rect } from 'react-native-svg'

/**
 * 노란 원 위의 말풍선.
 *
 * @example
 * // 문의 모달의 오픈채팅 칸
 * <KakaoTalkIcon size={32} />
 */
export function KakaoTalkIcon(props: { size: number }): React.JSX.Element {
  return (
    <Svg
      testID="kakaotalk-icon"
      width={props.size}
      height={props.size}
      viewBox={KAKAOTALK_ICON.viewBox}
      aria-hidden
    >
      <Rect width={48} height={48} rx={24} fill={KAKAOTALK_ICON.circle} />
      <Path d={KAKAOTALK_ICON.bubblePath} fill={KAKAOTALK_ICON.bubble} />
    </Svg>
  )
}
