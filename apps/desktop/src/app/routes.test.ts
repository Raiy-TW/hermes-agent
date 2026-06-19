import { describe, expect, it } from 'vitest'

import {
  appViewForPath,
  pluginRoute,
  routePluginPath,
  routeSessionId,
  validatePluginRoutePath
} from './routes'

describe('desktop plugin routes', () => {
  it('preserves the manifest path as the plugin route', () => {
    expect(pluginRoute('kanban')).toBe('/kanban')
    expect(pluginRoute('/social-content')).toBe('/social-content')
  })

  it('maps only discovered plugin paths to the plugin app view', () => {
    const pluginPaths = ['/social-content']

    expect(routePluginPath('/social-content', pluginPaths)).toBe('social-content')
    expect(appViewForPath('/social-content', pluginPaths)).toBe('plugin')
    expect(routePluginPath('/session-123', pluginPaths)).toBeNull()
  })

  it('does not treat discovered plugin routes as session ids', () => {
    expect(routeSessionId('/social-content', ['/social-content'])).toBeNull()
    expect(routeSessionId('/session-123', ['/social-content'])).toBe('session-123')
  })

  it('rejects empty plugin paths and built-in route collisions', () => {
    expect(validatePluginRoutePath('')).toBeNull()
    expect(validatePluginRoutePath('/')).toBeNull()
    expect(validatePluginRoutePath('settings')).toBeNull()
    expect(validatePluginRoutePath('/social-content')).toBe('social-content')
    expect(pluginRoute('settings')).toBeNull()
  })
})
