import { handleApi } from "@/server/api";
import { resolveBaseUrl } from "@/lib/server-utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function dispatch(request: Request, params: Promise<{ rest?: string[] }>) {
  const { rest } = await params;
  const seg = (rest ?? []).filter(Boolean).map(decodeURIComponent);
  const baseUrl = await resolveBaseUrl();
  return handleApi({ method: request.method, seg, request, baseUrl });
}

export async function GET(request: Request, ctx: { params: Promise<{ rest?: string[] }> }) {
  return dispatch(request, ctx.params);
}

export async function POST(request: Request, ctx: { params: Promise<{ rest?: string[] }> }) {
  return dispatch(request, ctx.params);
}

export async function PUT(request: Request, ctx: { params: Promise<{ rest?: string[] }> }) {
  return dispatch(request, ctx.params);
}

export async function PATCH(request: Request, ctx: { params: Promise<{ rest?: string[] }> }) {
  return dispatch(request, ctx.params);
}

export async function DELETE(request: Request, ctx: { params: Promise<{ rest?: string[] }> }) {
  return dispatch(request, ctx.params);
}
