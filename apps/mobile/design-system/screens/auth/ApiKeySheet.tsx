/**
 * 키 입력 상단 시트의 브라우저 판. 머리 줄의 열쇠 · 제목 · `일부 기능 제한` 배지 아래 키 입력 폼이 선다. 제목과 배지는 연 곳(`purpose`)이
 * 정한다
 */
import { API_KEY_FORM_TITLES, type ApiKeyFormPurpose } from '@maple-routine/core/features/auth/api-key-titles'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'

import type { ApiKeySheet as AppApiKeySheet } from '../../../src/app/auth/ApiKeySheet'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { AlertTriangleIcon, KeyRoundIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'
import { TopSheet } from '../../parts/organisms/TopSheet'
import { ApiKeyForm } from './ApiKeyForm'

export type ApiKeySheetPurpose = ApiKeyFormPurpose

/**
 * 키 입력 상단 시트. `purpose` 를 주지 않으면 로그인 화면의 `start` 다
 * @example <ApiKeySheet isSubmitting={false} onSubmit={noop} onClose={noop} />
 */
export function ApiKeySheet(props: Parameters<typeof AppApiKeySheet>[0]): React.JSX.Element {
  const purpose = props.purpose ?? 'start'
  const title = API_KEY_FORM_TITLES[purpose]
  return (
    <TopSheet label={title} testId="api-key-sheet" onClose={props.onClose}>
      <View className="gap-4">
        <View className="flex-row items-center gap-2.5">
          <IconBadge icon={KeyRoundIcon} size={32} />
          <Text className="flex-1 text-base font-bold text-text">{title}</Text>
          {/* 넥슨 로그인보다 제한된 경로라는 표시라, 넥슨 로그인이 없거나 키만 바꾸는 자리에서는 세우지 않는다 */}
          {NEXON_LOGIN_ENABLED && purpose === 'start' && (
            <Badge
              variant="error"
              icon={<AlertTriangleIcon className="h-3 w-3 text-error-ink" strokeWidth={2} aria-hidden />}
            >
              일부 기능 제한
            </Badge>
          )}
        </View>
        <ApiKeyForm isSubmitting={props.isSubmitting} onSubmit={props.onSubmit} initialApiKey={props.initialApiKey} />
      </View>
    </TopSheet>
  )
}
