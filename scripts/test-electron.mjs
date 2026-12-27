import { execFileSync } from 'node:child_process'
execFileSync(process.execPath, ['scripts/build.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, GMS_TEST: '1' },
})
execFileSync(process.execPath, ['tests/electron.mjs'], { stdio: 'inherit' })
execFileSync(process.execPath, ['tests/gameplay.mjs'], { stdio: 'inherit' })
