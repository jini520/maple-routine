'use client'

import { retryGameData } from '@maple-routine/core/features/game-data/sync'

import { GameDataFailedLock } from '../components/organisms/GameDataFailedLock'
import { isStorageBlocked } from '../features/session/storage-access'

const reloadPage = () => window.location.reload()

/**
 * 게임 데이터를 받지 못했을 때의 잠금 창을 세우는 자리. 브라우저가 저장소를 막아 받은 것을 두지 못했으면 그 문구로 세운다.
 *
 * 막혔을 때의 `다시 시도` 는 페이지를 새로 읽는다. 이미 연 페이지는 쿠키를 허용해도 저장소가 막힌 채라, 다시 받으면 또 실패한다.
 *
 * @param reload 페이지를 새로 읽는 함수. 테스트가 가짜를 넣는다
 * @example {gameData.phase === 'failed' ? <GameDataFailedHost /> : null}
 */
export function GameDataFailedHost({ reload = reloadPage }: { readonly reload?: () => void }) {
  if (isStorageBlocked()) return <GameDataFailedLock storageBlocked onRetry={reload} />
  return <GameDataFailedLock onRetry={() => void retryGameData()} />
}
