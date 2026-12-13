import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: './openapi/sunhouse-v1.json',
  output: 'src/lib/api',
  plugins: ['@hey-api/client-fetch', '@tanstack/react-query'],
})
