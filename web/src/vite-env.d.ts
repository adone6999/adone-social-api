/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_FIELDERS_API_BASE?: string
  readonly VITE_CENTER_API_BASE?: string
  readonly VITE_CENTER_WEB_URL?: string
  readonly VITE_FIELDER_WEB_URL?: string
  readonly VITE_MAP_TILE_URL?: string
  readonly VITE_MAP_ATTRIBUTION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
