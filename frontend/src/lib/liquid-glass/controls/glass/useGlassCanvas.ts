'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { GlassViewHandle, GlassViewSpec, GlassViewStats } from './runtime'

/** 判断是否为安卓端浏览器（安卓浏览器对多 WebGL2 上下文与 Tailwind v4 @layer 兼容差异大，自动走硬件加速自适应外观） */
export function isAndroidBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent || '')
}

/**
 * Registers a canvas with the shared glass renderer. The spec is read fresh every
 * frame, so callers keep animation state in refs and simply return a new spec.
 */
export function useGlassCanvas(spec: GlassViewSpec) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const specRef = useRef(spec)
  specRef.current = spec
  const handle = useRef<GlassViewHandle | null>(null)
  const [canvasReady, setCanvasReady] = useState(false)

  useEffect(() => {
    // 安卓浏览器直接启用高质感纯 CSS 液态磨砂自适应控件，避免多 WebGL2 上下文失效或空白
    if (isAndroidBrowser()) {
      setCanvasReady(false)
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    let disposed = false
    // The renderer loads lazily: it is the control's own chunk, fetched when one is on the page.
    import('./runtime')
      .then(({ getGlassRuntime }) => getGlassRuntime())
      .then((runtime) => runtime.createView(canvas, () => specRef.current))
      .then((view) => {
        if (disposed) {
          view.dispose()
        } else {
          handle.current = view
          setCanvasReady(true)
        }
      })
      .catch((error) => {
        console.warn('Liquid glass renderer unavailable, falling back to adaptive CSS', error)
        if (!disposed) setCanvasReady(false)
      })
    return () => {
      disposed = true
      handle.current?.dispose()
      handle.current = null
    }
  }, [])

  // Any React render (new props, theme, size) repaints once.
  useEffect(() => {
    handle.current?.invalidate()
  })

  const invalidate = useCallback(() => handle.current?.invalidate(), [])
  /** Running totals of GPU passes for this canvas (zero until the renderer is up). */
  const stats = useCallback((): GlassViewStats => handle.current?.stats() ?? { renders: 0, ms: 0 }, [])
  return { canvasRef, canvasReady, invalidate, stats }
}
