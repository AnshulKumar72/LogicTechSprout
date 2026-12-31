const backendOrigin = 'https://logictechsprout-1.onrender.com'

function copyResponseHeaders(source) {
  const headers = new Headers()
  for (const [name, value] of source.entries()) {
    if (
      ['content-length', 'content-encoding', 'transfer-encoding', 'connection'].includes(
        name.toLowerCase(),
      )
    ) {
      continue
    }
    headers.append(name, value)
  }
  return headers
}

export async function onRequest(context) {
  const request = context.request
  const requestUrl = new URL(request.url)
  const backendUrl = `${backendOrigin}${requestUrl.pathname}${requestUrl.search}`
  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('content-length')
  headers.delete('connection')
  headers.set('x-forwarded-host', requestUrl.host)
  headers.set('x-forwarded-proto', 'https')

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = await request.arrayBuffer()
  }

  const backendResponse = await fetch(backendUrl, init)
  const responseHeaders = copyResponseHeaders(backendResponse.headers)
  const setCookies =
    typeof backendResponse.headers.getSetCookie === 'function'
      ? backendResponse.headers.getSetCookie()
      : []
  if (setCookies.length) {
    responseHeaders.delete('set-cookie')
    for (const cookie of setCookies) responseHeaders.append('set-cookie', cookie)
  }

  return new Response(backendResponse.body, {
    status: backendResponse.status,
    statusText: backendResponse.statusText,
    headers: responseHeaders,
  })
}
