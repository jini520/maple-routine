/**
 * 기록의 주인(캐릭터 또는 메이플 ID)을 고르개 한 칸의 값으로 오가는 규칙. 앱과 웹의 고르개가 같은 값을 든다.
 *
 * 캐릭터는 ocid 그대로이고 메이플 ID 는 머리를 붙인다. 머리가 없으면 같은 목록에 선 두 값이 갈리지 않는다.
 */

/** 메이플 ID 보기의 값 머리 */
const ACCOUNT_VALUE_PREFIX = 'account:'

/** 메이플 ID 하나를 고르개의 값으로 */
export function accountOwnerValue(accountId: string): string {
  return `${ACCOUNT_VALUE_PREFIX}${accountId}`
}

/** 기록의 주인을 보기 값으로. 새 기록은 `null` 이라 빈 칸으로 열린다 */
export function ownerValueOf(record: { ocid: string | null; accountId?: string } | undefined): string | null {
  if (record?.accountId !== undefined) return accountOwnerValue(record.accountId)
  return record?.ocid ?? null
}

/** 고른 보기 값을 기록의 칸으로. 메이플 ID 를 고르면 `ocid` 가 빈다 */
export function ownerFieldsOf(value: string | null): { ocid: string | null; accountId?: string } {
  if (value?.startsWith(ACCOUNT_VALUE_PREFIX) === true) return { ocid: null, accountId: value.slice(ACCOUNT_VALUE_PREFIX.length) }
  return { ocid: value }
}
