/**
 * 기록 시작일을 묻는 세 자리(온보딩 단계 · 업데이트 뒤 창 · 설정 창)의 문구. 앱과 웹이 같은 문구를 쓴다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { formatDayLabel } from '../../lib/calendar'

export const DATA_START_TITLE = '기록을 시작할 날짜를 골라 주세요'

export const DATA_START_DESCRIPTION =
  '고른 날짜부터 넥슨 Open API의 기록을 불러와요. 보스 처치 기록은 최근 2주 치만 불러올 수 있어요. 날짜는 설정에서 바꿀 수 있어요.'

/** 날짜 줄과 설정 행 · 설정 창의 이름 */
export const DATA_START_LABEL = '기록 시작일'

export const DATA_START_SETTINGS_DESCRIPTION = '날짜를 늦추면 그 앞에 불러온 기록을 숨겨요. 지우지 않아서 다시 앞당기면 보여요.'

/** 연도를 붙인 날짜. 기본값이 1년 넘게 앞이라 연도가 없으면 어느 해인지 모른다 */
export function dataStartDateText(dateKey: string): string {
  return `${dateKey.slice(0, 4)}년 ${formatDayLabel(dateKey)}`
}
