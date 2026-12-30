// 우리 서버로 가는 호출이 대기실을 지나는지 소스로 본다.
//
// 새로 더한 호출이 기다림을 빠뜨리면 몰린 때 그 요청만 대기실 뒤에서 그대로 나간다. 점검 확인과 대기실 묻기가 기다리면 대기실이
// 자기 답을 기다려 풀리지 않는다.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SERVER_DIR = join(__dirname, '..')
/** 기다리지 않는 호출. 점검 잠금이 대기실보다 먼저이고, 대기실 묻기는 들이기를 정하는 호출이다 */
const NOT_HELD = ['maintenance.ts', 'waiting-room.ts']

const sources = readdirSync(SERVER_DIR)
  .filter((name) => name.endsWith('.ts') && name !== 'admission.ts')
  .map((name) => ({ name, text: readFileSync(join(SERVER_DIR, name), 'utf8') }))
const countOf = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length
const FETCH = /\bfetch\(/g
const WAIT = /await whenAdmitted\(\)/g

it('우리 서버를 부르는 파일을 실제로 읽었다', () => {
  expect(sources.filter((one) => countOf(one.text, FETCH) > 0).length).toBeGreaterThanOrEqual(12)
})

it('fetch 를 부르는 곳마다 그 앞에서 서버가 들이기를 기다리고, 점검 확인과 대기실 묻기만 기다리지 않는다', () => {
  const mismatched = sources
    .filter((one) => countOf(one.text, FETCH) > 0)
    .map((one) => ({ name: one.name, fetches: countOf(one.text, FETCH), waits: countOf(one.text, WAIT) }))
    .filter((one) => (NOT_HELD.includes(one.name) ? one.waits !== 0 : one.waits < one.fetches))

  expect(mismatched).toEqual([])
})
