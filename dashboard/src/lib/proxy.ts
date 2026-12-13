const HOP_HEADERS = [
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length', 'accept-encoding',
];

export async function proxyRequest(request: Request, upstreamBase: string, segments: string[]): Promise<Response> {
  const incoming = new URL(request.url);
  const safePath = segments.map((segment) => encodeURIComponent(segment)).join('/');
  const base = upstreamBase.endsWith('/') ? upstreamBase : `${upstreamBase}/`;
  const upstreamUrl = new URL(`${safePath}${incoming.search}`, base);
  const headers = new Headers(request.headers);
  HOP_HEADERS.forEach((header) => headers.delete(header));

  const method = request.method.toUpperCase();
  const body = ['GET', 'HEAD'].includes(method) ? undefined : await request.arrayBuffer();
  const upstream = await fetch(upstreamUrl, {
    method,
    headers,
    body,
    cache: 'no-store',
    redirect: 'manual',
    signal: request.signal,
  });
  const responseHeaders = new Headers(upstream.headers);
  HOP_HEADERS.forEach((header) => responseHeaders.delete(header));

  return new Response(method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
