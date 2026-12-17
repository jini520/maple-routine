/**
 * 계정 관리 목록의 브라우저 판. 넥슨 계정마다 `… 계정 설정` 행 하나와 그 아래 메이플 ID 이름이 선다.
 *
 * 앱은 계정 목록을 계정 관리 스토어에서 읽는다. 브라우저 판은 그 값을 장면 값으로 받고, 메이플 ID 이름은 앱과 같은 core 이름 표에서 읽는다.
 * 키 입력 시트와 키 거절 창은 열지 않고, 계정 한도 창만 장면이 연다
 */
import type { ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import {
  ACCOUNT_LIMIT_COPY,
  ACCOUNT_LOGIN_BLOCK_NOTE,
  INVALID_KEY_MARK,
  KEYLESS_SUB_ACCOUNT_LINE,
  NO_SUB_KEYS_COPY,
  REPLACE_EXISTING_KEY_COPY,
  replaceExistingKeyNoteOf,
} from '@maple-routine/core/features/account-manage/copy'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'

import { SETTINGS_CARD_CLASS } from '../../../src/app/settings/row-class'
import { Pressable, View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { KeyRoundIcon, PlusIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { NexonLoginButton } from '../../parts/molecules/NexonLoginButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { SettingsRow } from './SettingsRow'

/** 계정 하나. 앱의 `ManagedAccount` 가운데 목록과 상세가 그리는 칸이다 */
export type SceneAccount = Pick<ManagedAccount, 'key' | 'kind' | 'label' | 'invalid' | 'mapleIds'>

/** 계정 관리 장면 하나의 값. 앱의 계정 관리 스토어가 드는 목록이다 */
export interface SettingsAccountsScene {
  /** 계정 목록. `null` 은 아직 읽는 중이다 */
  readonly view: {
    /** 넥슨 ID 로 로그인했나. 아니면 넥슨 로그인 블록과 키 계정 카드가 선다 */
    readonly hasLogin: boolean
    /** 첫 줄이 메인 계정(넥슨 ID 계정 또는 메인 키 계정)이고 나머지가 API 키 부계정이다 */
    readonly accounts: readonly SceneAccount[]
    /** 서버에 등록돼 있지만 이 기기에 키가 없는 부계정이 있나 */
    readonly hasKeylessSubAccount: boolean
  } | null
  /** 장면이 여는 창. `limit` 은 계정 한도 안내다 */
  readonly overlay?: 'limit'
}

function noop(): void {}

/**
 * 계정 관리 화면
 * @example <SettingsAccountsScreen scene={{ view: { hasLogin: true, accounts, hasKeylessSubAccount: false } }} />
 */
export function SettingsAccountsScreen(props: { readonly scene: SettingsAccountsScene }): React.JSX.Element {
  const faq = useFaqSheet('app-settings')
  const { view } = props.scene
  const [main, ...subs] = view?.accounts ?? []

  return (
    <>
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">계정 관리</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className="gap-4 px-4 pb-4" testID="screen-SettingsAccounts">
          {view === null && <LoadingState size="page" message="불러오고 있어요" />}

          {view !== null && !view.hasLogin && (
            <>
              {NEXON_LOGIN_ENABLED && (
                <Card className={SETTINGS_CARD_CLASS} testID="account-login-block">
                  <Text className="px-2 pb-1.5 pt-2 text-xs text-text-muted">{ACCOUNT_LOGIN_BLOCK_NOTE}</Text>
                  <View className="mx-1 mb-2">
                    <NexonLoginButton onPress={noop} />
                  </View>
                </Card>
              )}
              {main !== undefined && (
                <Card className={SETTINGS_CARD_CLASS}>
                  <AccountRows account={main} last />
                </Card>
              )}
            </>
          )}

          {view !== null && view.hasLogin && main !== undefined && (
            <>
              <Card className={SETTINGS_CARD_CLASS}>
                <AccountRows account={main} last />
              </Card>

              <View className="gap-2">
                <Pressable role="button" onPress={noop} hitSlop={8} className="flex-row items-center gap-0.5 self-end px-1">
                  <PlusIcon className="h-3.5 w-3.5 text-primary-ink" strokeWidth={2} aria-hidden />
                  <Text className="text-xs font-semibold text-primary-ink">API 키 추가</Text>
                </Pressable>
                {subs.length === 0 ? (
                  <EmptyState icon={KeyRoundIcon} title={NO_SUB_KEYS_COPY.title} description={NO_SUB_KEYS_COPY.description} />
                ) : (
                  <Card className={SETTINGS_CARD_CLASS}>
                    {subs.map((account, index) => (
                      <AccountRows key={account.key} account={account} last={index === subs.length - 1} />
                    ))}
                  </Card>
                )}
                {view.hasKeylessSubAccount && (
                  <Card className={SETTINGS_CARD_CLASS} testID="account-keyless-sub">
                    <SettingsRow label={KEYLESS_SUB_ACCOUNT_LINE} onPress={noop} />
                  </Card>
                )}
              </View>
            </>
          )}
        </View>
      </ScreenScroll>

      {props.scene.overlay === 'limit' && <AccountLimitNotice />}
    </>
  )
}

/** 계정 하나. 누르는 `… 계정 설정` 행과 그 아래 메이플 ID 이름 · 대표 캐릭터 글자 */
function AccountRows(props: { account: SceneAccount; last: boolean }): React.JSX.Element {
  const { account } = props
  const nameOf = useMapleIdNameOf()
  return (
    <>
      <SettingsRow
        label={`${account.label} 설정`}
        onPress={noop}
        rightContent={account.invalid ? <Text className="text-xs font-semibold text-error-ink">{INVALID_KEY_MARK}</Text> : undefined}
      />
      {account.mapleIds.length > 0 && (
        <View className={`gap-2.5 px-3.5 pt-2 ${props.last ? 'pb-2.5' : 'pb-3.5'}`}>
          {account.mapleIds.map((mapleId) => (
            <View key={mapleId.accountId} className="gap-0.5" testID={`account-maple-id-${mapleId.accountId}`}>
              <Text className="text-sm font-semibold text-text">{nameOf(mapleId.accountId)}</Text>
              {mapleId.representative !== null && <Text className="text-xs text-text-muted">{mapleId.representative}</Text>}
            </View>
          ))}
        </View>
      )}
    </>
  )
}

/**
 * 넥슨 계정이 상한일 때 `API 키 추가` 가 띄우는 창. 창 섹션이 그리게 창만 따로 내보낸다
 * @example <AccountLimitNotice />
 */
export function AccountLimitNotice(): React.JSX.Element {
  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="primary"
      title={ACCOUNT_LIMIT_COPY.title}
      description={ACCOUNT_LIMIT_COPY.description}
      action={{ label: '확인', onPress: noop }}
      onClose={noop}
      testId="account-limit"
    />
  )
}

/**
 * 추가한 키가 등록된 부계정의 키일 때 그 계정의 키를 바꿀지 묻는 창. 창 섹션이 그리게 창만 따로 내보낸다
 * @param props.label 그 계정의 이름(`API 키 1 계정`)
 * @example <ReplaceExistingKeyNotice label="API 키 1 계정" />
 */
export function ReplaceExistingKeyNotice(props: { readonly label: string }): React.JSX.Element {
  return (
    <NoticeModal
      icon={KeyRoundIcon}
      tone="primary"
      title={REPLACE_EXISTING_KEY_COPY.title}
      description={replaceExistingKeyNoteOf(props.label)}
      action={{ label: REPLACE_EXISTING_KEY_COPY.action, onPress: noop, busy: false, disabled: false }}
      onClose={noop}
      closeDisabled={false}
      testId="replace-existing-key"
    />
  )
}
