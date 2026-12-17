import { SPLASH_LEAF_PATH, SPLASH_LEAF_VIEW_BOX } from '@maple-routine/tokens/splash-leaf'

import { Wordmark } from '../atoms/Wordmark'

/** 이름 글자 크기. 잎 높이(117%)는 앱 스플래시와 같아야 두 화면의 묶음이 같은 그림으로 보인다 */
const NAME_PX = 34
const LEAF_PX = Math.round(NAME_PX * 1.17)

/**
 * 로그인 창 머리의 잎과 이름 묶음. 앱 로그인 화면의 `NameLockup` 과 같은 그림이다.
 *
 * @example
 * <NameLockup />
 */
export function NameLockup() {
  return (
    <div role="img" aria-label="메이플 루틴" className="flex items-center gap-1.5">
      <svg
        width={(LEAF_PX * 127) / 130}
        height={LEAF_PX}
        viewBox={SPLASH_LEAF_VIEW_BOX}
        className="text-accent"
        aria-hidden="true"
      >
        <path d={SPLASH_LEAF_PATH} fill="currentColor" />
      </svg>
      <Wordmark height={NAME_PX} className="text-text" />
    </div>
  )
}
