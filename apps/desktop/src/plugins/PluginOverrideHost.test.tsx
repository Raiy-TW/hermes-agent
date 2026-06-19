import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { PluginOverrideHost } from './PluginOverrideHost'
import { exposePluginSDK } from './registry'
import type { PluginManifest } from './types'

const overrideManifest: PluginManifest = {
  name: 'skills-replacement',
  label: 'Skills replacement',
  description: 'Replaces the desktop skills view',
  icon: 'puzzle',
  version: '1.0.0',
  tab: { override: '/skills', path: '/skills-replacement' },
  entry: 'dashboard/dist/index.js',
  css: null,
  has_api: false,
  source: 'user'
}

function BuiltInSkills() {
  return <div>Built-in skills view</div>
}

describe('PluginOverrideHost', () => {
  afterEach(() => {
    cleanup()
  })

  it('keeps the built-in view when no manifest overrides its route', () => {
    render(<PluginOverrideHost fallback={<BuiltInSkills />} manifests={[]} route="/skills" />)

    expect(screen.getByText('Built-in skills view')).toBeTruthy()
  })

  it('renders the registered plugin in place of the built-in view', () => {
    exposePluginSDK()

    function SkillsPlugin() {
      return <div>Plugin skills view</div>
    }

    window.__HERMES_PLUGINS__.register('skills-replacement', SkillsPlugin)
    render(<PluginOverrideHost fallback={<BuiltInSkills />} manifests={[overrideManifest]} route="/skills" />)

    expect(screen.getByText('Plugin skills view')).toBeTruthy()
    expect(screen.queryByText('Built-in skills view')).toBeNull()
  })

  it('uses the last manifest when multiple plugins override the same route', () => {
    exposePluginSDK()

    function FirstPlugin() {
      return <div>First override</div>
    }

    function LastPlugin() {
      return <div>Last override</div>
    }

    window.__HERMES_PLUGINS__.register('skills-replacement', FirstPlugin)
    window.__HERMES_PLUGINS__.register('last-skills-replacement', LastPlugin)
    render(
      <PluginOverrideHost
        fallback={<BuiltInSkills />}
        manifests={[
          overrideManifest,
          { ...overrideManifest, name: 'last-skills-replacement' }
        ]}
        route="/skills"
      />
    )

    expect(screen.getByText('Last override')).toBeTruthy()
    expect(screen.queryByText('First override')).toBeNull()
  })
})
