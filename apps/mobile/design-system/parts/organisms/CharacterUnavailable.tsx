/**
 * 조회할 수 없는 캐릭터 안내 organism 의 브라우저 판. 앱처럼 카드에 쪽 크기의 빈 상태를 담는다
 */
import type { CharacterUnavailableNoticeProps } from '../../../src/components/organisms/CharacterUnavailable/CharacterUnavailableNotice'
import { Card } from '../atoms/Card'
import { AlertTriangleIcon } from '../atoms/Icon'
import { EmptyState } from '../molecules/EmptyState'

export function CharacterUnavailableNotice(props: CharacterUnavailableNoticeProps): React.JSX.Element {
  return (
    <Card testID="character-unavailable" className="p-6">
      <EmptyState
        size="page"
        icon={AlertTriangleIcon}
        title="이 캐릭터는 조회할 수 없습니다"
        description="넥슨 API가 이 캐릭터를 더 이상 조회하지 못합니다. 캐릭터 관리에서 추적을 해제하거나 다른 캐릭터로 바꿔주세요."
        action={{ label: '캐릭터 관리로 이동하기', onClick: props.onOpenCharacterManage }}
      />
    </Card>
  )
}
