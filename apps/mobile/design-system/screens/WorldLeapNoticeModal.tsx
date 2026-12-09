/**
 * 월드 이전으로 보이는 캐릭터를 관리 목록에서 어떻게 할지 묻는 모달의 브라우저 판. 앱은 월드 이전 스토어의 안내를 읽고, 브라우저 판은
 * 시작 상태 `notice` 를 그린다. 주 버튼과 닫기는 일을 하지 않는다
 *
 * 묻는 얼굴이 셋이다. 목적지를 짚었으면 `변경`, 짚은 캐릭터를 이미 관리 중이면 `목록에서 빼기`, 못 짚었으면 `캐릭터 관리로 이동` 이고,
 * 제목 · 월드 두 개 · 닫기 X 는 셋이 같다. 어느 캐릭터인지는 월드로 말한다. 두 캐릭터의 이름 · 레벨 · 직업이 같기 때문이다
 */
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import type { WorldLeapNoticeModalProps } from '../../src/app/WorldLeapNoticeModal'
import { ArrowRightIcon } from '../parts/atoms/Icon'
import { Text } from '../parts/atoms/Text'
import { INSET_ROW_CLASS } from '../parts/molecules/InsetRow'
import { NoticeModal } from '../parts/organisms/NoticeModal'
import { View } from '../native'

/** 갈리는 문구. 셋 다 **기록은 그대로 남는다**는 말로 끝난다. 그것이 사용자가 가장 걱정하는 것이다. */
const DESCRIPTION: Record<WorldLeapNotice['kind'], string> = {
  confirmed: '관리 캐릭터를 옮긴 월드 기준으로 바꿀까요? 지난 기록은 그대로 남습니다.',
  alreadyTracked:
    '옮겨간 캐릭터는 이미 관리 중이에요. 조회할 수 없는 옛 캐릭터를 목록에서 뺄까요? 지난 기록은 그대로 남습니다.',
  unknown:
    '옮겨간 캐릭터를 찾지 못했어요. 캐릭터 관리에서 직접 바꿔주세요. 지난 기록은 그대로 남습니다.',
}

const noop = (): void => {}

export function WorldLeapNoticeModal(
  props: WorldLeapNoticeModalProps & {
    /** 앱의 월드 이전 스토어가 든 안내. 없으면 모달을 그리지 않는다 */
    readonly notice?: WorldLeapNotice | null
  },
): React.JSX.Element | null {
  const notice = props.notice ?? null
  if (notice === null) {
    return null
  }

  const action =
    notice.kind === 'unknown'
      ? { label: '캐릭터 관리로 이동', onPress: props.onOpenCharacterManage }
      : { label: notice.kind === 'confirmed' ? '변경' : '목록에서 빼기', onPress: noop }

  return (
    <NoticeModal
      icon={ArrowRightIcon}
      // 실패가 아니라 알아차린 것 이라 `error` 가 아니다. 사용자가 잘못한 일이 없고 처방도
      // 한 번의 선택뿐이라, 안내 모달이 쓰는 `third` 를 그대로 쓴다.
      tone="third"
      title={`${notice.from.name} 님이 월드를 옮긴 것 같아요`}
      content={
        <View className={`flex-row items-center gap-2 ${INSET_ROW_CLASS}`}>
          <Text className="text-sm text-text-muted">{worldNameOf(notice.from.worldKey, notice.from.world ?? '')}</Text>
          <ArrowRightIcon className="h-3.5 w-3.5 text-text-muted" aria-hidden />
          <Text className="text-sm font-semibold text-text">
            {notice.kind === 'unknown' ? '?' : worldNameOf(notice.to.worldKey, notice.to.world)}
          </Text>
        </View>
      }
      description={DESCRIPTION[notice.kind]}
      action={action}
      onClose={noop}
      testId="world-leap-notice-overlay"
    />
  )
}
