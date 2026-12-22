/// <reference types="vite/client" />

declare module 'postcss-pxtorem' {
  interface PxtoremOptions {
    rootValue?: number | ((node: unknown) => number)
    unitPrecision?: number
    propList?: string[]
    selectorBlackList?: (string | RegExp)[]
    replace?: boolean
    mediaQuery?: boolean
    minPixelValue?: number
    exclude?: RegExp | string | ((filePath: string) => boolean)
    unit?: string
  }
  export default function pxtorem(options?: PxtoremOptions): import('postcss').AcceptedPlugin
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_API_TIMEOUT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
