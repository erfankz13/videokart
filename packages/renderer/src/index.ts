/** Target format for future browser preview and export. */
export const VIDEO_OUTPUT = {
  width: 720,
  height: 1280,
  durationMs: 9_000,
  framesPerSecond: 30,
} as const;

export * from './framing.js';
export * from './timeline.js';
export * from './composition.js';

export * from './export.js';
export * from './director.js';
export * from './sound.js';
export * from './encode.js';
