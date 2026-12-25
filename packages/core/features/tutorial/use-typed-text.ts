import { useEffect, useState } from 'react'

const TYPE_MS = 42

/**
 * 한 글자씩 찍히는 글. 지금까지 찍힌 만큼을 낸다. 글이 바뀌면 부르는 쪽의 `key` 가 처음부터 다시 찍는다.
 *
 * @param types 거짓이면(움직임 줄이기) 처음부터 다 찍힌 글이다
 */
export function useTypedText(text: string, types: boolean): string {
  const [count, setCount] = useState(types ? 0 : text.length)

  useEffect(() => {
    if (!types) return
    const timer = setInterval(() => {
      setCount((before) => {
        if (before + 1 >= text.length) clearInterval(timer)
        return Math.min(before + 1, text.length)
      })
    }, TYPE_MS)
    return () => clearInterval(timer)
  }, [text, types])

  return text.slice(0, count)
}
