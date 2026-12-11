import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readStoredAssetImage } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { filename } = await context.params;
    const { buffer, mimeType } = await readStoredAssetImage(filename);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }
}
