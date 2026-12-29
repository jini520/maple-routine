/** 데모 화면 가운데 계정 관리 */
import { DEMO_API_KEY, demoAccounts } from '@maple-routine/core/features/tutorial/demo/accounts'
import type { AccountsScene } from '@maple-routine/core/features/tutorial/demo/scenes'

import { ApiKeySheet } from '../../auth/ApiKeySheet'
import { AccountManageScreenView } from '../../settings/SettingsAccountsScreen'
import { noop } from './demo-props'

export function AccountsDemo({ scene }: { scene: AccountsScene }): React.JSX.Element {
  return (
    <>
      <AccountManageScreenView faq={null} view={demoAccounts(scene)} onBack={noop} onAdd={noop} onOpenAccount={noop} onLinkNexon={noop} />
      {scene.sheet !== null && (
        <ApiKeySheet
          // 폼은 받은 키를 처음에만 읽는다.
          key={scene.sheet}
          purpose="add"
          isSubmitting={false}
          initialApiKey={scene.sheet === 'filled' ? DEMO_API_KEY : undefined}
          onSubmit={noop}
          onClose={noop}
        />
      )}
    </>
  )
}
