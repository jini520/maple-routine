/**
 * 메이플 ID 를 어느 로그인으로 알렸는지 기기에 적는 값(Preferences `serverAccounts` 의 `reported.identity`). 서버로는 보내지 않는 값.
 *
 * 로그아웃해도 남는 칸이라 세션 원문을 적지 않는다. 원문이 있으면 그 사람으로 서버에 요청할 수 있다.
 */
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

/** 세션 하나의 SHA-256. 소문자 16진 64자. */
export function sessionHashHex(session: string): string {
  return bytesToHex(sha256(utf8ToBytes(session)))
}
