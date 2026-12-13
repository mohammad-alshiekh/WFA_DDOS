import { proxyRequest } from '@/lib/proxy';

type Context = { params: { path: string[] } };
const upstream = () => process.env.WAF_URL || 'http://localhost:3000';

export async function GET(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}

export async function POST(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}

export async function PUT(request: Request, context: Context): Promise<Response> {
  return proxyRequest(request, upstream(), context.params.path || []);
}
