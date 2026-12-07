import { Platform } from 'react-native'

import type { PreferencesPort } from '@maple-routine/core/storage/ports'

import CapacitorStorage from '../../../modules/capacitor-storage'
import { toAppKeys, toNativeKey, type PreferencesPlatform } from './capacitor-storage-keys'

/**
 * 키 규칙에서 갈리는 것은 "iOS 인가 아닌가" 하나뿐이라(`capacitor-storage-keys.ts`) 여기서 좁힌다.
 * 이 앱이 빌드하는 타깃은 ios·android 둘이고, 그 밖의 플랫폼에서는 네이티브 모듈 자체가 없어
 * `requireNativeModule` 이 먼저 던진다.
 */
const platform: PreferencesPlatform = Platform.OS === 'ios' ? 'ios' : 'android'

/**
 * `PreferencesPort` 의 RN 구현.
 *
 * 기존 저장소를 그대로 쓴다. 새 백엔드(MMKV 등)를 도입하지 않는 것은 성능이 아니라 안전
 * 때문이다. 옮기는 코드는 곧 한 번에 성공해야 하는 코드이고 전환 릴리스에는 그것을 고칠 OTA 가
 * 없다.
 *
 * 네 연산이 전부 같은 저장소를 본다. `capacitor-storage` 모듈 하나만 부르고, 키는 전부
 * `toNativeKey`/`toAppKeys` 를 거친다.
 */
export const rnPreferencesPort: PreferencesPort = {
  async get(key) {
    return await CapacitorStorage.getValue(toNativeKey(key, platform))
  },
  async set(key, value) {
    await CapacitorStorage.setValue(toNativeKey(key, platform), value)
  },
  async remove(key) {
    await CapacitorStorage.removeValue(toNativeKey(key, platform))
  },
  // 데이터 삭제(`cache-data.ts`)가 이 목록에서 `manual` 그룹의 접두사 키를 찾는다.
  // 빠지거나 빈 배열을 돌려주면 그 그룹이 조용히 아무것도 안 지운다.
  async keys() {
    return toAppKeys(await CapacitorStorage.getAllKeys(), platform)
  },
}
