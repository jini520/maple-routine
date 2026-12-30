import { useEffect, useState } from 'react'

/** 한 글자가 찍히는 시간 */
const TYPE_MS = 10
/** 화면을 다시 그리는 간격. 한 번에 한두 글자씩 늘어난다 */
const TICK_MS = 16

/**
 * 한 글자씩 찍히는 글. 지금까지 찍힌 만큼을 낸다. 글이 바뀌면 부르는 쪽의 `key` 가 처음부터 다시 찍는다.
 *
 * @param types 거짓이면(움직임 줄이기) 처음부터 다 찍힌 글이다
 */
export function useTypedText(text: string, types: boolean): string {
  const [count, setCount] = useState(types ? 0 : text.length)

  useEffect(() => {
    if (!types) return
    // 기기의 타이머는 화면 주기에 맞춰 늦게 돈다. 횟수로 세면 그만큼 느려져 지난 시간으로 센다.
    const startedAt = Date.now()
    const timer = setInterval(() => {
      const next = Math.min(Math.floor((Date.now() - startedAt) / TYPE_MS), text.length)
      setCount(next)
      if (next === text.length) clearInterval(timer)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [text, types])

  return text.slice(0, count)
}

/** 닫는 따옴표와 그 뒤의 조사가 줄로 갈라지지 않게 붙인 글 */
export function keepParticles(text: string): string {
  return text.replace(/’(?=[가-힣])/g, '’\u2060')
}
