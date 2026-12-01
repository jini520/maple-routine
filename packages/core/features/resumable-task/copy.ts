/**
 * 이어서 하기 확인 창의 문구. 앱 `TaskResumeModal` 과 웹 이어서 하기 창이 같이 쓴다.
 *
 * @see docs/foundation/error-resilience.md 이어서 하는 작업
 */

/** 제목과 버튼. 제목에 작업 이름을 넣지 않는 것은 이름마다 조사(이/가)가 갈려서다 */
export const TASK_RESUME_COPY = {
  title: '끝나지 않은 작업이 있어요',
  action: '이어서 진행하기',
} as const

/** 설명. 중간에 닫힌 것이 앱에서는 앱이고 웹에서는 페이지라 둘로 둔다 */
export const TASK_RESUME_DESCRIPTION = {
  app: '앱이 중간에 닫혀 멈춘 작업이에요. 멈춘 곳부터 이어서 진행해요.',
  web: '페이지가 중간에 닫혀 멈춘 작업이에요. 멈춘 곳부터 이어서 진행해요.',
} as const
