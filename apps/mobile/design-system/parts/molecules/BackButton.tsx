/**
 * 페이지 머리 뒤로 molecule 의 브라우저 판. 머리 원 버튼(`HeaderButton`)의 뒤로 기호에 이름 `뒤로` 를 붙인 것
 */
import { HeaderButton } from '../atoms/HeaderButton'

export function BackButton(props: { onPress: () => void }): React.JSX.Element {
  return <HeaderButton symbol="back" label="뒤로" onPress={props.onPress} />
}
