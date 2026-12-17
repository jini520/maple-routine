/**
 * 설정 MVP 등급의 문구. 등급 변경 · 기록 고치기 · 기록 지우기 확인 · 읽기 실패다. 앱 페이지 · 시트와 웹 창이 같이 쓴다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { formatDayLabel } from '../../lib/calendar'
import { findMvpGrade } from '../../lib/mvp/grades'
import type { MvpGradeEntry } from '../../lib/mvp/history'

/** 등급 변경 · 기록 고치기의 제목과 고른 날의 뜻 한 줄 */
export const MVP_GRADE_EDIT_COPY = {
  change: { title: '등급 변경', description: '선택한 날부터 새 등급으로 계산해요.' },
  edit: { title: '등급 기록 고치기', description: '이 날부터 다음 기록 전까지 이 등급으로 계산해요.' },
} as const

/** 기록 고치기 아래의 지우기 줄 */
export const MVP_GRADE_REMOVE_LINE = '이 기록 지우기'

/** 기록 지우기 확인. 되돌릴 수 없어 주 버튼이 `그대로 두기` 이고 지우기는 아래 빨간 글자다 */
export const MVP_GRADE_DELETE_COPY = {
  title: '등급 기록을 지울까요?',
  keep: '그대로 두기',
  remove: '기록 지우기',
} as const

/** 기록 지우기 확인의 설명. 어느 기록인지 날짜와 등급으로 말한다 */
export function mvpGradeDeleteNoteOf(entry: MvpGradeEntry): string {
  return `${formatDayLabel(entry.startDate)}부터의 ${findMvpGrade(entry.grade)?.name ?? ''} 기록을 지워요. 되돌릴 수 없어요.`
}

/** 목록을 읽지 못했을 때. 실패를 빈 목록으로 보이지 않는다 */
export const MVP_GRADE_LOAD_FAILED = {
  title: 'MVP 등급을 불러오지 못했습니다',
  description: '저장된 기록을 읽지 못했습니다. 다시 시도해주세요.',
} as const
