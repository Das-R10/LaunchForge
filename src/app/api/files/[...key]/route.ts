import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import {
  getSupabasePublicUrl,
  resolveLocalStoragePath,
} from "@/lib/storage/adapter";

function mimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".mp4":
      return "video/mp4";
    case ".mp3":
      return "audio/mpeg";
    case ".wav":
      return "audio/wav";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const storageKey = key.join("/");
    const filePath = resolveLocalStoragePath(storageKey);

    const stat = await fsp.stat(filePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      const sbUrl = getSupabasePublicUrl(storageKey);
      if (sbUrl) {
        return NextResponse.redirect(sbUrl, 307);
      }
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const mimeType = mimeFromExt(filePath);
    const totalSize = stat.size;
    const rangeHeader = req.headers.get("range");
    const isDownload = new URL(req.url).searchParams.get("download") === "1";

    const baseHeaders: Record<string, string> = {
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=3600",
    };
    if (isDownload) {
      baseHeaders["Content-Disposition"] = `attachment; filename="${path.basename(filePath)}"`;
    }

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? parseInt(match[2], 10) : totalSize - 1;
        if (start >= totalSize || end >= totalSize || start > end) {
          return new NextResponse(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${totalSize}` },
          });
        }
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(filePath, { start, end });
        let closed = false;
        const readable = new ReadableStream({
          start(controller) {
            stream.on("data", (chunk) => {
              if (!closed) {
                try {
                  controller.enqueue(chunk);
                } catch {
                  closed = true;
                  stream.destroy();
                }
              }
            });
            stream.on("end", () => {
              if (!closed) {
                closed = true;
                try {
                  controller.close();
                } catch {
                  // ignore already closed
                }
              }
            });
            stream.on("error", (err) => {
              if (!closed) {
                closed = true;
                try {
                  controller.error(err);
                } catch {
                  // ignore already closed
                }
              }
            });
          },
          cancel() {
            closed = true;
            stream.destroy();
          },
        });
        return new NextResponse(readable, {
          status: 206,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${start}-${end}/${totalSize}`,
            "Content-Length": String(chunkSize),
          },
        });
      }
    }

    const buffer = await fsp.readFile(filePath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(totalSize),
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }
}
