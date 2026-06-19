import { Navigate, useLocation } from 'react-router-dom'

import { NEW_CHAT_ROUTE, pluginRoute } from '@/app/routes'

import { PluginPage } from './PluginPage'
import type { PluginManifest } from './types'

export function PluginRouteHost({ loading, manifests }: { loading: boolean; manifests: PluginManifest[] }) {
  const location = useLocation()
  const manifest = manifests.find(candidate => !candidate.tab.override && pluginRoute(candidate.tab.path) === location.pathname)

  if (manifest) {
    return <PluginPage name={manifest.name} />
  }

  if (loading) {
    return <PluginPage name="" />
  }

  return <Navigate replace to={NEW_CHAT_ROUTE} />
}
