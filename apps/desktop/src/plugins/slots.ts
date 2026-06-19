import React, { Fragment, useEffect, useState } from 'react'

type SlotListener = () => void

export const DESKTOP_PLUGIN_SLOT_NAMES = [
  'backdrop',
  'header-left',
  'header-right',
  'header-banner',
  'sidebar',
  'pre-main',
  'post-main',
  'footer-left',
  'footer-right',
  'overlay'
] as const

export type DesktopPluginSlotName = (typeof DESKTOP_PLUGIN_SLOT_NAMES)[number]

interface SlotEntry {
  component: React.ComponentType
  plugin: string
}

const slotRegistry = new Map<string, SlotEntry[]>()
const slotListeners = new Set<SlotListener>()

function notifySlots() {
  for (const listener of slotListeners) {
    listener()
  }
}

export function registerSlot(plugin: string, slot: string, component: React.ComponentType): void {
  if (!(DESKTOP_PLUGIN_SLOT_NAMES as readonly string[]).includes(slot)) {
    console.warn(`[plugins] Desktop does not support the "${slot}" slot.`)

    return
  }

  const existing = slotRegistry.get(slot) ?? []
  const next = existing.filter(entry => entry.plugin !== plugin)
  next.push({ component, plugin })
  slotRegistry.set(slot, next)
  notifySlots()
}

export function getSlotEntries(slot: string): SlotEntry[] {
  return (slotRegistry.get(slot) ?? []).slice()
}

export function onSlotRegistered(listener: SlotListener): () => void {
  slotListeners.add(listener)

  return () => {
    slotListeners.delete(listener)
  }
}

export function unregisterPluginSlots(plugin: string): void {
  let changed = false

  for (const [slot, entries] of slotRegistry.entries()) {
    const kept = entries.filter(entry => entry.plugin !== plugin)

    if (kept.length === entries.length) {
      continue
    }

    changed = true

    if (kept.length === 0) {
      slotRegistry.delete(slot)
    } else {
      slotRegistry.set(slot, kept)
    }
  }

  if (changed) {
    notifySlots()
  }
}

interface PluginSlotProps {
  className?: string
  fallback?: React.ReactNode
  name: string
}

export function PluginSlot({ className, fallback, name }: PluginSlotProps) {
  const [entries, setEntries] = useState<SlotEntry[]>(() => getSlotEntries(name))

  useEffect(() => {
    setEntries(getSlotEntries(name))

    return onSlotRegistered(() => setEntries(getSlotEntries(name)))
  }, [name])

  if (entries.length === 0) {
    return fallback ? React.createElement(Fragment, null, fallback) : null
  }

  const content = entries.map(entry => React.createElement(entry.component, { key: entry.plugin }))

  return className
    ? React.createElement('div', { className }, ...content)
    : React.createElement(Fragment, null, ...content)
}
