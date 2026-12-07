import { AppState } from 'react-native'

import type { AppStateName, AppStatePort } from '@maple-routine/core/native/ports'

/** `AppStatePort` 의 RN 구현. RN `AppState` 를 그대로 잇는다. */
export const rnAppStatePort: AppStatePort = {
  current: () => AppState.currentState as AppStateName,
  subscribe: (listener) => {
    const subscription = AppState.addEventListener('change', (next) => listener(next as AppStateName))
    return () => subscription.remove()
  },
}
