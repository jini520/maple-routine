/**
 * 웹 화면 묶음이 실릴 때 한 번 도는 준비. 웹 디자인 시스템의 준비를 그대로 돌리고, 게임 그림의 주소만 앱과 함께 쓰는 `app/game-images/` 로
 * 돌린다. 같은 그림은 파일 이름(sha256)이 같고, 웹이 따로 두면 캔버스의 파일 한도(512개)를 넘는다
 */
import { setAssetBaseUri } from '@maple-routine/core/lib/assets/asset-files'

import { DESIGN_BASE } from '../demo'
import '../setup'

// 캔버스에서는 `DESIGN_BASE` 가 `project/web/` 의 주소라 `../` 를 풀어 둔다. node 에서는 상대 경로라 그대로 잇는다
setAssetBaseUri(DESIGN_BASE.includes('://') ? new URL('../app/game-images/', DESIGN_BASE).href : `${DESIGN_BASE}../app/game-images/`)
