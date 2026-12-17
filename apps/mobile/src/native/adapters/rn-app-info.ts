import { Platform } from 'react-native'

import type { AppInfoPort } from '@maple-routine/core/native/ports'

import packageJson from '../../../package.json'

/** `AppInfoPort` 의 RN 구현. 버전은 앱 `package.json` 의 `version`(OTA 버전)이다. */
export const rnAppInfoPort: AppInfoPort = {
  platform: () => (Platform.OS === 'android' ? 'android' : 'ios'),
  version: () => packageJson.version,
}
