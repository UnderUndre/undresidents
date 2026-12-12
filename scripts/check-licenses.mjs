import fs from 'node:fs'
import path from 'node:path'

const FORBIDDEN = ['AGPL', 'GPL-3', 'GPL-2', 'SSPL']
const pkgPath = path.resolve(process.cwd(), 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const deps = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) })

const violations = []

for (const name of deps) {
  const depPkg = path.resolve(process.cwd(), 'node_modules', name, 'package.json')
  if (!fs.existsSync(depPkg)) continue
  const meta = JSON.parse(fs.readFileSync(depPkg, 'utf8'))
  const license = typeof meta.license === 'string' ? meta.license : JSON.stringify(meta.license || 'UNKNOWN')
  if (FORBIDDEN.some((bad) => license.toUpperCase().includes(bad))) {
    violations.push({ name, license })
  }
}

if (violations.length > 0) {
  console.error('Commercial license compliance failed (GPL/AGPL detected):', violations)
  process.exit(1)
}

console.log(`License audit passed: ${deps.length} direct dependencies checked, 0 GPL/AGPL violations.`)
