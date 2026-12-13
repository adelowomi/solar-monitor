// Guard: every API call goes through the generated client in src/lib/api, which
// owns the base URL and the credentials. This fails on raw `fetch(` calls and on
// hand-set credential headers anywhere else in src/.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const SOURCE_ROOT = 'src'
const SKIPPED_DIRECTORIES = new Set(['src/lib/api'])
const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs)$/
const TEST_FILE = /\.test\./
const RAW_FETCH = /\bfetch\s*\(/
const CREDENTIAL_HEADER = /X-Api-Key|Authorization/i

// The SSE stream is the one place that legitimately uses raw fetch: EventSource
// cannot send the API key header.
const ALLOWED_FILES = new Set(['src/features/alerts/useAlertStream.ts'])

function* walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(path)) yield* walk(path)
    } else if (SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name)) {
      yield path
    }
  }
}

const violations = []
for (const path of walk(SOURCE_ROOT)) {
  const file = relative('.', path)
  if (ALLOWED_FILES.has(file)) continue
  const lines = readFileSync(path, 'utf8').split('\n')
  lines.forEach((line, index) => {
    if (RAW_FETCH.test(line)) violations.push(`${file}:${index + 1}: raw fetch(); use the generated client`)
    if (CREDENTIAL_HEADER.test(line)) violations.push(`${file}:${index + 1}: credential header set by hand; the generated client sends it`)
  })
}

if (violations.length > 0) {
  console.error(violations.join('\n'))
  console.error(`\ncheck-api-auth: ${violations.length} violation(s)`)
  process.exit(1)
}
console.log('check-api-auth: ok')
