import type { SqliteValue } from './sqlite-protocol'

/**
 * wa-sqlite 에 묶을 값. 32비트를 넘는 정수는 `bigint` 로 바꾼다.
 *
 * wa-sqlite 는 32비트 안의 정수만 정수로 묶고 그 밖의 수는 실수로 묶는다. 메소 금액은 자주 21억을 넘는데, 실수로 묶이면 `? / 100` 같은
 * 식이 앱과 달리 소수를 낸다.
 */
export function bindableOf(value: SqliteValue): SqliteValue | bigint {
  if (typeof value === 'number' && Number.isSafeInteger(value) && (value | 0) !== value) return BigInt(value)
  return value
}
