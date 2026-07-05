import { NextResponse } from 'next/server';

// Lightweight liveness probe for docker-compose HEALTHCHECK.
// Does NOT reach out to WordPress / DB — those have their own healthchecks.
// Return shape kept small and stable so ops tooling can parse it cheaply.

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  // B2 — keep the public liveness probe minimal. uptime/timestamp leak process
  // uptime and a clock reference useful for reconnaissance; ops can read those
  // from internal metrics, not from a public unauthenticated endpoint.
  return NextResponse.json({ status: 'ok' }, { status: 200 });
}
