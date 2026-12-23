/**
 * 메이플 ID 드롭다운 organism 의 브라우저 판. 칸과 목록 줄이 같은 `AccountRow` 이고, 목록은 브라우저 판 `SelectField` 가 띄운다. 처음부터
 * 펼친 장면은 브라우저 판에만 있는 `initialOpen` 으로 그린다
 */
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { FACE_AVATAR_SIZE } from '@maple-routine/core/lib/face-crop'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import type { AccountRowProps, AccountSelectProps } from '../../../src/components/organisms/AccountSelect/AccountSelect'
import { ROW_PADDING } from '../../../src/components/organisms/AccountSelect/account-row-padding'
import type { SelectOption } from '../../../src/components/organisms/SelectField/SelectField'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Badge } from '../atoms/Badge'
import { CellButton } from '../atoms/PressableCell'
import { Text } from '../atoms/Text'
import { CharacterAvatar, UnknownCharacterFace } from '../molecules/CharacterAvatar'
import { SelectChevron, SelectField } from './SelectField'

/** 메이플 ID 표시 한 줄. 이름 아래에 대표 캐릭터를 둔다 */
export function AccountRow(props: AccountRowProps): React.JSX.Element {
  const { accountId, representative } = props.summary
  const emblem = worldEmblemUrl(representative.worldKey)
  const worldName = worldNameOf(representative.worldKey, representative.world)
  const nameOf = useMapleIdNameOf()

  return (
    <View className="flex-row items-center gap-2.5">
      <CharacterAvatar
        overFrame
        imageTestID={`account-select-face-${accountId}`}
        mirrored
        imageUrl={props.portraitUrl}
        name={representative.name}
        size={FACE_AVATAR_SIZE}
        className="shrink-0"
        fallback={<UnknownCharacterFace testID={`account-select-face-fallback-${accountId}`} size={FACE_AVATAR_SIZE} mirrored />}
      />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-sm font-semibold text-text">
          {nameOf(accountId)}
        </Text>
        <View className="flex-row items-center gap-1">
          {emblem !== null && (
            <View testID={`account-select-emblem-${accountId}`} className="shrink-0">
              <img src={imageUri(emblem)} alt={worldName} style={{ height: 17, width: 'auto' }} />
            </View>
          )}
          <Text numberOfLines={1} className="min-w-0 flex-1 text-xs text-text-muted">
            {`${worldName} Lv.${representative.level} ${representative.name}`}
          </Text>
        </View>
      </View>
      {props.trailing}
    </View>
  )
}

/** 고른 캐릭터가 없어 기록이 숨은 메이플 ID 의 배지 */
function InactiveBadge(): React.JSX.Element {
  return (
    <Badge variant="muted" className="shrink-0">
      비활성화
    </Badge>
  )
}

export function AccountSelect(props: AccountSelectProps & { readonly initialOpen?: boolean }): React.JSX.Element {
  const nameOf = useMapleIdNameOf()
  const selected = props.accounts.find((account) => account.accountId === props.selectedAccountId)
  if (selected === undefined) return <></>

  const byId = new Map(props.accounts.map((account) => [account.accountId, account]))
  const options: SelectOption[] = props.accounts.map((account) => {
    const { representative } = account
    const worldName = worldNameOf(representative.worldKey, representative.world)
    const inactive = props.inactiveMapleIds.has(account.accountId) ? ', 비활성화' : ''
    return {
      value: account.accountId,
      label: `${nameOf(account.accountId)}, ${worldName} Lv.${representative.level} ${representative.name}${inactive}`,
      group: props.groupOf?.[account.accountId],
    }
  })

  return (
    <SelectField
      label="메이플 ID"
      testID="account-select"
      options={options}
      selected={props.selectedAccountId}
      initialOpen={props.initialOpen}
      onSelect={(value) => {
        if (value !== null) props.onSelect(value)
      }}
      boxClassName={`rounded-[10px] bg-card-inset ${ROW_PADDING}`}
      renderTrigger={(open, isOpen) => (
        <CellButton testID="account-select-button" role="button" aria-expanded={isOpen} onPress={open} className="flex-1">
          <AccountRow
            summary={selected}
            portraitUrl={props.portraitByAccountId[selected.accountId] ?? null}
            trailing={
              <>
                {props.inactiveMapleIds.has(selected.accountId) && <InactiveBadge />}
                <SelectChevron open={isOpen} />
              </>
            }
          />
        </CellButton>
      )}
      renderOption={(option) => {
        const account = option.value === null ? undefined : byId.get(option.value)
        return account === undefined ? null : (
          <AccountRow
            summary={account}
            portraitUrl={props.portraitByAccountId[account.accountId] ?? null}
            trailing={props.inactiveMapleIds.has(account.accountId) ? <InactiveBadge /> : undefined}
          />
        )
      }}
    />
  )
}
