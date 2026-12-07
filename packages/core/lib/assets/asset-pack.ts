/** 서버가 작은 그림을 이어 둔 묶음 파일(`assets` 칸의 `pack`)을 그림마다 나누는 함수. */

/** `MRPK`. 묶음 파일의 머리말 */
const MAGIC = [0x4d, 0x52, 0x50, 0x4b]

/** 머리를 글자로 바꿀 때 한 번에 넘기는 바이트 수. 너무 크면 `String.fromCharCode` 의 인자 수 한도에 닿는다 */
const CHUNK = 8192

function asciiOf(bytes: Uint8Array): string | null {
  let text = ''
  for (let start = 0; start < bytes.length; start += CHUNK) {
    const chunk = bytes.subarray(start, start + CHUNK)
    if (chunk.some((byte) => byte > 0x7f)) return null
    text += String.fromCharCode(...chunk)
  }
  return text
}

function headerOf(text: string): Array<[string, number]> | null {
  let header: unknown
  try {
    header = JSON.parse(text)
  } catch {
    return null
  }
  if (!Array.isArray(header)) return null
  const entries: Array<[string, number]> = []
  for (const entry of header) {
    if (!Array.isArray(entry) || entry.length !== 2) return null
    const [name, size] = entry as unknown[]
    if (typeof name !== 'string' || !Number.isInteger(size) || (size as number) < 0) return null
    entries.push([name, size as number])
  }
  return entries
}

/**
 * 묶음의 그림을 파일 이름마다 나눈 것. 형식을 어기거나 바이트가 머리와 맞지 않으면 `null` 이다.
 *
 * 묶음은 `MRPK` · 머리 길이(u32 LE) · 머리(`[[파일 이름, 바이트 수]…]` ASCII JSON) · 머리 차례로 이은 파일 바이트다. 나눈 바이트는
 * 묶음과 메모리를 나누지 않는 사본이다.
 */
export function readAssetPack(bytes: Uint8Array): Map<string, Uint8Array> | null {
  if (bytes.length < 8 || MAGIC.some((byte, index) => bytes[index] !== byte)) return null
  const headerLength = (bytes[4]! | (bytes[5]! << 8) | (bytes[6]! << 16) | (bytes[7]! << 24)) >>> 0
  if (8 + headerLength > bytes.length) return null
  const text = asciiOf(bytes.subarray(8, 8 + headerLength))
  const header = text === null ? null : headerOf(text)
  if (header === null) return null

  const members = new Map<string, Uint8Array>()
  let offset = 8 + headerLength
  for (const [name, size] of header) {
    if (members.has(name) || offset + size > bytes.length) return null
    members.set(name, bytes.slice(offset, offset + size))
    offset += size
  }
  return offset === bytes.length ? members : null
}
