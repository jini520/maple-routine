/**
 * 저장된 API 키가 429 를 받았을 때 띄우는 다시 시도 모달의 브라우저 판. 서비스 단계 키를 확인하라는 두 칸과 발급 안내 링크 아래 `다시 시도`
 * 와 `다른 키 입력` 이 선다. 두 버튼의 앞뒤는 같은 키로 받은 429 의 차례가 정하고, 링크는 주소를 열지 않는다
 */
import { keepWords } from '@maple-routine/core/lib/keep-words'

import type { RateLimitNoticeModal as AppRateLimitNoticeModal } from '../../../src/app/auth/RateLimitNoticeModal'
import { Pressable, View } from '../../native'
import { ExternalLinkIcon, GaugeIcon, KeyRoundIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { INSET_ROW_CLASS } from '../../parts/molecules/InsetRow'
import { NoticeModal } from '../../parts/organisms/NoticeModal'

function noop(): void {}

/**
 * 호출 한도 모달. 첫 429 는 `다시 시도` 가, 두 번째부터는 `다른 키 입력` 이 주 버튼이다
 * @example <RateLimitNoticeModal attempt={2} canEnterOtherKey onRetry={noop} onEnterOtherKey={noop} />
 */
export function RateLimitNoticeModal(props: Parameters<typeof AppRateLimitNoticeModal>[0]): React.JSX.Element {
  const retry = { label: '다시 시도', onPress: props.onRetry }
  const otherKey = { label: '다른 키 입력', onPress: props.onEnterOtherKey }
  // 다시 불러도 429 면 하루 한도에 걸린 개발 단계 키일 가능성이 커서 두 번째부터 다른 키가 앞이다
  const otherKeyFirst = props.canEnterOtherKey && props.attempt >= 2

  return (
    <NoticeModal
      icon={GaugeIcon}
      tone="error"
      title="호출 한도를 초과했습니다"
      content={
        <View className="gap-1.5">
          <View className={`flex-row items-center gap-2.5 ${INSET_ROW_CLASS}`}>
            <KeyRoundIcon className="h-[18px] w-[18px] text-error-ink" strokeWidth={1.75} aria-hidden />
            <Text className="flex-1 text-sm text-text">{keepWords('서비스 단계 키인지 확인해주세요')}</Text>
          </View>
          <View className={INSET_ROW_CLASS}>
            <Text className="text-sm text-text-muted">
              {keepWords('개발 단계 키라면 넥슨 오픈 API에서 ‘서비스 단계’ 키를 새로 발급받아 입력해주세요.')}
            </Text>
          </View>
          <Pressable role="link" onPress={noop} className="flex-row items-center gap-1 self-end px-0.5 py-0.5">
            <Text className="text-xs font-semibold text-primary-ink">API 키 발급 방법 보기</Text>
            <ExternalLinkIcon className="h-3 w-3 text-primary-ink" aria-hidden />
          </Pressable>
        </View>
      }
      action={otherKeyFirst ? otherKey : retry}
      secondaryAction={!props.canEnterOtherKey ? undefined : otherKeyFirst ? retry : otherKey}
      testId="rate-limit-notice"
    />
  )
}
