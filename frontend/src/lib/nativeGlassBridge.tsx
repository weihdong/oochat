import React, { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { Select, SelectContent, SelectItem, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'

import { GlassButton, type GlassButtonSize } from './liquid-glass/glass-button'
import { GlassLens } from './liquid-glass/glass-lens'
import { GlassActionButton } from './liquid-glass/glass-action-button'
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from './liquid-glass/glass-button-group'
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuTrigger,
} from './liquid-glass/glass-dropdown-menu'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from './liquid-glass/glass-popup'
import { RangeSlider } from './liquid-glass/controls/RangeSlider'
import { Switch } from './liquid-glass/controls/Switch'
import { isAndroidBrowser } from './liquid-glass/controls/glass/useGlassCanvas'
import type { GlassMaterial } from './liquid-glass/glass-layer'

let cachedWebGL2Support: boolean | null = null
function supportsWebGL2(): boolean {
  if (cachedWebGL2Support !== null) return cachedWebGL2Support
  if (typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    cachedWebGL2Support = !!c.getContext('webgl2')
  } catch (_) {
    cachedWebGL2Support = false
  }
  return cachedWebGL2Support
}

function shouldUseAndroidPopoverFallback(): boolean {
  if (isAndroidBrowser()) return true
  if (typeof HTMLElement === 'undefined') return false
  return !('showPopover' in HTMLElement.prototype)
}

export type NativeButtonIconName = '' | 'edit' | 'settings' | 'search' | 'plus' | 'folder'

export type NativeButtonBridgeProps = {
  label?: string
  iconName?: NativeButtonIconName
  material?: GlassMaterial
  size?: GlassButtonSize
  disabled?: boolean
  className?: string
  tint?: number
  ariaLabel?: string
  onClick?: () => void
}

export type NativeSwitchBridgeProps = {
  checked: boolean
  disabled?: boolean
  color?: string
  size?: 'sm' | 'md' | 'lg'
  onChange?: (val: boolean) => void
}

export type NativeSliderBridgeProps = {
  value: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  color?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  onChange?: (val: number) => void
}

export type NativeDropdownOption = {
  value: string | number
  label: string
  desc?: string
}

export type NativeDropdownBridgeProps = {
  value: string | number
  options: NativeDropdownOption[]
  align?: 'start' | 'center' | 'end'
  over?: 'center' | 'edge'
  triggerClassName?: string
  onChange?: (val: string | number) => void
}

export type NativeSelectBridgeProps = {
  value: string
  options: { value: string; label: string }[]
  placeholder?: string
  widthClassName?: string
  onChange?: (val: string) => void
}

export type NativeDriveToolbarProps = {
  sortMode: 'name' | 'time' | 'size'
  category: 'all' | 'media' | 'doc' | 'other'
  isManageMode?: boolean
  selectedCount?: number
  onNewFolder: () => void
  onUpload: () => void
  onSortChange: (mode: 'name' | 'time') => void
  onCategoryChange: (cat: 'all' | 'media' | 'doc' | 'other') => void
  onDownloadSelected?: () => void
  onShareSelected?: () => void
  onDeleteSelected?: () => void
  onCancelManage?: () => void
}

function renderIconSvg(name?: NativeButtonIconName) {
  if (name === 'edit') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    )
  }
  if (name === 'settings') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    )
  }
  if (name === 'search') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7.5" />
        <line x1="20" y1="20" x2="16.4" y2="16.4" />
      </svg>
    )
  }
  if (name === 'plus') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    )
  }
  if (name === 'folder') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        <line x1="12" y1="11" x2="12" y2="17" />
        <line x1="9" y1="14" x2="15" y2="14" />
      </svg>
    )
  }
  return null
}

function ChevronDownSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ opacity: 0.72 }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function CheckSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ marginLeft: 'auto', flexShrink: 0 }}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

