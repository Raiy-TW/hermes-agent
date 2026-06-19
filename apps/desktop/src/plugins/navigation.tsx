import { pluginRoute, validatePluginRoutePath } from '@/app/routes'
import type { SidebarNavItem } from '@/app/types'
import { Codicon } from '@/components/ui/codicon'

import type { PluginManifest } from './types'

export function isPluginNavigationItemActive(item: SidebarNavItem, pathname: string): boolean {
  return item.id.startsWith('plugin:') && item.route === pathname
}

export function pluginManifestsToNavigationItems(manifests: PluginManifest[]): SidebarNavItem[] {
  return manifests.flatMap(manifest => {
    const item = pluginManifestToNavigationItem(manifest)

    return item ? [item] : []
  })
}

export function buildSidebarNavigationItems(baseItems: SidebarNavItem[], manifests: PluginManifest[]): SidebarNavItem[] {
  const items = [...baseItems]

  for (const manifest of manifests) {
    const item = pluginManifestToNavigationItem(manifest)

    if (!item) {
      continue
    }

    const position = manifest.tab.position ?? 'end'

    if (position === 'end') {
      items.push(item)
    } else if (position.startsWith('after:')) {
      const index = findNavigationPositionTarget(items, position.slice(6))
      items.splice(index >= 0 ? index + 1 : items.length, 0, item)
    } else if (position.startsWith('before:')) {
      const index = findNavigationPositionTarget(items, position.slice(7))
      items.splice(index >= 0 ? index : items.length, 0, item)
    } else {
      items.push(item)
    }
  }

  return items
}

function pluginManifestToNavigationItem(manifest: PluginManifest): SidebarNavItem | null {
  if (manifest.tab.hidden || manifest.tab.override) {
    return null
  }

  const path = validatePluginRoutePath(manifest.tab.path)

  if (!path) {
    return null
  }

  const route = pluginRoute(path)

  if (!route) {
    return null
  }

  return {
    icon: props => <Codicon name={iconNameForPlugin(manifest.icon)} {...props} />,
    id: `plugin:${manifest.name}`,
    label: manifest.label,
    route
  }
}

function findNavigationPositionTarget(items: SidebarNavItem[], target: string): number {
  const normalized = target.replace(/^\/+/, '')
  const targetRoute = `/${normalized}`

  return items.findIndex(item => item.id === normalized || item.route === targetRoute)
}

function iconNameForPlugin(icon: string): string {
  const normalized = icon.toLowerCase()

  if (normalized === 'kanban') {
    return 'project'
  }

  if (normalized === 'trophy' || normalized === 'achievements') {
    return 'trophy'
  }

  if (normalized === 'megaphone') {
    return 'megaphone'
  }

  return 'extensions'
}
