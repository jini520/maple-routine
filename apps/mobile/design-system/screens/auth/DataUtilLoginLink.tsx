/**
 * 넥슨 버튼 아래의 `게임 데이터 활용 로그인이란?` 링크의 브라우저 판. 누르면 앱은 인앱 브라우저를 열지만 캔버스는 아무것도 열지 않는다
 */
import { ExternalLinkIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { Pressable } from '../../native'

const noop = (): void => {}

export function DataUtilLoginLink(): React.JSX.Element {
  return (
    // 글자 폭만큼만 차지한다. 줄 전체로 늘리면 옆 빈 자리를 눌러도 반응해 어디까지가 링크인지 알 수 없다.
    <Pressable role="link" onPress={noop} className="flex-row items-center gap-1 self-center px-3 py-0.5">
      <Text className="text-xs font-semibold text-primary-ink">게임 데이터 활용 로그인이란?</Text>
      <ExternalLinkIcon className="h-3.5 w-3.5 text-primary-ink" aria-hidden />
    </Pressable>
  )
}
