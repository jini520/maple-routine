/**
 * 월드를 옮긴 것으로 보이는 캐릭터를 관리 목록에서 바꿀지 묻는 모달의 브라우저 판. 앱은 월드 이전 스토어의 캐릭터를 읽고, 브라우저 판은
 * `notices` 로 받은 캐릭터를 그린다. 주 버튼과 닫기는 일을 하지 않는다
 */
import { worldLeapCopyOf } from '@maple-routine/core/features/character-manage/copy'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { keepWords } from '@maple-routine/core/lib/keep-words'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import { ArrowRightIcon } from '../parts/atoms/Icon'
import { Text } from '../parts/atoms/Text'
import { CharacterAvatar } from '../parts/molecules/CharacterAvatar'
import { INSET_ROW_CLASS } from '../parts/molecules/InsetRow'
import { NoticeModal } from '../parts/organisms/NoticeModal'
import { View } from '../native'

const noop = (): void => {}

/** `옛 월드 → 새 월드` 한 줄. 이름 아래에 설 때는 한 단계 작다 */
function WorldsLine(props: { notice: WorldLeapNotice; small?: boolean }): React.JSX.Element {
  const { from, to } = props.notice
  const text = props.small ? 'text-xs' : 'text-sm'
  return (
    <View className={`flex-row items-center ${props.small ? 'gap-1.5' : 'gap-2'}`}>
      <Text className={`${text} text-text-muted`}>{worldNameOf(from.worldKey, from.world ?? '')}</Text>
      <ArrowRightIcon className={`${props.small ? 'h-3 w-3' : 'h-3.5 w-3.5'} text-text-muted`} aria-hidden />
      <Text className={`${text} font-semibold text-text`}>{worldNameOf(to.worldKey, to.world)}</Text>
    </View>
  )
}

/** 안내의 내용. 1캐릭터는 이름이 제목에 있어 월드 한 줄만 둔다 */
function LeapRows(props: { notices: readonly WorldLeapNotice[] }): React.JSX.Element {
  if (props.notices.length === 1) {
    return (
      <View className={INSET_ROW_CLASS}>
        <WorldsLine notice={props.notices[0]!} />
      </View>
    )
  }
  return (
    <View className="gap-1.5">
      {props.notices.map((notice) => (
        <View key={notice.from.ocid} className={`flex-row items-center gap-2.5 ${INSET_ROW_CLASS}`}>
          <CharacterAvatar overFrame mirrored imageUrl={notice.from.imageUrl} name={notice.from.name} size={36} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="text-sm font-semibold text-text">{notice.from.name}</Text>
            <WorldsLine notice={notice} small />
          </View>
        </View>
      ))}
    </View>
  )
}

export function WorldLeapNoticeModal(props: {
  /** 앱의 월드 이전 스토어가 든 캐릭터. 비면 모달을 그리지 않는다 */
  readonly notices: readonly WorldLeapNotice[]
}): React.JSX.Element | null {
  if (props.notices.length === 0) return null

  const copy = worldLeapCopyOf(props.notices)
  return (
    <NoticeModal
      icon={ArrowRightIcon}
      // 실패가 아니라 알아차린 것이라 `error` 를 쓰지 않는다.
      tone="third"
      title={copy.title}
      content={<LeapRows notices={props.notices} />}
      description={keepWords(copy.description)}
      action={{ label: copy.action, onPress: noop }}
      onClose={noop}
      testId="world-leap-notice-overlay"
    />
  )
}
