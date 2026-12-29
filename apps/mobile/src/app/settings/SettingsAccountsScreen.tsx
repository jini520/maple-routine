/**
 * 계정 관리 목록. 넥슨 계정마다 `… 계정 설정` 행 하나와 그 아래 메이플 ID 이름이 선다.
 *
 * 넥슨 로그인 사용자는 넥슨 ID 계정 카드, `API 키 추가` 글자 버튼, API 키 계정 카드 차례다. 로그인하지 않은 사용자는 넥슨 로그인
 * 블록과 키 계정 카드다. 부계정은 넥슨 로그인 사용자만 넣는다. 서버에 등록돼 있지만 이 기기에 키가 없는 부계정이 있으면 API 키 계정
 * 카드 아래에 그것을 알리는 줄이 서고, 누르면 키 입력 시트가 열린다.
 *
 * @see docs/features/auth.md 계정 관리
 */
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Card, KeyRoundIcon, PlusIcon, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { NexonLoginButton } from '../../components/molecules/NexonLoginButton/NexonLoginButton'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import type { AccountManageView, ManagedAccount } from '@maple-routine/core/features/account-manage/accounts'
import {
  ACCOUNT_LIMIT_COPY,
  ACCOUNT_LOGIN_BLOCK_NOTE,
  INVALID_KEY_MARK,
  KEYLESS_SUB_ACCOUNT_LINE,
  NO_SUB_KEYS_COPY,
  REPLACE_EXISTING_KEY_COPY,
  replaceExistingKeyNoteOf,
} from '@maple-routine/core/features/account-manage/copy'
import { useAccountManageStore, type UnregistrableReason } from '@maple-routine/core/features/account-manage/store'
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { useAuthStore } from '@maple-routine/core/features/auth/store'
import { linkedMapleIdToOpen } from '@maple-routine/core/features/character-manage/open-after-link'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { ApiKeySheet } from '../auth/ApiKeySheet'
import { UnregistrableKeyModal } from '../auth/UnregistrableKeyModal'
import { useScreenTutorial } from '../tutorial/use-screen-tutorial'
import { SETTINGS_CARD_CLASS } from './row-class'
import { SettingsRow } from './SettingsRow'

export function SettingsAccountsScreen(): React.JSX.Element {
  // 계정 관리는 앱 설정의 하위 페이지라 그 묶음을 함께 쓴다.
  const faq = useFaqSheet('app-settings')
  const navigation = useSettingsNavigation()
  const view = useAccountManageStore((state) => state.view)
  const [adding, setAdding] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [rejection, setRejection] = useState<UnregistrableReason | null>(null)
  const [limitOpen, setLimitOpen] = useState(false)
  // 추가한 키가 등록된 부계정의 키면 그 계정의 키를 바꿀지 묻는다. 시트는 그 뒤에 그대로 있다.
  const [replacing, setReplacing] = useState<{ accountKey: string; label: string; apiKey: string } | null>(null)
  const [replaceBusy, setReplaceBusy] = useState(false)

  useFocusEffect(
    useCallback(() => {
      void useAccountManageStore.getState().load()
    }, []),
  )

  useScreenTutorial('accounts', { ready: view !== null && !adding })

  const openAccount = (account: ManagedAccount): void => {
    navigation.navigate('SettingsAccountDetail', { accountKey: account.key })
  }

  /** 새로 등록한 계정의 메이플 ID 를 고른 채 캐릭터 관리를 연다. 캐릭터를 고르기 전에는 그 기록이 어디에도 보이지 않는다. */
  const openCharacters = (mapleId: string): void => {
    navigation.navigate('SettingsCharacters', { mapleId })
  }

  const startAdding = (): void => {
    if (view?.canAdd === true) setAdding(true)
    else setLimitOpen(true)
  }

  const submitKey = async (apiKey: string): Promise<void> => {
    setSubmitting(true)
    const result = await useAccountManageStore.getState().addKey(apiKey)
    setSubmitting(false)
    if (result.outcome === 'saved') {
      setAdding(false)
      if (result.mapleIdToOpen !== undefined) openCharacters(result.mapleIdToOpen)
    } else if (result.outcome === 'rejected') setRejection(result.reason)
    else if (result.outcome === 'existing') setReplacing({ accountKey: result.accountKey, label: result.label, apiKey })
    else if (result.outcome === 'limit') {
      setAdding(false)
      setLimitOpen(true)
    }
  }

  const confirmReplace = async (): Promise<void> => {
    if (replacing === null) return
    setReplaceBusy(true)
    const result = await useAccountManageStore.getState().replaceWithKey(replacing.accountKey, replacing.apiKey)
    setReplaceBusy(false)
    setReplacing(null)
    if (result.outcome === 'saved') setAdding(false)
    else if (result.outcome === 'rejected') setRejection(result.reason)
  }

  const linkNexon = async (): Promise<void> => {
    // 로그인 화면의 새 로그인이 아니라 today 의 `넥슨 ID 연동하기` 와 같은 연동이다. 추적 목록을 비우지 않는다.
    if (!(await useAuthStore.getState().signInWithNexonAccount())) return
    void useAccountManageStore.getState().load()
    const mapleId = await linkedMapleIdToOpen()
    if (mapleId !== null) openCharacters(mapleId)
  }

  return (
    <>
      <AccountManageScreenView
        faq={faq}
        view={view}
        onBack={() => navigation.goBack()}
        onAdd={startAdding}
        onOpenAccount={openAccount}
        onLinkNexon={() => void linkNexon()}
      />

      {adding && (
        <ApiKeySheet
          purpose="add"
          isSubmitting={submitting}
          onSubmit={(apiKey) => void submitKey(apiKey)}
          onClose={() => setAdding(false)}
        />
      )}
      {rejection !== null && <UnregistrableKeyModal reason={rejection} onClose={() => setRejection(null)} />}
      {replacing !== null && (
        <NoticeModal
          icon={KeyRoundIcon}
          tone="primary"
          title={REPLACE_EXISTING_KEY_COPY.title}
          description={replaceExistingKeyNoteOf(replacing.label)}
          action={{ label: REPLACE_EXISTING_KEY_COPY.action, onPress: () => void confirmReplace(), busy: replaceBusy, disabled: replaceBusy }}
          onClose={() => setReplacing(null)}
          closeDisabled={replaceBusy}
          testId="replace-existing-key"
        />
      )}
      {limitOpen && (
        <NoticeModal
          icon={KeyRoundIcon}
          tone="primary"
          title={ACCOUNT_LIMIT_COPY.title}
          description={ACCOUNT_LIMIT_COPY.description}
          action={{ label: '확인', onPress: () => setLimitOpen(false) }}
          onClose={() => setLimitOpen(false)}
          testId="account-limit"
        />
      )}
    </>
  )
}