/** 原版 GlassDropdownMenu 受控封装：在安卓或无 Popover API 浏览器上自动切至高质感零依赖液态磨砂菜单 */
function ControlledNativeDropdown(props: NativeDropdownBridgeProps) {
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number } | null>(null)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const active = props.options.find((o) => o.value === props.value) ?? props.options[0]
  const useAndroidFallback = shouldUseAndroidPopoverFallback()

  useEffect(() => {
    if (!open) return
    const onDocPointerDown = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (wrapRef.current?.contains(target)) return
      if (target.closest('[data-glass-popup], .oo-android-dd-menu')) return
      setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDocPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  if (useAndroidFallback) {
    const toggleMenu = () => {
      if (open) {
        setOpen(false)
        return
      }
      const rect = triggerRef.current?.getBoundingClientRect()
      if (rect) {
        const menuW = Math.max(152, rect.width)
        const vw = window.innerWidth || 360
        let left = rect.left
        if (props.align === 'end') left = rect.right - menuW
        else if (props.align !== 'start') left = rect.left + (rect.width - menuW) / 2
        left = Math.max(12, Math.min(vw - menuW - 12, left))
        const top = Math.min((window.innerHeight || 640) - 180, rect.bottom + 8)
        setMenuPos({ top, left, minWidth: menuW })
      }
      setOpen(true)
    }

    return (
      <span ref={wrapRef} className="oo-android-dd-wrap">
        <button
          ref={triggerRef}
          type="button"
          className="oo-android-dd-trigger"
          onClick={toggleMenu}
        >
          <span>{active?.label ?? ''}</span>
          <ChevronDownSvg />
        </button>
        {open && menuPos && typeof document !== 'undefined' && createPortal(
          <div
            className="oo-android-dd-menu"
            style={{ top: menuPos.top, left: menuPos.left, minWidth: menuPos.minWidth }}
          >
            {props.options.map((opt) => {
              const selected = opt.value === props.value
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`oo-android-dd-item ${selected ? 'is-selected' : ''}`}
                  onClick={() => {
                    props.onChange?.(opt.value)
                    setOpen(false)
                  }}
                >
                  <span>{opt.label}</span>
                  {selected && <CheckSvg />}
                </button>
              )
            })}
          </div>,
          document.body,
        )}
      </span>
    )
  }

  return (
    <span ref={wrapRef} style={{ display: 'inline-flex', alignItems: 'center' }}>
      <GlassDropdownMenu
        open={open}
        onOpenChange={(next) => setOpen(next)}
        over={props.over}
      >
        <GlassDropdownMenuTrigger className={props.triggerClassName ?? ''}>
          {active?.label ?? ''}
          <ChevronDownSvg />
        </GlassDropdownMenuTrigger>
        <GlassDropdownMenuContent align={props.align ?? 'center'}>
          {props.options.map((opt) => {
            const selected = opt.value === props.value
            return (
              <GlassDropdownMenuItem
                key={String(opt.value)}
                onSelect={() => {
                  props.onChange?.(opt.value)
                  setOpen(false)
                }}
                className={selected ? 'font-semibold' : ''}
              >
                <span>{opt.label}</span>
                {selected && <CheckSvg />}
              </GlassDropdownMenuItem>
            )
          })}
        </GlassDropdownMenuContent>
      </GlassDropdownMenu>
    </span>
  )
}

/** 原版 GlassSelect（拉丝颈部拉伸选择器），安卓端自动切至零 Popover 液态磨砂菜单 */
function ControlledNativeSelect(props: NativeSelectBridgeProps) {
  const useFallback = shouldUseAndroidPopoverFallback()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const popup = useGlassPopup({ matchWidth: true })

  useEffect(() => {
    if (useFallback || !open) return
    const onDocPointerDown = (e: Event) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (wrapRef.current?.contains(target)) return
      if (target.closest('[data-glass-popup]')) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDocPointerDown, true)
    return () => document.removeEventListener('pointerdown', onDocPointerDown, true)
  }, [open, useFallback])

  if (useFallback) {
    return (
      <ControlledNativeDropdown
        value={props.value}
        options={props.options}
        align="center"
        onChange={(v) => props.onChange?.(String(v))}
      />
    )
  }

  return (
    <div ref={wrapRef} className={props.widthClassName ?? 'w-40'}>
      <Select
        open={open}
        onOpenChange={(next) => setOpen(next)}
        value={props.value}
        onValueChange={(next: unknown) => {
          if (typeof next === 'string') props.onChange?.(next)
          setOpen(false)
        }}
        placeholder={props.placeholder ?? '请选择'}
      >
        <SelectTrigger
          data-glass-host=""
          className="flex h-11 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 pr-4 pl-5 text-[15px] font-semibold text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        >
          <GlassPopupAnchor popup={popup} />
          <SelectValue />
          <ChevronDownSvg />
        </SelectTrigger>
        <SelectContent
          data-glass-popup=""
          data-glass-skip=""
          sideOffset={12}
          className="rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        >
          <GlassPopupSurface popup={popup} />
          <SelectList className="max-h-72 overflow-y-auto rounded-[18px] outline-none">
            {props.options.map((o, i) => (
              <SelectItem
                key={o.value}
                value={o.value}
                style={{ '--glass-i': i } as CSSProperties}
                className="relative flex h-10 cursor-pointer items-center justify-between rounded-2xl px-3.5 font-medium outline-none select-none data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12"
              >
                <span>{o.label}</span>
                {o.value === props.value && <CheckSvg />}
              </SelectItem>
            ))}
          </SelectList>
        </SelectContent>
      </Select>
    </div>
  )
}

