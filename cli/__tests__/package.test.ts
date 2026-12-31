import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createCanvas } from '@napi-rs/canvas'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import pkg from '../../package.json' with { type: 'json' }
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { render } from '../api.ts'
import { STAGES } from '../../src/types.ts'

/* Le paquet tel qu'un utilisateur le reçoit : construit, empaqueté, installé
   dans un projet vide, puis exécuté. C'est le seul test qui voit `dist-npm/` —
   tous les autres exécutent les `.ts` du dépôt. */

const exec = promisify(execFile)
const ROOT = resolve(import.meta.dirname, '../..')

let work: string
let project: string
let tarball: string

async function run(bin: string, args: string[], cwd = project) {
  return exec(join(project, 'node_modules/.bin', bin), args, { cwd })
}

function fixture(index = 0): Buffer {
  const canvas = createCanvas(400, 300)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = ['#1d4ed8', '#b91c1c', '#059669'][index]!
  ctx.fillRect(0, 0, 400, 300)
  ctx.fillStyle = '#fee2a1'
  ctx.fillRect(85 + index * 75, 0, 40, 300)
  return canvas.toBuffer('image/png')
}

beforeAll(async () => {
  work = resolve(await mkdtemp(join(tmpdir(), 'screenmat-pack-')))
  // Quand pnpm bloque prepack, reconstruire ici pour ne jamais tester un ancien dist-npm/.
  const { stdout } = await exec('pnpm', ['config', 'get', 'ignore-scripts'], { cwd: ROOT })
  if (stdout.trim() === 'true') await exec('pnpm', ['build:cli'], { cwd: ROOT })
  await exec('pnpm', ['pack', '--pack-destination', work], { cwd: ROOT })
  tarball = join(work, (await readdir(work)).find((name) => name.endsWith('.tgz'))!)

  project = join(work, 'project')
  await exec('mkdir', ['-p', project])
  await writeFile(join(project, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }))
  await exec('pnpm', ['add', tarball, '--prefer-offline'], { cwd: project })
  await writeFile(join(project, 'shot.png'), fixture())
}, 180_000)

afterAll(async () => {
  await rm(work, { recursive: true, force: true })
})

