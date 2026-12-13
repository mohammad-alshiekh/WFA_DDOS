import { proxyRequest } from '@/lib/proxy';

type Context = { params: { path: string[] } };
const upstream = () => process.env.PROMETHEUS_URL || 'http://localhost:9090';

export async function GET(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}

export async function POST(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}

export async function PUT(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}
