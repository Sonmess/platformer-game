// Types for tools/encode.mjs, so the unit tests (TypeScript) can import it.
export const WAV_DIR: string;
export const PUBLIC_DIR: string;
export const GROUPS: string[];
export const QUALITY: Record<'music' | 'sfx', { ogg: number; mp3: number }>;
export const TAIL_PAD: Record<'music' | 'sfx', number>;
export function readWav (bytes: Uint8Array): { rate: number; channels: number; samples: Float32Array };
export const MP3_DELAY: number;
export const MP3_WRAP: Record<'music' | 'sfx', number>;
export const TRIM_FILE: string;
export interface Mp3Window { samples: number; preroll: number; postroll: number }
export function encodeWav (bytes: Uint8Array, quality: { ogg: number; mp3: number }, pad?: number, wrap?: number): Promise<{ ogg: Buffer; mp3: Buffer; window: Mp3Window }>;
export function encodeGroup (group: string, log?: (line: string) => void): Promise<{ name: string; wav: number; ogg: number; mp3: number }[]>;
