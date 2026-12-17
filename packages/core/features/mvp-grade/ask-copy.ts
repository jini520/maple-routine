/**
 * MVP 등급을 묻는 모달의 제목 · 설명과 확인 자리의 체크 줄 문구. 앱 모달 · 온보딩과 웹 묻는 창 · 온보딩 창이 같이 쓴다.
 *
 * @see docs/features/mvp-grade.md 묻는 때와 화면
 */
import type { MvpAsk } from './ask'

/** 묻는 창의 두 화면. 고르기와 확인을 오간다 */
export type MvpAskScreen = 'pick' | 'confirm'

export interface MvpAskCopy {
  readonly title: string
  readonly description: string
}

const COPY = {
  select: { title: 'MVP 등급을 알려주세요', description: '고른 캐릭터의 메이플 ID마다 골라 주세요. 고르지 않으면 일반으로 계산해요.' },
  newId: {
    title: '새 메이플 ID의 MVP 등급을 알려주세요',
    description: '방금 등록한 캐릭터가 이 메이플 ID에 있어요. 고르지 않으면 일반으로 계산해요.',
  },
  weeklyPick: { title: '바뀐 등급을 골라 주세요', description: '바꾼 메이플 ID는 그 등급이 시작된 날을 함께 받아요.' },
  confirm: { title: '이 등급이 맞나요?', description: '경매장 수수료와 스타포스 비용을 이 등급으로 계산해요.' },
  weeklyConfirm: { title: '이번 주 MVP 등급이 맞나요?', description: '등급이 바뀌었으면 수정을 눌러 주세요.' },
} as const satisfies Record<string, MvpAskCopy>

/** 그 물음 · 화면의 머리 글 */
export function mvpAskCopyOf(kind: MvpAsk['kind'], screen: MvpAskScreen): MvpAskCopy {
  if (screen === 'confirm') return kind === 'weekly' ? COPY.weeklyConfirm : COPY.confirm
  if (kind === 'weekly') return COPY.weeklyPick
  return kind === 'newId' ? COPY.newId : COPY.select
}

/** 고르기 카드의 시작일 줄 이름. 주간 확인은 바꾼 ID 만 시작일을 받는다 */
export function mvpAskStartLabelOf(kind: MvpAsk['kind']): string {
  return kind === 'weekly' ? '바뀐 등급 적용 시작일' : '적용 시작일'
}

/** 확인 자리의 `앞으로 등급은 직접 바꿀게요` 체크 줄 */
export const MVP_WEEKLY_OFF_CHECK = {
  label: '앞으로 등급은 직접 바꿀게요',
  hint: '매주 등급 변경 여부를 확인하지 않아요. 설정에서 바꿀 수 있어요.',
} as const

/** 처음 고르는 흐름의 확인 자리에서 지난 기록이 있을 때만 서는 체크 줄 */
export const MVP_BULK_APPLY_CHECK = {
  label: '지난 기록에도 수수료 적용하기',
  hint: '적용 시작일부터의 판매 기록에 수수료를 반영해요. 직거래 기록은 나중에 없음으로 고칠 수 있어요.',
} as const
