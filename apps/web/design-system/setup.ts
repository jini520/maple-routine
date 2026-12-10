/**
 * 묶음(`components/bundle.js`)이 실릴 때 한 번 도는 준비. 게임 그림의 주소를 아티팩트의 `game-images/` 로 돌리고, 저장소 대신 데모
 * 값을 상태에 넣는다(메이플 ID 이름 · 자동 수수료의 MVP 등급). 게임 데이터 표는 묶을 때 fixture 로 시작하게 바꿔 두었다
 */
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useMvpGradeStore } from '@maple-routine/core/features/mvp-grade/store'
import { setAssetBaseUri } from '@maple-routine/core/lib/assets/asset-files'

import { DEMO_FEE_CONTEXT, DEMO_MAPLE_ID_NAMES, DESIGN_BASE } from './demo'

setAssetBaseUri(`${DESIGN_BASE}game-images/`)
useMapleIdNamesStore.setState({ names: DEMO_MAPLE_ID_NAMES })
useMvpGradeStore.setState({ context: DEMO_FEE_CONTEXT })
