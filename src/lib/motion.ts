export function scrollBehavior(reduced: boolean): ScrollBehavior {
  return reduced ? 'auto' : 'smooth'
}

/** A paper flash on the resumed line is motion. Reduced motion just arrives there. */
export function showResumeFlash(reduced: boolean): boolean {
  return !reduced
}

export const SKIP_LABEL = '跳到正文'

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
