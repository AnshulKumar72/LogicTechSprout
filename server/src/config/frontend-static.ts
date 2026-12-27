import express, { type Express } from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const frontendDistDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../client/dist',
)

export function serveFrontend(app: Express, distDirectory: string) {
  app.use(express.static(distDirectory, { dotfiles: 'ignore' }))
  app.use((request, response, next) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      next()
      return
    }

    if (/^\/api(?:\/|$)/i.test(request.path)) {
      next()
      return
    }

    const pathSegments = request.path.split('/').filter(Boolean)
    if (path.extname(request.path) || pathSegments.some((segment) => segment.startsWith('.'))) {
      response.sendStatus(404)
      return
    }

    if (!request.accepts('html')) {
      next()
      return
    }

    response.sendFile(path.join(distDirectory, 'index.html'), (error) => {
      if (error) next(error)
    })
  })
}
