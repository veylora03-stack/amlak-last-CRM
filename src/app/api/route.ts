import { NextResponse } from 'next/server';
import { jsonResponse } from '@/lib/api-helpers';

export async function GET() {
  return jsonResponse({ status: 'ok', version: '0.2.1' });
}
