import { useSyncExternalStore } from 'react'

/** Whether a media query matches (e.g. `(max-aspect-ratio: 1/1)` for portrait screens), live. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