/** oo网盘原版 GlassButtonGroup 顶栏 */
function NativeDriveToolbar(props: NativeDriveToolbarProps) {
  if (props.isManageMode) {
    return (
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <GlassButtonGroup material="clear" size="md" aria-label="网盘多选管理">
          <GlassButtonGroupItem onClick={props.onDownloadSelected}>下载 ({props.selectedCount || 0})</GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem onClick={props.onShareSelected}>分享</GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem className="text-red-500" onClick={props.onDeleteSelected}>删除</GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem onClick={props.onCancelManage}>取消</GlassButtonGroupItem>
        </GlassButtonGroup>
      </div>
    )
  }

  const activeCls = 'text-[#007aff] dark:text-[#60a5fa] font-bold'
  const normalCls = 'opacity-80'

  return (
    <div className="flex w-full flex-col items-center gap-2">
      {/* 第一排：新建文件夹 + 添加上传 | 名称排序 / 时间排序 */}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-2">
        <GlassButtonGroup material="clear" size="sm" aria-label="网盘操作与排序">
          <GlassButtonGroup material="clear" size="sm">
            <GlassButtonGroupItem onClick={props.onNewFolder} aria-label="新建文件夹">
              {renderIconSvg('folder')}
              <span>新建文件夹</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem onClick={props.onUpload} aria-label="添加文件">
              {renderIconSvg('plus')}
              <span>添加</span>
            </GlassButtonGroupItem>
          </GlassButtonGroup>

          <GlassButtonGroup material="clear" size="sm">
            <GlassButtonGroupItem
              className={props.sortMode === 'name' ? activeCls : normalCls}
              onClick={() => props.onSortChange('name')}
            >
              名称排序
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem
              className={props.sortMode === 'time' ? activeCls : normalCls}
              onClick={() => props.onSortChange('time')}
            >
              时间排序
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </GlassButtonGroup>
      </div>

      {/* 第二排：全部 / 视图 / 文档 / 其他 分类切换 */}
      <div className="flex max-w-full items-center justify-center">
        <GlassButtonGroup material="clear" size="sm" aria-label="文件分类筛选">
          <GlassButtonGroupItem
            className={props.category === 'all' ? activeCls : normalCls}
            onClick={() => props.onCategoryChange('all')}
          >
            全部
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem
            className={props.category === 'media' ? activeCls : normalCls}
            onClick={() => props.onCategoryChange('media')}
          >
            视图
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem
            className={props.category === 'doc' ? activeCls : normalCls}
            onClick={() => props.onCategoryChange('doc')}
          >
            文档
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem
            className={props.category === 'other' ? activeCls : normalCls}
            onClick={() => props.onCategoryChange('other')}
          >
            其他
          </GlassButtonGroupItem>
        </GlassButtonGroup>
      </div>
    </div>
  )
}

export function createNativeRoot(container: HTMLElement): Root {
  return createRoot(container)
}

export function renderNativeButton(root: Root, props: NativeButtonBridgeProps) {
  const iconEl = renderIconSvg(props.iconName)
  const hasLabel = !!props.label
  root.render(
    <GlassButton
      material={props.material ?? 'clear'}
      size={props.size ?? 'md'}
      disabled={props.disabled}
      tint={props.tint}
      icon={hasLabel ? iconEl : undefined}
      iconPosition="start"
      aria-label={props.ariaLabel || props.label || undefined}
      className={props.className ?? ''}
      onClick={() => {
        if (!props.disabled) props.onClick?.()
      }}
    >
      {hasLabel ? props.label : iconEl}
    </GlassButton>,
  )
}

export function renderNativeSwitch(root: Root, props: NativeSwitchBridgeProps) {
  root.render(
    <Switch
      checked={!!props.checked}
      disabled={!!props.disabled}
      color={props.color}
      size={props.size ?? 'md'}
      label=""
      onChange={(next) => props.onChange?.(next)}
    />,
  )
}

