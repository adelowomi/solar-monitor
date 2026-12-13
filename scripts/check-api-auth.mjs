// Guard: every API call goes through the generated client in src/lib/api, which
// owns the base URL and the credentials. This fails on raw `fetch(` calls and on
// hand-set credential headers anywhere else in src/.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const SOURCE_ROOT = 'src'
const SKIPPED_DIRECTORIES = new Set(['src/lib/api', 'src/api/generated'])
const SOURCE_FILE = /\.(ts|tsx|js|jsx|mjs)$/
const TEST_FILE = /\.test\./
const RAW_FETCH = /\bfetch\s*\(/
const CREDENTIAL_HEADER = /X-Api-Key|Authorization/i

// Ratchet: these files still make raw calls or set credential headers. The list
// may only shrink. Task 14 reduces it to src/features/alerts/useAlertStream.ts,
// the one place the SSE stream legitimately uses fetch.
const ALLOWED_FILES = new Set([
  'src/components/Dashboard.tsx',
  'src/hooks/useAlertStream.ts',
  'src/lib/push.ts',
  'src/api/sunhouse.ts',
])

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
