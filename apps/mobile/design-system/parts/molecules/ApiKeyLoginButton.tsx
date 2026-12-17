/**
 * `API 키로 로그인` 버튼 molecule 의 브라우저 판. 높이는 넥슨 버튼 그림의 비율이 정한다. 브라우저에는 RN 의 그림 크기 조회가 없어서,
 * 같은 그림을 보이지 않게 깔아 상자 높이를 잡고 그 위에 열쇠와 글자를 얹는다
 */
import type { ComponentProps } from 'react'

import loginButtonImage from '../../../src/assets/nexon/login-button-wide-center.png'
import type { ApiKeyLoginButton as AppApiKeyLoginButton } from '../../../src/components/molecules/ApiKeyLoginButton/ApiKeyLoginButton'
import { Pressable, View } from '../../native'
import { KeyRoundIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 묶을 때 data URI 글자가 된다. 앱의 타입은 RN 에셋 번호라 글자로 바꿔 읽는다 */
const IMAGE = loginButtonImage as unknown as string

export function ApiKeyLoginButton(props: ComponentProps<typeof AppApiKeyLoginButton>): React.JSX.Element {
  return (
    <Pressable role="button" onPress={props.onPress} className="w-full overflow-hidden rounded-[6px] bg-primary">
      <img src={IMAGE} alt="" aria-hidden style={{ display: 'block', width: '100%', height: 'auto', visibility: 'hidden' }} />
      <View className="absolute inset-0 flex-row items-center justify-center gap-1.5">
        <KeyRoundIcon className="h-[19px] w-[19px] text-on-primary" strokeWidth={2} aria-hidden />
        <Text className="text-base font-bold text-on-primary">API 키로 로그인</Text>
      </View>
    </Pressable>
  )
}
