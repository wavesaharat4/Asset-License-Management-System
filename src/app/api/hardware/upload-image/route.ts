import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { saveUploadedAssetImage } from "@/lib/storage";

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file" },
        { status: 400 }
      );
    }

    const saved = await saveUploadedAssetImage(file);
    return NextResponse.json(
      {
        imageUrl: `/api/hardware/image/${saved.storageKey}`,
        storageKey: saved.storageKey,
        mimeType: saved.mimeType,
        fileSize: saved.fileSize,
      },
      { status: 201 }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to upload image";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