export function renderNativeSlider(root: Root, props: NativeSliderBridgeProps) {
  root.render(
    <div style={{ width: '100%', opacity: props.disabled ? 0.45 : 1, pointerEvents: props.disabled ? 'none' : 'auto' }}>
      <RangeSlider
        value={Number(props.value)}
        min={props.min ?? 0}
        max={props.max ?? 100}
        step={props.step ?? 1}
        color={props.color}
        size={props.size ?? 'md'}
        label=""
        showValue={false}
        onChange={(next) => props.onChange?.(next)}
      />
    </div>,
  )
}

export function renderNativeDropdown(root: Root, props: NativeDropdownBridgeProps) {
  root.render(<ControlledNativeDropdown {...props} />)
}

export function renderNativeSelect(root: Root, props: NativeSelectBridgeProps) {
  root.render(<ControlledNativeSelect {...props} />)
}

export type NativeSweepActionProps = {
  label: string
  pendingLabel?: string
  successLabel?: string
  errorLabel?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  material?: GlassMaterial
  colors?: readonly string[] | null
  resetKey?: number
  resetAfter?: number
  className?: string
  onAction: () => Promise<unknown> | unknown
  onSweepChange?: () => unknown
  onActionError?: (err: unknown) => void
}

function playFallbackRibbonSweep(originEl: HTMLElement | null, colors?: readonly string[] | null) {
  if (typeof document === 'undefined') return
  const palette = colors && colors.length >= 4 ? colors : ['#009646', '#22d3ee', '#35ba00', '#c4ff78']
  const rect = originEl?.getBoundingClientRect()
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.82
  const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) * 1.15

  const overlay = document.createElement('div')
  overlay.setAttribute('aria-hidden', 'true')
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2147483646',
    'pointer-events:none',
    'overflow:hidden',
  ].join(';')

  const ring = document.createElement('div')
  ring.style.cssText = [
    'position:absolute',
    `left:${cx}px`,
    `top:${cy}px`,
    `width:${maxR * 2}px`,
    `height:${maxR * 2}px`,
    'border-radius:50%',
    'transform:translate(-50%,-50%) scale(0.04)',
    `background:radial-gradient(circle, transparent 42%, ${palette[0]}99 54%, ${palette[1]}dd 62%, ${palette[2]}ee 69%, ${palette[3]}ff 73%, transparent 78%)`,
    'filter:saturate(1.35) blur(2px)',
    'opacity:0.96',
    'will-change:transform,opacity',
    'transition:transform 0.92s cubic-bezier(0.16,1,0.3,1), opacity 0.92s ease-out',
  ].join(';')

  overlay.appendChild(ring)
  document.body.appendChild(overlay)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      ring.style.transform = 'translate(-50%,-50%) scale(1.22)'
      ring.style.opacity = '0'
    })
  })
  window.setTimeout(() => {
    try {
      overlay.remove()
    } catch (_) {}
  }, 980)
}

function NativeSweepActionHost(props: NativeSweepActionProps) {
  const wrapRef = useRef<HTMLSpanElement>(null)
  const palette = props.colors === undefined ? (['#007aff', '#22d3ee', '#34d399', '#bef264'] as const) : props.colors
  const supportsViewTransition = typeof document !== 'undefined' && typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === 'function'

  const ArrowUp = (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  )

  return (
    <span ref={wrapRef} style={{ display: 'inline-flex', alignItems: 'center' }}>
      <GlassActionButton
        resetKey={props.resetKey}
        resetAfter={props.resetAfter ?? 900}
        size={props.size ?? 'lg'}
        material={props.material ?? 'tinted'}
        disabled={props.disabled}
        className={
          props.className ||
          'bg-neutral-900 text-white transition-colors duration-300 data-[state=success]:bg-[#30d158] data-[state=success]:text-neutral-950 dark:bg-white dark:text-neutral-900 dark:data-[state=success]:bg-[#30d158] dark:data-[state=success]:text-neutral-950'
        }
        pendingLabel={props.pendingLabel ?? '处理中'}
        successLabel={props.successLabel ?? '已完成'}
        errorLabel={props.errorLabel}
        icon={ArrowUp}
        onAction={props.onAction}
        onActionError={props.onActionError}
        sweep={{
          from: 'center',
          colors: palette,
          tune: { gather: 520, snap: 420, run: 1450 },
          change: () => {
            if (!supportsViewTransition) {
              playFallbackRibbonSweep(wrapRef.current, palette)
            }
            return props.onSweepChange?.()
          },
        }}
      >
        {props.label}
      </GlassActionButton>
    </span>
  )
}

