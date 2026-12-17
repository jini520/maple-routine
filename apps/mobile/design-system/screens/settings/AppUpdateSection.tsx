/**
 * 앱 정보의 업데이트 카드 브라우저 판. 지금 도는 번들의 버전 · 상태 줄과 `업데이트 확인` 버튼이고, 상태와 버전은 앱처럼 라이브 업데이트 스토어의 값을
 * props 로 받는다
 */
import type { LiveUpdateStatus } from '@maple-routine/core/features/live-update/store'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'

import type { AppUpdateSectionProps } from '../../../src/app/settings/AppUpdateSection'
import { SETTINGS_CARD_CLASS, SETTINGS_ROW_CLASS } from '../../../src/app/settings/row-class'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Text } from '../../parts/atoms/Text'

/**
 * 업데이트 카드
 * @example <AppUpdateSection state={state} actions={{ check: async () => {} }} fallbackVersion="1.0.14+1" />
 */
export function AppUpdateSection(props: AppUpdateSectionProps): React.JSX.Element {
  const { state, actions } = props

  const statusText: Record<LiveUpdateStatus, string> = {
    idle: '탭하여 확인',
    checking: '확인하고 있어요',
    'up-to-date': '최신 버전입니다',
    'update-available': `새 버전 v${state.availableVersion === null ? null : formatAppVersion(state.availableVersion)} 있음`,
    'store-required': '스토어 업데이트 필요',
    'confirm-cellular': '다운로드 대기',
    downloading: `다운로드 중 ${state.downloadProgress}%`,
    'background-downloading': `다운로드 중 ${state.downloadProgress}%`,
    'ready-to-apply': '업데이트 준비됨',
    applying: '적용하고 있어요',
    'check-error': '확인에 실패했습니다',
    'download-error': '다운로드에 실패했습니다',
    'background-download-error': '다운로드에 실패했습니다',
    'apply-error': '적용에 실패했습니다',
    unsupported: '이 플랫폼에서는 지원되지 않습니다',
  }

  const displayedVersion = formatAppVersion(state.currentVersion ?? props.fallbackVersion)
  const isUnsupported = state.status === 'unsupported'
  const isBusy =
    state.status === 'checking' ||
    state.status === 'downloading' ||
    state.status === 'background-downloading' ||
    state.status === 'applying'
  const highlight =
    state.status === 'check-error' ||
    state.status === 'download-error' ||
    state.status === 'background-download-error' ||
    state.status === 'apply-error'
      ? 'text-sm text-error-ink'
      : state.status === 'update-available' ||
          state.status === 'ready-to-apply' ||
          state.status === 'store-required'
        ? 'text-sm font-semibold text-primary-ink'
        : 'text-sm text-text-muted'

  return (
    <Card className={SETTINGS_CARD_CLASS}>
      <View className={SETTINGS_ROW_CLASS}>
        <Text className="text-sm font-semibold text-text">현재 버전</Text>
        <View className="flex-row items-center gap-2">
          {state.channel === 'beta' && (
            <Badge variant="primary">beta</Badge>
          )}
          <Text className="text-sm text-text-muted">{displayedVersion}</Text>
        </View>
      </View>

      <View className={SETTINGS_ROW_CLASS}>
        <Text className="text-sm font-semibold text-text">상태</Text>
        <Text className={highlight}>{statusText[state.status]}</Text>
      </View>

      {!isUnsupported && (
        <View className="pb-0.5 pt-1.5">
          <Button
            variant="primary"
            onPress={() => {
              void actions.check()
            }}
            disabled={isBusy}
            busy={isBusy}
            className={`w-full flex-row items-center justify-center${
              isBusy ? ' opacity-50' : ''
            }`}
          >
            업데이트 확인
          </Button>
        </View>
      )}
    </Card>
  )
}
