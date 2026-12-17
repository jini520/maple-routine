/**
 * 넥슨 Open ID 로그인 버튼 molecule 의 브라우저 판. 모양은 넥슨 가이드의 그림 한 장이고, 폭만 정해 그림의 비율이 높이를 정한다
 */
import type { ComponentProps } from 'react'

import loginButtonImage from '../../../src/assets/nexon/login-button-wide-center.png'
import { NEXON_LOGIN_LABEL } from '../../../src/components/molecules/NexonLoginButton/login-label'
import type { NexonLoginButton as AppNexonLoginButton } from '../../../src/components/molecules/NexonLoginButton/NexonLoginButton'
import { BAR_MAX_WIDTH } from '../../../src/lib/bottom-bar-metrics'
import { Pressable } from '../../native'

/** 묶을 때 data URI 글자가 된다. 앱의 타입은 RN 에셋 번호라 글자로 바꿔 읽는다 */
const IMAGE = loginButtonImage as unknown as string

export function NexonLoginButton(props: ComponentProps<typeof AppNexonLoginButton>): React.JSX.Element {
  return (
    <Pressable
      testID={props.testID}
      role="button"
      aria-label={NEXON_LOGIN_LABEL}
      onPress={props.onPress}
      className="w-full"
      style={{ maxWidth: BAR_MAX_WIDTH, alignSelf: 'center' }}
    >
      <img data-testid="nexon-login-button-image" src={IMAGE} alt="" style={{ display: 'block', width: '100%', height: 'auto' }} />
    </Pressable>
  )
}
