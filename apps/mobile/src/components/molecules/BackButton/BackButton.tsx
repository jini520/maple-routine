import { HeaderButton } from '../../atoms'

/**
 * 페이지 머리의 뒤로. 머리 원 버튼(`HeaderButton`)의 뒤로 기호에 이름 `뒤로` 를 붙인 것이다.
 *
 * **새 페이지의 뒤로 버튼은 이것을 쓴다.** 호출부마다 `Pressable` 을 세우면 다음 페이지가
 * 두드림을 빠뜨리고, 그 페이지에서만 손끝이 조용한 것을 아무도 못 본다.
 *
 * 시트 안에서 단계를 되돌리는 `←` 는 이 부품이 아니다. 그쪽은 페이지를 안 떠난다.
 *
 * @example
 * <BackButton onPress={() => navigation.goBack()} />
 */
export function BackButton(props: { onPress: () => void }): React.JSX.Element {
  return <HeaderButton symbol="back" label="뒤로" onPress={props.onPress} />
}
