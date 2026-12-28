import { useEffect, useLayoutEffect, useState, type RefObject } from "react"

/** Breite eines Elements. Der Block richtet sich nach seinem Platz, nicht nach dem Gerät. */
export function useBreite(ref: RefObject<HTMLElement | null>): number {
  const [breite, setBreite] = useState(0)
  useLayoutEffect(() => {
    const e = ref.current
    if (!e) return
    setBreite(e.clientWidth)
    const seher = new ResizeObserver(() => setBreite(e.clientWidth))
    seher.observe(e)
    return () => seher.disconnect()
  }, [ref])
  return breite
}

export function useRuhig(): boolean {
  const frage = "(prefers-reduced-motion: reduce)"
  const [ruhig, setRuhig] = useState(() => matchMedia(frage).matches)
  useEffect(() => {
    const m = matchMedia(frage)
    const hoere = () => setRuhig(m.matches)
    m.addEventListener("change", hoere)
    return () => m.removeEventListener("change", hoere)
  }, [])
  return ruhig
}
