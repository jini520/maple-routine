import { setSqlitePort } from '@maple-routine/core/storage/ports'

import { browserSqlitePort } from './storage/adapters/web-sqlite'

/**
 * core 의 포트에 웹 어댑터를 꽂는 일. 저장소를 처음 쓰기 전에 한 번 부른다. 꽂기 전에 core 의 저장소를 부르면 던진다.
 *
 * 지금은 SQLite 포트 하나다. 설정 저장소와 네이티브 기능의 포트는 그 기능을 웹에 만들 때 더한다.
 */
export function installPorts(): void {
  setSqlitePort(browserSqlitePort())
}
