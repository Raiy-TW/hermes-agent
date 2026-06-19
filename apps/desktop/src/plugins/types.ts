import type { ComponentType } from 'react'

export interface PluginManifest {
  name: string
  label: string
  description: string
  icon: string
  version: string
  tab: {
    path: string
    position?: string
    override?: string
    hidden?: boolean
  }
  slots?: string[]
  entry: string
  css?: null | string
  has_api: boolean
  integrity?: string
  source: string
}

export interface RegisteredPlugin {
  manifest: PluginManifest
  component: ComponentType
}
