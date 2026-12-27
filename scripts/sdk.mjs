// The accepted SDK is source-only. Compile the public entry points of the
// pinned archive without changing it or shipping its application and examples.
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const root = 'node_modules/spatialdock'
const manifest = JSON.parse(await readFile(root + '/package.json'))
if (manifest.version !== '26.8.4') throw Error('Expected SpatialDock 26.8.4')
const css = await Promise.all(
  ['base', 'dark', 'light'].map((name) => readFile(root + '/src/themes/' + name + '.css', 'utf8')),
)
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { DockCore, single } from './${root}/src/core/index.ts'
      export { DockRenderer } from './${root}/src/renderer/index.ts'
      export const styles = ${JSON.stringify(css.join('\n'))}
    `,
    resolveDir: process.cwd(),
  },
  target: 'es2022',
  format: 'esm',
  bundle: true,
  write: false,
  minify: true,
})
await writeFile('spatial-sdk.mjs', outputFiles[0].contents)
