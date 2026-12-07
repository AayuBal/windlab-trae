import { useEffect, useState } from 'react'

/** 响应式媒体查询 hook（客户端安全） */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  )

  useEffect(() => {
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}

/** 移动端竖屏判定：< 768px（iPhone 390×844 基准） */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767px)')
}
