import react from '@vitejs/plugin-react'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const FILE = fileURLToPath(new URL('lista.json', import.meta.url))

/** `npm run dev` lee y escribe lista.json. Al publicar solo queda una copia de lectura. */
function lista(): Plugin {
  return {
    name: 'lista',
    configureServer(server) {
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

export default defineConfig({ base: './', plugins: [react(), lista()], server: { port: 5173, strictPort: true } })
