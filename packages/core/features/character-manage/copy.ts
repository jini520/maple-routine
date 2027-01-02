import type { WorldLeapNotice } from './world-leap'

/** 메이플 ID 를 비활성화하는 저장의 확인 창. 앱과 웹이 함께 쓴다 */
export const DEACTIVATE_MAPLE_ID_COPY = {
  title: '메이플 ID를 비활성화할까요?',
  description: '관리하는 캐릭터가 없어서 기록이 모든 화면에서 숨겨져요. 캐릭터를 다시 추가하면 보여요.',
  action: '저장',
}

/**
 * 월드 이전 안내의 제목 · 설명 · 주 버튼. 앱과 웹이 함께 쓴다.
 *
 * 일부만 이미 관리 중이면 바꾸는 말을 쓴다. 저장이 바꾸기와 빼기를 함께 하고, 빼는 말은 바뀌는 캐릭터까지 빼는 것으로 읽힌다.
 *
 * @param notices 안내에 선 캐릭터. 하나 이상
 */
export function worldLeapCopyOf(notices: readonly WorldLeapNotice[]): { title: string; description: string; action: string } {
  const single = notices.length === 1
  const removesOnly = notices.every((notice) => notice.kind === 'alreadyTracked')
  return {
    title: `${single ? `${notices[0]!.from.name} 님이` : `${notices.length}캐릭터가`} 월드를 옮긴 것 같아요`,
    description: removesOnly
      ? '옮겨간 캐릭터는 이미 관리 중이에요. 조회할 수 없는 옛 캐릭터를 목록에서 뺄까요? 지난 기록은 그대로 남습니다.'
      : '관리 캐릭터를 옮긴 월드 기준으로 바꿀까요? 지난 기록은 그대로 남습니다.',
    action: removesOnly ? '목록에서 빼기' : single ? '변경' : '모두 변경',
  }
}
