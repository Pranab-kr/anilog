"use client"

import * as React from "react"

const MOBILE_BREAKPOINT = 768

/**
 * Tri-state breakpoint: `undefined` until the first client effect runs.
 *
 * Callers that only style with it can collapse the undefined to false, but
 * anything that *acts* on the answer (firing a fetch, mounting an observer)
 * must wait for a real value — treating the pre-hydration frame as "desktop"
 * is how a mobile visitor ends up triggering one desktop-only load.
 */
export function useMobileBreakpoint(): boolean | undefined {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return isMobile
}

export function useIsMobile() {
  return !!useMobileBreakpoint()
}
