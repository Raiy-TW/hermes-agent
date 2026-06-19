import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { PluginRouteHost } from './PluginRouteHost'
import { exposePluginSDK } from './registry'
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

function renderHost(path: string, manifests: PluginManifest[], loading = false) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<PluginRouteHost loading={loading} manifests={manifests} />} path="*" />
        <Route element={<div>fallback</div>} path="*" />
      </Routes>
    </MemoryRouter>
  )
}

describe('PluginRouteHost', () => {
  it('keeps an initial plugin URL mounted while manifests are loading', () => {
    renderHost('/kanban', [], true)

    expect(screen.getByText('Loading')).toBeTruthy()
    expect(screen.queryByText('fallback')).toBeNull()
  })

  it('renders the plugin page for the matching manifest path', () => {
    exposePluginSDK()

    function KanbanPlugin() {
      return <div>Kanban route rendered</div>
    }

    window.__HERMES_PLUGINS__.register('kanban', KanbanPlugin)
    renderHost('/kanban', [kanbanManifest])

    expect(screen.getByText('Kanban route rendered')).toBeTruthy()
  })

  it('renders hidden plugin routes without adding them to navigation', () => {
    exposePluginSDK()

    function HiddenPlugin() {
      return <div>Hidden plugin route rendered</div>
    }

    window.__HERMES_PLUGINS__.register('hidden-plugin', HiddenPlugin)
    renderHost('/hidden-plugin', [
      {
        ...kanbanManifest,
        name: 'hidden-plugin',
        tab: { hidden: true, path: '/hidden-plugin' }
      }
    ])

    expect(screen.getByText('Hidden plugin route rendered')).toBeTruthy()
  })
})
