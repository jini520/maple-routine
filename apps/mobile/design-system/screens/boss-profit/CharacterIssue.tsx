/**
 * 캐릭터 카드의 동기화 실패 표시의 브라우저 판. 금액 위 배지, 금액 자리의 `조회 불가` 알약, 누르면 뜨는 설명 팝오버다
 */
import { CHARACTER_ISSUE_EXPLANATION, CHARACTER_ISSUE_LABEL } from '@maple-routine/core/features/boss-profit/character-issue-text'

import type {
  CharacterIssueAmount as AppCharacterIssueAmount,
  CharacterIssueBadge as AppCharacterIssueBadge,
  CharacterIssuePopover as AppCharacterIssuePopover,
} from '../../../src/app/boss-profit/CharacterIssue'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import { Text } from '../../parts/atoms/Text'
import { AnchoredPopover } from '../../parts/molecules/Popover'
import { UnavailableBadge } from '../../parts/molecules/UnavailableBadge'

const ISSUE_POPOVER_WIDTH = 248

export function CharacterIssueBadge(props: Omit<Parameters<typeof AppCharacterIssueBadge>[0], 'ref'>): React.JSX.Element {
  const label = CHARACTER_ISSUE_LABEL[props.issue]
  return (
    <Pressable testID="character-issue-badge" role="button" aria-label={label} onPress={props.onToggle}>
      <Badge variant="error" size="xs" weight="bold">
        {label}
      </Badge>
    </Pressable>
  )
}

export function CharacterIssueAmount(props: Parameters<typeof AppCharacterIssueAmount>[0]): React.JSX.Element {
  return <UnavailableBadge testID="character-issue-amount" label={CHARACTER_ISSUE_LABEL.unavailable} onPress={props.onToggle} />
}

export function CharacterIssuePopover(props: Parameters<typeof AppCharacterIssuePopover>[0]): React.JSX.Element {
  const copy = CHARACTER_ISSUE_EXPLANATION[props.issue]
  return (
    <AnchoredPopover
      testID="character-issue-popover"
      ariaLabel={copy.title}
      closeLabel="설명 닫기"
      anchor={props.anchor}
      width={ISSUE_POPOVER_WIDTH}
      onClose={props.onClose}
      className="p-3"
    >
      <Text className="text-xs font-bold text-text">{copy.title}</Text>
      <Text className="mt-1 text-11 leading-relaxed text-text-muted">{copy.body}</Text>
      {props.issue === 'unavailable' && props.onOpenCharacterManage !== undefined && (
        <View className="mt-2.5 flex-row justify-end">
          <Button variant="soft" size="sm" onPress={props.onOpenCharacterManage}>
            캐릭터 관리로 이동
          </Button>
        </View>
      )}
    </AnchoredPopover>
  )
}