export interface AccountManageScreenViewProps {
  faq: FaqSheetContent | null
  /** 읽기 전이면 `null` */
  view: AccountManageView | null
  onBack: () => void
  /** `API 키 추가` 와 이 기기에 키가 없는 부계정 줄 */
  onAdd: () => void
  onOpenAccount: (account: ManagedAccount) => void
  onLinkNexon: () => void
}

/** 받은 값만 그리는 계정 관리 목록. 튜토리얼의 데모 화면도 이것을 쓴다 */
export function AccountManageScreenView({ faq, view, onBack, onAdd, onOpenAccount, onLinkNexon }: AccountManageScreenViewProps): React.JSX.Element {
  const [main, ...subs] = view?.accounts ?? []
  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={onBack} />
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
              <TutorialAnchor name="account-login">
                <Card className={SETTINGS_CARD_CLASS} testID="account-login-block">
                  <Text className="px-2 pb-1.5 pt-2 text-xs text-text-muted">{ACCOUNT_LOGIN_BLOCK_NOTE}</Text>
                  {/* 카드 모서리(14)와 버튼 그림의 모서리(6)가 붙으면 어긋나 보여 좌우를 줄이고 아래를 띄운다. */}
                  <View className="mx-1 mb-2">
                    <NexonLoginButton onPress={onLinkNexon} />
                  </View>
                </Card>
              </TutorialAnchor>
            )}
            {main !== undefined && (
              <Card className={SETTINGS_CARD_CLASS}>
                <AccountRows account={main} last onOpen={onOpenAccount} />
              </Card>
            )}
          </>
        )}

        {view !== null && view.hasLogin && main !== undefined && (
          <>
            <Card className={SETTINGS_CARD_CLASS}>
              <AccountRows account={main} last onOpen={onOpenAccount} />
            </Card>

            <View className="gap-2">
              <TutorialAnchor name="account-add" className="self-end">
                <Pressable
                  role="button"
                  onPress={onAdd}
                  hitSlop={8}
                  className="flex-row items-center gap-0.5 px-1"
                >
                  <PlusIcon className="h-3.5 w-3.5 text-primary-ink" strokeWidth={2} aria-hidden />
                  <Text className="text-xs font-semibold text-primary-ink">API 키 추가</Text>
                </Pressable>
              </TutorialAnchor>
              {subs.length === 0 ? (
                <EmptyState
                  icon={KeyRoundIcon}
                  title={NO_SUB_KEYS_COPY.title}
                  description={NO_SUB_KEYS_COPY.description}
                />
              ) : (
                <TutorialAnchor name="account-added">
                  <Card className={SETTINGS_CARD_CLASS}>
                    {subs.map((account, index) => (
                      <AccountRows key={account.key} account={account} last={index === subs.length - 1} onOpen={onOpenAccount} />
                    ))}
                  </Card>
                </TutorialAnchor>
              )}
              {view.hasKeylessSubAccount && (
                <Card className={SETTINGS_CARD_CLASS} testID="account-keyless-sub">
                  <SettingsRow label={KEYLESS_SUB_ACCOUNT_LINE} onPress={onAdd} />
                </Card>
              )}
            </View>
          </>
        )}
      </View>
    </ScreenScroll>
  )
}

/** 계정 하나. 누르는 `… 계정 설정` 행과 그 아래 메이플 ID 이름 · 대표 캐릭터 글자. */
function AccountRows(props: { account: ManagedAccount; last: boolean; onOpen: (account: ManagedAccount) => void }): React.JSX.Element {
  const { account } = props
  const nameOf = useMapleIdNameOf()
  return (
    <>
      <SettingsRow
        label={`${account.label} 설정`}
        onPress={() => props.onOpen(account)}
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
