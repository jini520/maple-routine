import { hasDemoBosses } from './bosses'
import { demoNowOf } from './characters'
import { hasDemoLoot } from './loot'

/** 데모 화면을 그릴 표를 받았나. 앱을 처음 켜서 표를 받기 전에는 거짓이다 */
export function hasDemoData(now = new Date()): boolean {
  const demoNow = demoNowOf(now)
  return hasDemoBosses(demoNow) && hasDemoLoot(demoNow)
}
