import type React from 'react'

import type { useI18n } from '@/i18n'
import type { cn } from '@/lib/utils'

import type { DesktopPluginCapabilities } from './capabilities'
import type { api, authedFetch, buildDashboardPluginAssetUrl, buildWsAuthParam, buildWsUrl, fetchJSON } from './sdk-backend'
import type { components } from './sdk-components'
import type { isoTimeAgo, timeAgo } from './sdk-utils'
import type { registerSlot } from './slots'

export interface PluginRegistry {
  register: (name: string, component: React.ComponentType) => void
  registerSlot: typeof registerSlot
}

export interface PluginSDK {
  React: typeof React
  api: typeof api
  authedFetch: typeof authedFetch
  buildDashboardPluginAssetUrl: typeof buildDashboardPluginAssetUrl
  buildWsAuthParam: typeof buildWsAuthParam
  buildWsUrl: typeof buildWsUrl
  capabilities: DesktopPluginCapabilities
  components: typeof components
  fetchJSON: typeof fetchJSON
  hooks: {
    createContext: typeof React.createContext
    useCallback: typeof React.useCallback
    useContext: typeof React.useContext
    useEffect: typeof React.useEffect
    useMemo: typeof React.useMemo
    useRef: typeof React.useRef
    useState: typeof React.useState
  }
  sdkVersion: string
  useI18n: typeof useI18n
  utils: {
    cn: typeof cn
    isoTimeAgo: typeof isoTimeAgo
    timeAgo: typeof timeAgo
  }
}

declare global {
  interface Window {
    __HERMES_PLUGINS__: PluginRegistry
    __HERMES_PLUGIN_SDK__: PluginSDK
  }
}
