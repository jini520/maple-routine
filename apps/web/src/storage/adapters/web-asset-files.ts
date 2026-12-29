import type { AssetFilesPort } from '@maple-routine/core/storage/ports'
import { SERVER_ORIGIN } from '@maple-routine/core/server/base-url'

/**
 * `AssetFilesPort` 의 웹 구현. 게임 데이터의 그림을 내려받지 않고 서버의 그림 주소를 그대로 쓴다.
 *
 * 파일 이름이 내용 해시라 브라우저가 한 번 받은 그림을 다시 받지 않는다. 그래서 받기는 아무 일도 하지 않고 0 바이트를 돌려준다.
 * 가진 파일 목록이 늘 비어 있어 core 는 그림마다 받기를 부르지만, 부를 때 네트워크를 타지 않는다.
 */
export const webAssetFilesPort: AssetFilesPort = {
  remote: true,
  directoryUri() {
    return `${SERVER_ORIGIN}/assets/`
  },
  async list() {
    return []
  },
  async download() {
    return 0
  },
  async remove() {},
}
