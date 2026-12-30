/** 데모 화면 가운데 설정 · 계정 관리 창 · 키 입력 창 */
import { API_KEY_FORM_TITLES } from '@maple-routine/core/features/auth/api-key-titles'
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { dataStartDateText } from '@maple-routine/core/features/data-start-date/copy'
import { DEMO_API_KEY, demoAccounts } from '@maple-routine/core/features/tutorial/demo/accounts'
import { DEMO_CHARACTERS } from '@maple-routine/core/features/tutorial/demo/characters'
import type { AccountsScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { TRACKING_MODE_LABELS } from '@maple-routine/core/features/tracking-mode/copy'
import { formatAppVersion } from '@maple-routine/core/lib/app-version'
import { mapleIdNameOf } from '@maple-routine/core/lib/maple-id-name'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

import { AccountManageModal } from '../../../components/organisms/AccountManageModals'
import { ApiKeyForm } from '../../../components/organisms/ApiKeyForm'
import { ApiKeyWindow } from '../../../components/organisms/ApiKeyWindow'
import { WEB_THEME_LABELS } from '../../../components/organisms/ThemeModal'
import { AppSettingsBody } from '../../../components/templates/AppSettingsBody'
import { webAppInfoPort } from '../../../native/adapters/web-native'
import { useDocumentTheme } from '../../../theme/web-theme'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'

/** 계정 관리 창의 뒤에 있는 설정 */
export function AppSettingsDemo({ now }: { readonly now: Date }) {
  const theme = useDocumentTheme()
  return (
    <DemoPage pathname="/settings/app">
      <AppSettingsBody
        faq={null}
        characterCount={DEMO_CHARACTERS.length}
        trackingLabel={TRACKING_MODE_LABELS.auto}
        themeLabel={WEB_THEME_LABELS[theme]}
        version={formatAppVersion(webAppInfoPort.version())}
        dataStartLabel={dataStartDateText(historyFloorDateKey(getCurrentKstDateKey(now)))}
        onOpenDataStart={noop}
        onOpenAccounts={noop}
        onOpenCharacters={noop}
        onOpenBosses={noop}
        onOpenTrackingMode={noop}
        onOpenTheme={noop}
        onOpenMvpGrade={noop}
        onOpenAbout={noop}
      />
    </DemoPage>
  )
}

export function AccountsDemo({ scene }: { readonly scene: AccountsScene }) {
  if (scene.sheet === null) {
    return (
      <AccountManageModal
        view={demoAccounts(scene)}
        nexonLoginEnabled
        nameOf={(accountId) => mapleIdNameOf(accountId)}
        onAdd={noop}
        onOpenAccount={noop}
        onLinkNexon={noop}
        onClose={noop}
      />
    )
  }
  return (
    <ApiKeyWindow
      title={API_KEY_FORM_TITLES.add}
      // 폼은 받은 키를 처음에만 읽는다.
      form={<ApiKeyForm key={scene.sheet} initialApiKey={scene.sheet === 'filled' ? DEMO_API_KEY : undefined} submitting={false} onSubmit={noop} />}
      onClose={noop}
    />
  )
}
