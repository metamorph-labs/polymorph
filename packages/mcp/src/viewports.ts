/**
 * The widths `render_screen` draws a screen at, by name. They are apart from
 * `render.ts` because the server's argument schema names them, and the server
 * lists its tools before it loads the browser's module.
 */
export const VIEWPORTS = ['phone', 'desktop'] as const
export type Viewport = (typeof VIEWPORTS)[number]
