import { readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Files of one folder whose module names differ only in case (`Overview.tsx` and `overview.ts`): on
 * Windows and macOS, whose file systems ignore case, an import of one finds the other, and the build of
 * the booth package on Windows fails.
 */
function caseClashes(dir: string): string[][] {
  const entries = readdirSync(dir, { withFileTypes: true })
  const stem = (name: string) => name.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
  const byName = new Map<string, string[]>()
  for (const e of entries) {
    const key = stem(e.name).toLowerCase()
    byName.set(key, [...(byName.get(key) ?? []), e.name])
  }
  // A clash: the same name but for case (the same name with another extension, foo.ts and foo.tsx, is not).
  const here = [...byName.values()]
    .filter((names) => new Set(names.map(stem)).size > 1)
    .map((names) => names.map((n) => relative(root, join(dir, n))))
  return [...here, ...entries.filter((e) => e.isDirectory()).flatMap((e) => caseClashes(join(dir, e.name)))]
}

describe('file names', () => {
  it('no two modules of a folder differ only in case', () => {
    for (const dir of ['src', 'e2e', 'scripts', 'booth']) expect(caseClashes(join(root, dir))).toEqual([])
  })
})
