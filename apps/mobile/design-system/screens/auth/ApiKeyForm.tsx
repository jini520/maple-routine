/**
 * API 키 입력 폼의 브라우저 판. 라벨 줄 · 입력칸 · `확인` · `API 키 발급 방법 보기` 가 선다. 입력칸은 처음 값을 그린 채 고친 값을 읽지 않아
 * `확인` 이 꺼지는지는 처음 값이 정한다. 눈 버튼은 키를 가린 모양에 머물고, 두 링크는 주소를 열지 않는다
 */
import type { ApiKeyFormProps } from '../../../src/app/auth/ApiKeyForm'
import { Pressable, View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { ExternalLinkIcon, EyeIcon, EyeOffIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { TextInput } from '../../parts/atoms/TextInput'

export type { ApiKeyFormProps }

function noop(): void {}

/**
 * 키 입력 폼
 * @example <ApiKeyForm isSubmitting={false} onSubmit={noop} />
 */
export function ApiKeyForm(props: ApiKeyFormProps): React.JSX.Element {
  const apiKey = props.initialApiKey ?? ''
  const isRevealed = false
  const isSubmitDisabled = props.isSubmitting || apiKey.trim().length === 0

  return (
    <View className="w-full gap-4">
      <View className="gap-1.5">
        <View className="flex-row items-center justify-between px-0.5">
          <Text className="text-xs text-text-muted">Nexon Open API 키</Text>
          <Pressable role="link" onPress={noop} className="flex-row items-center gap-1 py-0.5">
            <Text className="text-xs font-semibold text-primary-ink">openapi.nexon.com에서 확인</Text>
            <ExternalLinkIcon className="h-3 w-3 text-primary-ink" aria-hidden />
          </Pressable>
        </View>
        <View className="relative flex-row items-center">
          <TextInput
            aria-label="Nexon Open API 키"
            value={apiKey}
            placeholder="발급받은 API 키를 입력하세요"
            secureTextEntry={!isRevealed}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            className="h-12 w-full rounded-[10px] bg-card-inset px-3.5 pr-11 text-base text-text"
          />
          <Pressable
            role="button"
            onPress={noop}
            aria-label={isRevealed ? '키 숨기기' : '키 표시'}
            className="absolute right-3 flex"
          >
            {isRevealed ? (
              <EyeOffIcon className="h-[18px] w-[18px] text-text-muted" aria-hidden />
            ) : (
              <EyeIcon className="h-[18px] w-[18px] text-text-muted" aria-hidden />
            )}
          </Pressable>
        </View>
      </View>

      <Button
        variant="tint"
        onPress={() => props.onSubmit(apiKey.trim())}
        disabled={isSubmitDisabled}
        busy={props.isSubmitting}
        className={`w-full flex-row items-center justify-center${isSubmitDisabled ? ' opacity-50' : ''}`}
      >
        확인
      </Button>

      <Pressable role="link" onPress={noop} className="flex-row items-center gap-1 self-center px-3 py-0.5">
        <Text className="text-xs font-semibold text-primary-ink">API 키 발급 방법 보기</Text>
        <ExternalLinkIcon className="h-3.5 w-3.5 text-primary-ink" aria-hidden />
      </Pressable>
    </View>
  )
}
