import type { ReactNode } from 'react'

import { PluginPage } from './PluginPage'
import type { PluginManifest } from './types'

interface PluginOverrideHostProps {
  fallback: ReactNode
  manifests: PluginManifest[]
  route: string
}

export function PluginOverrideHost({ fallback, manifests, route }: PluginOverrideHostProps) {
  const manifest = manifests.findLast(candidate => candidate.tab.override === route)

  return manifest ? <PluginPage name={manifest.name} /> : fallback
}
