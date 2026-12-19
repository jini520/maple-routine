import { File } from 'expo-file-system'
import { Image } from 'expo-image'

/** 디스크 캐시에 있는 그림을 크기로 가른 결과 */
export interface CachedImageCheck {
  /** 디스크에 있고 크기가 맞는 주소 */
  readonly fit: ReadonlySet<string>
  /** 크기가 달라 디스크에서 지운 주소 */
  readonly dropped: ReadonlySet<string>
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/**
 * PNG 머리의 가로 · 세로. 서명 8바이트 뒤 첫 덩어리가 IHDR 이고, 가로 · 세로는 16 · 20 바이트 자리의 big-endian 정수다.
 *
 * @returns PNG 가 아니면 `null`
 */
function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 24 || PNG_SIGNATURE.some((byte, index) => bytes[index] !== byte)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

/** `expo-image` 가 준 캐시 경로의 파일. 경로에 `file://` 이 없어서 붙인다 */
function fileOf(path: string): File {
  return new File(path.startsWith('file://') ? path : `file://${path}`)
}

/**
 * 주소마다 디스크 캐시의 그림이 `size`×`size` 인지 보고, 크기가 다르거나 PNG 가 아닌 그림은 디스크에서 지우는 함수.
 *
 * `expo-image` 에는 주소 하나의 그림만 지우는 함수가 없어서 캐시 파일을 지운다. 크기는 그림을 풀지 않고 파일 머리에서 읽는다.
 *
 * @param urls 그림 주소들. 디스크 캐시의 열쇠다
 * @param size 맞는 그림의 가로 · 세로
 * @example checkCachedImages(urls, FIGURE_SOURCE_SIZE)
 */
export async function checkCachedImages(urls: readonly string[], size: number): Promise<CachedImageCheck> {
  const fit = new Set<string>()
  const dropped = new Set<string>()

  await Promise.all(
    urls.map(async (url) => {
      const path = await Image.getCachePathAsync(url)
      if (!path) return
      const file = fileOf(path)
      const found = pngSize(await file.bytes())
      if (found?.width === size && found.height === size) {
        fit.add(url)
        return
      }
      // 위젯과 시트가 같은 그림을 함께 볼 때 다른 쪽이 먼저 지웠을 수 있다.
      if (file.exists) file.delete()
      dropped.add(url)
    }),
  )

  return { fit, dropped }
}
