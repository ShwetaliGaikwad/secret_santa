let cached: boolean | undefined

/**
 * True when the real 3D Santa should be used: WebGL works, the screen is tablet-size or larger and the device
 * is not obviously low-powered. Anything else falls back to the lightweight 2D illustration.
 */
export function supports3d(): boolean {
  if (cached !== undefined) return cached
  try {
    const nav = navigator as Navigator & { deviceMemory?: number }
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') ?? c.getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    cached = !!gl && window.innerWidth >= 768 && (nav.hardwareConcurrency ?? 8) >= 4 && (nav.deviceMemory ?? 8) >= 4
  } catch {
    cached = false
  }
  return cached
}
