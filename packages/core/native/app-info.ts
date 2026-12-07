import type { Platform } from '../types/auth'
import { getAppInfoPort } from './ports'

/** 서버에 보내는 플랫폼 이름. 플랫폼으로 동작을 가르는 데 쓰지 않는다. */
export function appPlatform(): Platform {
  return getAppInfoPort().platform()
}

/** 앱 `package.json` 의 `version`(OTA 버전). 스토어 버전(`app.json`)과 따로 움직인다. */
export function appVersion(): string {
  return getAppInfoPort().version()
}
