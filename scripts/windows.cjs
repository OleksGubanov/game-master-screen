// The generated manifest pins the experiment for both the installed app and the ZIP.
const { name, productName } = require('../dist/app/package.json')

module.exports = {
  appId: 'io.github.oleksgubanov.' + name,
  productName,
  directories: { app: 'dist/app', output: 'dist' },
  files: ['**/*'],
  afterAllArtifactBuild: './portable.cjs',
  artifactName: name + '_${version}_Portable.${ext}',
  win: { target: ['nsis', 'zip'] },
  nsis: {
    oneClick: true,
    perMachine: false,
    artifactName: name + '_${version}_Setup.${ext}',
  },
}
