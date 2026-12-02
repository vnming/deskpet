// Protocol deskpet-asset:// cho phép renderer tải ảnh trong userData/characters
// (renderer chạy từ http://localhost khi dev nên không load được file:// trực tiếp).
import { net, protocol } from 'electron'
import { resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ASSET_HOST_CHARACTERS, ASSET_SCHEME } from '../shared/constants'

/** Phải gọi TRƯỚC app.whenReady(). */
export function registerAssetScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: ASSET_SCHEME,
      // corsEnabled + header CORS: canvas đọc được pixel để hit-test alpha.
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
    }
  ])
}

export function installAssetProtocol(charactersRoot: string): void {
  const root = resolve(charactersRoot)
  protocol.handle(ASSET_SCHEME, async (request) => {
    const url = new URL(request.url)
    if (url.host !== ASSET_HOST_CHARACTERS) return new Response('Not found', { status: 404 })

    let relative: string
    try {
      relative = decodeURIComponent(url.pathname)
    } catch {
      return new Response('Bad request', { status: 400 })
    }
    const fullPath = resolve(root, '.' + relative)
    // Chặn path traversal (../) ra ngoài thư mục characters.
    if (!fullPath.startsWith(root + sep)) return new Response('Forbidden', { status: 403 })

    try {
      const res = await net.fetch(pathToFileURL(fullPath).toString())
      if (!res.ok) return new Response('Not found', { status: 404 })
      const headers = new Headers(res.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      headers.set('Cache-Control', 'no-cache')
      return new Response(res.body, { status: 200, headers })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}
