import react from '@vitejs/plugin-react'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const KEYS = fileURLToPath(new URL('.env.discogs', import.meta.url))
const FILE = fileURLToPath(new URL('lista.json', import.meta.url))

/** `npm run dev` lee y escribe lista.json. Al publicar solo queda una copia de lectura. */
function lista(): Plugin {
  return {
    name: 'lista',
    configureServer(server) {
      // avisar a todas las pestañas: una con la lista vieja borraría lo nuevo al guardar
      server.watcher.on('all', (_, path) => resolve(path) === resolve(FILE) && server.ws.send('lista'))
      server.middlewares.use('/lista.json', async (req, res) => {
        const reply = (status: number, body = '') => res.writeHead(status, { 'content-type': 'application/json' }).end(body)
        try {
          if (req.method === 'GET') return reply(200, await readFile(FILE, 'utf8'))
          // otra web abierta en el navegador no debe poder escribir en este archivo
          const host = req.headers.host ?? ''
          if (req.method !== 'PUT' || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || req.headers.origin !== `http://${host}`) return reply(403)
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk)
          const body = Buffer.concat(chunks).toString('utf8')
          if (!Array.isArray(JSON.parse(body).items)) return reply(400)
          // escribir aparte y renombrar: un corte a medias no deja la lista rota
          await writeFile(`${FILE}.tmp`, body)
          await rename(`${FILE}.tmp`, FILE)
          reply(204)
        } catch (e) {
          server.config.logger.error(`lista.json: ${e}`)
          reply(500)
        }
      })
    },
    async generateBundle() {
      const list = JSON.parse(await readFile(FILE, 'utf8'))
      list.items = list.items.filter((i: { status: string }) => i.status !== 'archived') // lo archivado es privado
      this.emitFile({ type: 'asset', fileName: 'lista.json', source: JSON.stringify(list) })
    },
  }
}

/**
 * Puente a Discogs en `npm run dev`: le pone la clave de .env.discogs a cada consulta.
 * La clave no sale de este proceso; el navegador y la página publicada nunca la ven.
 */
function discogs(): Plugin {
  return {
    name: 'discogs',
    configureServer(server) {
      server.middlewares.use('/discogs', async (req, res) => {
        const reply = (status: number) => res.writeHead(status).end()
        try {
          const path = req.url ?? ''
          // solo estas rutas: con una dirección libre la clave podría terminar en otro sitio
          const api = /^\/(database\/search\?|releases\/\d+$)/.test(path)
          const image = path.startsWith('/image?') ? new URL(path, 'http://localhost').searchParams.get('url') ?? '' : ''
          if (req.method !== 'GET' || !(api || image.startsWith('https://i.discogs.com/'))) return reply(403)
          const headers: Record<string, string> = { 'user-agent': 'batea-wishlist/1.0' }
          if (api) {
            const keys = await readFile(KEYS, 'utf8').catch(() => '')
            const [key, secret] = ['KEY', 'SECRET'].map((n) => keys.match(new RegExp(`^DISCOGS_${n}=(\\S+)`, 'm'))?.[1])
            if (!key || !secret) return reply(503)
            headers.authorization = `Discogs key=${key}, secret=${secret}`
          }
          const found = await fetch(api ? `https://api.discogs.com${path}` : image, { headers, signal: AbortSignal.timeout(20_000) })
          const body = Buffer.from(await found.arrayBuffer())
          res.writeHead(found.status, { 'content-type': found.headers.get('content-type') ?? 'application/octet-stream', 'cache-control': 'private, max-age=3600' }).end(body)
        } catch (e) {
          server.config.logger.error(`Discogs: ${e}`)
          reply(502)
        }
      })
    },
  }
}

export default defineConfig({ base: './', plugins: [react(), lista(), discogs()], server: { port: 5173, strictPort: true } })