describe('paquet npm', () => {
  it('ne contient que dist-npm/, les polices, les décors et les métadonnées', async () => {
    const { stdout } = await exec('tar', ['-tzf', tarball])
    const entries = stdout.split('\n').filter(Boolean)
    expect(entries).toContain('package/dist-npm/cli/main.js')
    expect(entries).toContain('package/public/docs/scene.md')
    expect(entries.filter(entry => /\/\.|\.map$|\/thumbs\/|\.pem$|\.key$/i.test(entry))).toEqual([])
    expect(entries.filter(entry => entry.endsWith('-OFL.txt'))).toHaveLength(2)
    expect(entries.filter(entry => entry.endsWith('.webp'))).toHaveLength(25)
    expect(entries).toContain('package/dist-npm/public/scenes/desk.webp')
    for (const stage of STAGES) expect(entries).toContain(`package/dist-npm/public/scenes/${stage}.webp`)
    expect(entries).toContain('package/dist-npm/cli/capture-child.js')
    expect(entries.some((entry) => entry.startsWith('package/dist-npm/public/fonts/'))).toBe(true)
    // `dist-npm/src/lib/wallpapers.js` est le catalogue des identifiants, du code :
    // ce sont les images de `public/wallpapers/` qui ne doivent pas partir.
    expect(entries.filter((entry) => /public\/wallpapers|src\/components|__tests__|\.ts$/.test(entry) && !entry.endsWith('.d.ts'))).toEqual([])
  })

  it('vérifie les déclarations depuis Node sans ajouter DOM au projet client', async () => {
    await exec('pnpm', ['exec', 'tsc', '--ignoreConfig', '--noEmit', '--module', 'nodenext',
      '--lib', 'es2023', '--types', 'node', '--strict', '--skipLibCheck', 'false', 'dist-npm/cli/api.d.ts'],
    { cwd: ROOT })
  }, 30_000)

  it('refuse les sorties ambiguës avant une écriture', async () => {
    for (const flags of [['--frame', 'patioo'], ['--out', 'same.webp'], ['--out-dir', '.']]) {
      await expect(run('screenmat', ['shot.png', 'shot.png', ...flags])).rejects.toThrow()
    }
    await expect(run('screenmat', ['shot.png', '-o', 'wrong.png', '--format', 'webp'])).rejects.toThrow()
    await writeFile(join(project, 'second.png'), fixture())
    const args = ['shot.png', 'second.png', '--frame', 'duet', '--format', 'png', '--scale', '1', '-o', 'second.png']
    await expect(run('screenmat', args)).rejects.toThrow(/overwrite/)
    expect(await readFile(join(project, 'second.png'))).toEqual(fixture())
  })

  it('répond à --help', async () => {
    const { stdout } = await run('screenmat', ['--help'])
    expect(stdout).toContain('screenmat')
  })

  it('rend une image', async () => {
    await run('screenmat', ['shot.png', '-o', 'out.webp'])
    expect((await stat(join(project, 'out.webp'))).size).toBeGreaterThan(0)
  })

  it('expose l’API Node', async () => {
    const { stdout } = await exec(
      process.execPath,
      ['--input-type=module', '-e', "const m = await import('screenmat/node'); console.log(Object.keys(m).sort().join())"],
      { cwd: project },
    )
    expect(stdout.trim().split(',')).toEqual(expect.arrayContaining(['capture', 'inspect', 'render']))
  })

  it('annonce la version et rend le même trio que le dépôt via CLI, API et MCP', async () => {
    const client = new Client({ name: 'screenmat-test', version: '1' })
    const transport = new StdioClientTransport({
      command: join(project, 'node_modules/.bin/screenmat-mcp'),
      cwd: project,
      stderr: 'pipe',
    })
    let stderr = ''
    transport.stderr?.on('data', (chunk) => (stderr += chunk))
    try {
      await client.connect(transport)
      expect(client.getServerVersion()).toMatchObject({ name: pkg.name, version: pkg.version })
      expect(stderr).toBe('')
      const shots = [0, 0.5, 1].map((x, i) => ({
        input: `display-${i}.png`, pan: { x, zoom: 1.1 + i * .1 },
        layers: i === 1 ? [{ kind: 'redaction', redaction: 'solid', rect: { x: .3, y: .2, w: .4, h: .15 } }] : [],
      }))
      await Promise.all(shots.map((shot, i) => writeFile(join(project, shot.input), fixture(i))))
      const spec = { settings: { frame: 'patio', format: 'png' }, shots, scale: 1 }
      const invalid = await client.callTool({ name: 'screenmat_render', arguments: {
        ...spec, layers: [{ kind: 'redaction' }], output: 'invalid.png',
      } })
      expect(invalid.isError).toBe(true)
      await expect(stat(join(project, 'invalid.png'))).rejects.toMatchObject({ code: 'ENOENT' })
      const reference = await render({ ...spec, shots: shots.map((shot, i) => ({ ...shot, input: fixture(i) })) })
      await writeFile(join(project, 'scene.json'), JSON.stringify(spec))
      await run('screenmat', ['--spec', 'scene.json', '-o', 'cli.png'])
      const result = await client.callTool({ name: 'screenmat_render', arguments: { ...spec, output: 'mcp.png' } })
      expect(result.isError).toBeFalsy()
      await exec(process.execPath, ['--input-type=module', '-e', `
        import { render } from 'screenmat/node'
        import { readFileSync, writeFileSync } from 'node:fs'
        writeFileSync('api.png', (await render(readFileSync('scene.json', 'utf8'))).buffer)
      `], { cwd: project })
      for (const file of ['cli.png', 'mcp.png', 'api.png']) {
        expect(reference.buffer.equals(await readFile(join(project, file)))).toBe(true)
      }
    } finally {
      await client.close()
    }
  }, 30_000)

  it('capture une URL avec le processus enfant compilé', async () => {
    const { createServer } = await import('node:http')
    const server = createServer((_, response) => response.end('<body style="background:#0f0"></body>'))
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    const { port } = server.address() as import('node:net').AddressInfo
    try {
      await run('screenmat', [`http://127.0.0.1:${port}/`, '-o', 'url.webp'])
      expect((await stat(join(project, 'url.webp'))).size).toBeGreaterThan(0)
    } catch (error) {
      // Sans navigateur, seul le message d'absence est toléré — et pas en CI.
      const text = String((error as { stderr?: string }).stderr ?? error)
      if (process.env.CI || !/aucun navigateur trouvé|n’est pas installé/.test(text)) throw error
    } finally {
      server.close()
    }
  })

  it('dit pourquoi un fond macOS ou Windows manque', async () => {
    await expect(run('screenmat', ['shot.png', '--background', 'tahoe-dark', '-o', 'bg.webp'])).rejects.toMatchObject({
      stderr: expect.stringContaining('paquet npm'),
    })
  })

  it('dit quoi installer quand @napi-rs/canvas manque', async () => {
    const bare = join(work, 'bare')
    await exec('mkdir', ['-p', bare])
    await writeFile(join(bare, 'package.json'), JSON.stringify({ name: 'bare', private: true, type: 'module' }))
    await exec('pnpm', ['add', tarball, '--prefer-offline', '--no-optional'], { cwd: bare })
    await writeFile(join(bare, 'shot.png'), fixture())
    await expect(
      exec(join(bare, 'node_modules/.bin/screenmat'), ['shot.png'], { cwd: bare }),
    ).rejects.toMatchObject({ stderr: expect.stringContaining('`@napi-rs/canvas` n’est pas installé') })
  })
}, 180_000)