export type NativeBottomTabsProps = {
  value: 'chat' | 'contacts' | 'discover' | 'me'
  totalUnread?: number
  pendingRequestsCount?: number
  onChange?: (tab: 'chat' | 'contacts' | 'discover' | 'me') => void
}

function NativeBottomGlassTabsView(props: NativeBottomTabsProps) {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'
  )

  useEffect(() => {
    if (typeof document === 'undefined') return
    const syncTheme = () => {
      setIsDark(document.documentElement.getAttribute('data-theme') === 'dark')
    }
    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    window.addEventListener('theme-changed', syncTheme)
    return () => {
      observer.disconnect()
      window.removeEventListener('theme-changed', syncTheme)
    }
  }, [])

  const activeAccentColor = isDark ? '#38bdf8' : '#007aff'
  const useAdaptiveSlider = isAndroidBrowser() || !supportsWebGL2()

  const items: {
    value: 'chat' | 'contacts' | 'discover' | 'me'
    label: string
    badge?: string
    dot?: boolean
    icon: React.ReactNode
  }[] = [
    {
      value: 'chat',
      label: '消息',
      badge: props.totalUnread && props.totalUnread > 0 ? (props.totalUnread > 99 ? '99+' : String(props.totalUnread)) : undefined,
      icon: (
        <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      value: 'contacts',
      label: '联系人',
      dot: (props.pendingRequestsCount || 0) > 0,
      icon: (
        <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
        </svg>
      ),
    },
    {
      value: 'discover',
      label: '发现',
      icon: (
        <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
    },
    {
      value: 'me',
      label: '我',
      icon: (
        <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
  ]

  // 安卓端 / 无 WebGL2 自适应跟手液态玻璃滑块（零灰框、零黑边、滑动超出矩形、划过实时变蓝）
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ active: boolean; pointerId: number; startX: number; moved: boolean }>({
    active: false,
    pointerId: -1,
    startX: 0,
    moved: false,
  })
  const swellTimerRef = useRef<number>(0)
  const activeIdx = Math.max(0, items.findIndex((it) => it.value === props.value))
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [isSwollen, setIsSwollen] = useState(false)

  useEffect(() => {
    return () => {
      if (swellTimerRef.current) window.clearTimeout(swellTimerRef.current)
    }
  }, [])

  if (useAdaptiveSlider) {
    const calcContinuousIndex = (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return activeIdx
      const itemW = rect.width / items.length
      const rel = (clientX - rect.left - itemW / 2) / itemW
      return Math.max(0, Math.min(items.length - 1, rel))
    }

    const triggerClickSwell = () => {
      if (swellTimerRef.current) window.clearTimeout(swellTimerRef.current)
      setIsSwollen(true)
      swellTimerRef.current = window.setTimeout(() => {
        setIsSwollen(false)
      }, 300)
    }

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch (_) {}
      dragRef.current = { active: true, pointerId: e.pointerId, startX: e.clientX, moved: false }
      setIsSwollen(true)
    }

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = dragRef.current
      if (!st.active || e.pointerId !== st.pointerId) return
      if (!st.moved && Math.abs(e.clientX - st.startX) < 5) return
      st.moved = true
      setDragIndex(calcContinuousIndex(e.clientX))
    }

    const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
      const st = dragRef.current
      if (!st.active || e.pointerId !== st.pointerId) return
      st.active = false
      const finalIdx = st.moved ? Math.round(calcContinuousIndex(e.clientX)) : Math.round(calcContinuousIndex(e.clientX))
      const targetTab = items[finalIdx]?.value
      setDragIndex(null)
      if (targetTab && targetTab !== props.value) {
        props.onChange?.(targetTab)
        triggerClickSwell()
      } else {
        setIsSwollen(false)
      }
    }

    const currentVisualIdx = dragIndex !== null ? dragIndex : activeIdx
    const highlightedIdx = dragIndex !== null ? Math.round(dragIndex) : activeIdx
    const sliderScale = isSwollen ? 'scale(1.06, 1.12)' : 'scale(1, 1)'

    return (
      <div
        ref={trackRef}
        role="tablist"
        aria-label="底部主导航"
        className="oo-bottom-tabs-root"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          aria-hidden="true"
          className={`oo-android-tab-slider ${dragIndex !== null ? 'is-dragging' : ''} ${isSwollen ? 'is-swollen' : ''}`}
          style={{
            transform: `translate3d(${(currentVisualIdx * 100).toFixed(2)}%, 0, 0) ${sliderScale}`,
          }}
        />
        {items.map((item, idx) => {
          const isTarget = idx === highlightedIdx
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={item.value === props.value}
              aria-label={item.label}
              className={`oo-bottom-tab-item ${isTarget ? 'is-hovered' : ''}`}
            >
              {item.badge && (
                <span
                  style={{
                    position: 'absolute',
                    top: 1,
                    right: '14%',
                    background: '#ff3b30',
                    color: '#fff',
                    fontSize: '9px',
                    lineHeight: 1.2,
                    padding: '1px 4px',
                    borderRadius: '10px',
                    zIndex: 30,
                    boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                  }}
                >
                  {item.badge}
                </span>
              )}
              {item.dot && (
                <span
                  style={{
                    position: 'absolute',
                    top: 5,
                    right: '24%',
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: '#ff3b30',
                    zIndex: 30,
                  }}
                />
              )}
              <span className="oo-bottom-tab-icon">{item.icon}</span>
              <span className="oo-bottom-tab-label">{item.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <SegmentedControl<'chat' | 'contacts' | 'discover' | 'me'>
      aria-label="底部主导航"
      value={props.value}
      onValueChange={(next) => {
        if (next) props.onChange?.(next)
      }}
      data-glass-host=""
      className="oo-bottom-tabs-root relative isolate flex h-full w-full items-center gap-0 rounded-[28px] p-0 select-none"
      style={{ background: 'transparent', overflow: 'visible' }}
    >
      <GlassLens
        value={props.value}
        swellW={0.10}
        swellH={0.16}
        highlightThrough={true}
        activeColor={activeAccentColor}
      />
      {items.map((item) => {
        const selected = item.value === props.value
        return (
          <SegmentedControlItem
            key={item.value}
            value={item.value}
            aria-label={item.label}
            className={`oo-bottom-tab-item relative flex h-full flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[28px] text-[10px] font-semibold outline-none select-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none ${
              selected
                ? isDark
                  ? 'is-active text-[#38bdf8] [[data-glass-traveling]_&]:text-white'
                  : 'is-active text-[#007aff] [[data-glass-traveling]_&]:text-neutral-900'
                : isDark
                  ? 'text-white/90'
                  : 'text-neutral-900'
            }`}
          >
            {selected && (
              <span
                aria-hidden
                data-glass-highlight=""
                className={`oo-bottom-tab-highlight absolute inset-0 rounded-[28px] [[data-glass-moving]_&]:opacity-0 ${
                  isDark ? 'bg-white/[0.24]' : 'bg-black/[0.16]'
                }`}
              />
            )}
            {item.badge && (
              <span
                style={{
                  position: 'absolute',
                  top: 1,
                  right: '14%',
                  background: '#ff3b30',
                  color: '#fff',
                  fontSize: '9px',
                  lineHeight: 1.2,
                  padding: '1px 4px',
                  borderRadius: '10px',
                  zIndex: 30,
                  boxShadow: '0 1px 2px rgba(0,0,0,0.2)',
                }}
              >
                {item.badge}
              </span>
            )}
            {item.dot && (
              <span
                style={{
                  position: 'absolute',
                  top: 5,
                  right: '24%',
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#ff3b30',
                  zIndex: 30,
                }}
              />
            )}
            <span className="oo-bottom-tab-icon relative z-20 flex items-center justify-center">{item.icon}</span>
            <span className="oo-bottom-tab-label relative z-20 leading-none">{item.label}</span>
          </SegmentedControlItem>
        )
      })}
    </SegmentedControl>
  )
}

export function renderNativeBottomTabs(root: Root, props: NativeBottomTabsProps) {
  root.render(<NativeBottomGlassTabsView {...props} />)
}

export function renderNativeDriveToolbar(root: Root, props: NativeDriveToolbarProps) {
  root.render(<NativeDriveToolbar {...props} />)
}

export function renderNativeSweepActionButton(root: Root, props: NativeSweepActionProps) {
  root.render(<NativeSweepActionHost {...props} />)
}
