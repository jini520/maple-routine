/**
 * 넥슨 계정 하나의 상세 브라우저 판. 위에 `메이플 ID 이름` 카드, 아래에 `API 키` 카드다. 넥슨 ID 계정에는 `API 키` 카드가 없다.
 *
 * 앱은 계정을 계정 관리 스토어에서 찾는다. 브라우저 판은 그 계정을 장면 값으로 받고, 메이플 ID 이름은 앱과 같은 core 이름 표에서 읽는다.
 * 이름 칸은 고치지 않은 장면이라 `저장` 이 꺼진 모양이다. 키 입력 시트는 열지 않고, `API 키 삭제` 물음만 장면이 연다
 */
import { API_KEY_DELETE_COPY } from '@maple-routine/core/features/account-manage/copy'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { MAPLE_ID_NAME_MAX_BYTES, useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'

import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { AlertTriangleIcon, PencilIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { TextInput } from '../../parts/atoms/TextInput'
import { BackButton } from '../../parts/molecules/BackButton'
import { InsetNote } from '../../parts/molecules/InsetRow'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SectionTitle } from './SectionTitle'
import type { SceneAccount } from './SettingsAccountsScreen'
import { SettingsRow } from './SettingsRow'

/** 계정 설정 장면 하나의 값 */
export interface SettingsAccountDetailScene {
  /** 연 계정. `undefined` 는 아직 읽는 중이다 */
  readonly account: SceneAccount | undefined
  /** 장면이 여는 창. `deleteKey` 는 `API 키 삭제` 물음이다 */
  readonly overlay?: 'deleteKey'
}

function noop(): void {}

/**
 * 계정 설정 화면
 * @example <SettingsAccountDetailScreen scene={{ account, overlay: 'deleteKey' }} />
 */
export function SettingsAccountDetailScreen(props: { readonly scene: SettingsAccountDetailScene }): React.JSX.Element {
  const faq = useFaqSheet('app-settings')
  const { account } = props.scene

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">{account === undefined ? '계정 설정' : `${account.label} 설정`}</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsAccountDetail">
          {account === undefined ? (
            <LoadingState size="page" message="불러오고 있어요" />
          ) : (
            <>
              {account.mapleIds.length > 0 && <NameFields account={account} />}
              {account.kind !== 'login' && <KeyRows account={account} />}
            </>
          )}
        </View>
      </ScreenScroll>

      {props.scene.overlay === 'deleteKey' && <ApiKeyDeleteNotice />}
    </>
  )
}

/** 메이플 ID 이름 칸들. 칸 위에 대표 캐릭터 라벨, 칸 오른쪽에 연필 아이콘, 카드 맨 아래 `저장` 이다 */
function NameFields(props: { account: SceneAccount }): React.JSX.Element {
  const names = useMapleIdNamesStore((state) => state.names)
  // 고친 칸이 없는 장면이다
  const changed = false

  return (
    <View className="gap-2">
      <SectionTitle>메이플 ID 이름</SectionTitle>
      <Card className="gap-3 p-3">
        {props.account.mapleIds.map((mapleId) => (
          <View key={mapleId.accountId} className="gap-1.5">
            {mapleId.representative !== null && <Text className="px-0.5 text-xs text-text-muted">대표 캐릭터 {mapleId.representative}</Text>}
            <View className="relative flex-row items-center">
              <TextInput
                aria-label={`${mapleId.representative ?? mapleIdNameOf(mapleId.accountId)} 메이플 ID 이름`}
                testID={`maple-id-name-${mapleId.accountId}`}
                value={names[mapleId.accountId] ?? ''}
                placeholder={mapleIdNameOf(mapleId.accountId)}
                maxBytes={MAPLE_ID_NAME_MAX_BYTES}
                autoCorrect={false}
                spellCheck={false}
                className="h-12 w-full rounded-[10px] bg-card-inset px-3.5 pr-11 text-base text-text"
              />
              <View className="absolute right-3.5" pointerEvents="none">
                <PencilIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
              </View>
            </View>
          </View>
        ))}
        <Button variant="primary" onPress={noop} disabled={!changed} className={`mt-2 w-full items-center${changed ? '' : ' opacity-50'}`}>
          저장
        </Button>
      </Card>
    </View>
  )
}

/** `API 키` 카드. `API 키 변경` 과, 부계정만 `API 키 삭제` 가 있다 */
function KeyRows(props: { account: SceneAccount }): React.JSX.Element {
  return (
    <View className="gap-2">
      <SectionTitle>API 키</SectionTitle>
      <Card className={SETTINGS_CARD_CLASS}>
        <SettingsRow label="API 키 변경" onPress={noop} />
        {props.account.kind === 'subKey' && <SettingsRow label="API 키 삭제" danger showChevron={false} onPress={noop} />}
      </Card>
    </View>
  )
}

/**
 * 부계정의 `API 키 삭제` 를 누르면 뜨는 물음. 창 섹션이 그리게 창만 따로 내보낸다
 * @example <ApiKeyDeleteNotice />
 */
export function ApiKeyDeleteNotice(): React.JSX.Element {
  return (
    <NoticeModal
      icon={AlertTriangleIcon}
      tone="error"
      title={API_KEY_DELETE_COPY.title}
      content={<InsetNote>{API_KEY_DELETE_COPY.note}</InsetNote>}
      action={{ label: API_KEY_DELETE_COPY.keep, onPress: noop, disabled: false }}
      secondaryAction={{
        label: API_KEY_DELETE_COPY.remove,
        onPress: noop,
        danger: true,
        busy: false,
        disabled: false,
      }}
      onClose={noop}
      closeDisabled={false}
      testId="delete-api-key-confirm"
    />
  )
}
