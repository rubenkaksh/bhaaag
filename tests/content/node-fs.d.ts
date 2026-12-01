// Minimal typing so the level test can read the JSON file without @types/node.
declare module 'node:fs' {
  export function readFileSync(path: URL | string, encoding: 'utf8'): string;
  export function readdirSync(path: string): string[];
  export function statSync(path: string): { size: number };
}
declare module 'node:fs' {
  export function readFileSync(path: URL | string): Uint8Array;
}
