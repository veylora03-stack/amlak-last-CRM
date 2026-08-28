import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createLogger } from '@/lib/logger';

const log = createLogger('Uploads');

// Must match src/app/api/attachments/route.ts — uploads live outside the build.
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), 'data', 'uploads');

// Content-Type by extension — mirrors the upload whitelist (images, PDF, Word).
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/**
 * Serves an uploaded file by its stored name (/uploads/<filename>).
 *
 * The same-origin browser always opens these via the `/uploads/:path*` rewrite
 * in next.config.ts (no auth — filenames are unguessable, same as the previous
 * static public/uploads behavior). Hitting /api/uploads/... directly is
 * auth-protected by the middleware, which is a strict improvement.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    // Path traversal protection: only the basename is ever used.
    const safeName = path.basename(filename);
    if (!safeName || safeName !== filename.replace(/\\/g, '/').split('/').pop()) {
      return NextResponse.json({ error: 'نام فایل نامعتبر است' }, { status: 400 });
    }

    const absolutePath = path.resolve(UPLOADS_DIR, safeName);
    const root = path.resolve(UPLOADS_DIR) + path.sep;
    if (!absolutePath.startsWith(root)) {
      return NextResponse.json({ error: 'نام فایل نامعتبر است' }, { status: 400 });
    }

    if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
      return NextResponse.json({ error: 'فایل پیدا نشد' }, { status: 404 });
    }

    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';
    const data = fs.readFileSync(absolutePath);

    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${encodeURIComponent(safeName)}"`,
        // Filenames are unique (timestamped), so files can be cached forever.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    log.error('Failed to serve upload:', error);
    return NextResponse.json({ error: 'خطا در خواندن فایل' }, { status: 500 });
  }
}
