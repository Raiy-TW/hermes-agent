import { describe, expect, it } from 'vitest'

import type { SidebarNavItem } from '@/app/types'

import { buildSidebarNavigationItems, isPluginNavigationItemActive, pluginManifestsToNavigationItems } from './navigation'
import type { PluginManifest } from './types'

const kanbanManifest: PluginManifest = {
  name: 'kanban',
  label: 'Kanban',
  description: 'Kanban board',
  icon: 'kanban',
  version: '1.0.0',
  tab: { path: 'kanban' },
  entry: 'dashboard/dist/index.js',
  css: null,
  has_api: true,
  source: 'user'
}

const builtInNavItems: SidebarNavItem[] = [
  { id: 'new-session', label: 'New session', icon: () => null, action: 'new-session' },
  { id: 'skills', label: 'Skills', icon: () => null, route: '/skills' },
  { id: 'messaging', label: 'Messaging', icon: () => null, route: '/messaging' },
  { id: 'artifacts', label: 'Artifacts', icon: () => null, route: '/artifacts' }
]

describe('plugin navigation helpers', () => {
  it('creates sidebar navigation items for visible plugin manifests', () => {
    const [item] = pluginManifestsToNavigationItems([kanbanManifest])

    expect(item).toMatchObject({
      id: 'plugin:kanban',
      label: 'Kanban',
      route: '/kanban'
    })
    expect(item?.icon).toBeTypeOf('function')
  })

  it('skips hidden and invalid plugin manifests', () => {
    const items = pluginManifestsToNavigationItems([
      { ...kanbanManifest, name: 'hidden', tab: { hidden: true, path: 'hidden' } },
      { ...kanbanManifest, name: 'settings-plugin', tab: { path: 'settings' } },
      { ...kanbanManifest, name: 'valid', tab: { path: 'valid' } }
    ])

    expect(items.map(item => item.id)).toEqual(['plugin:valid'])
  })

  it('marks only the plugin item matching the current route active', () => {
    const [kanban, achievements] = pluginManifestsToNavigationItems([
      kanbanManifest,
      { ...kanbanManifest, name: 'achievements', label: 'Achievements', tab: { path: 'achievements' } }
    ])

    expect(isPluginNavigationItemActive(kanban!, '/kanban')).toBe(true)
    expect(isPluginNavigationItemActive(achievements!, '/kanban')).toBe(false)
  })

  it('merges plugin navigation using the web dashboard tab.position contract', () => {
    const items = buildSidebarNavigationItems(builtInNavItems, [
      { ...kanbanManifest, name: 'end-plugin', label: 'End', tab: { path: '/end', position: 'end' } },
      { ...kanbanManifest, name: 'after-skills', label: 'After skills', tab: { path: '/after-skills', position: 'after:skills' } },
      { ...kanbanManifest, name: 'before-artifacts', label: 'Before artifacts', tab: { path: '/before-artifacts', position: 'before:artifacts' } }
    ])

    expect(items.map(item => item.id)).toEqual([
      'new-session',
      'skills',
      'plugin:after-skills',
      'messaging',
      'plugin:before-artifacts',
      'artifacts',
      'plugin:end-plugin'
    ])
  })
})
