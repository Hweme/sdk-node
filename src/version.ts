/** Replaced at build time (tsup) and in tests (vitest) with package.json's `version`, the only place it is written. */
declare const __SDK_VERSION__: string

/** The package version, as published. */
export const SDK_VERSION: string = __SDK_VERSION__
