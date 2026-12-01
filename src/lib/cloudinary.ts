import { createHash } from "crypto";

export interface CloudinaryConfigOk {
  configured: true;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryConfigMissing {
  configured: false;
  missingKeys: string[];
}

export type CloudinaryConfigStatus =
  | CloudinaryConfigOk
  | CloudinaryConfigMissing;

const REQUIRED_KEYS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
] as const;

export function getCloudinaryConfig(
  env: Record<string, string | undefined> = process.env
): CloudinaryConfigStatus {
  const missingKeys: string[] = [];
  for (const key of REQUIRED_KEYS) {
    const val = env[key]?.trim();
    if (!val || val.startsWith("your-")) {
      missingKeys.push(key);
    }
  }

  if (missingKeys.length > 0) {
    return { configured: false, missingKeys };
  }

  return {
    configured: true,
    cloudName: env.CLOUDINARY_CLOUD_NAME!.trim(),
    apiKey: env.CLOUDINARY_API_KEY!.trim(),
    apiSecret: env.CLOUDINARY_API_SECRET!.trim(),
  };
}

/**
 * Generate a Cloudinary SHA-1 request signature from sorted non-empty parameters.
 */
export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");
}

export interface UploadDiagramResult {
  ok: true;
  url: string;
  publicId: string;
}

export interface UploadDiagramFailure {
  ok: false;
  status: number;
  code: string;
  error: string;
  missingKeys?: string[];
}

export async function uploadDiagramToCloudinary(options: {
  buffer: Buffer;
  mimeType: string;
  userId: string;
  weekNumber: number;
}): Promise<UploadDiagramResult | UploadDiagramFailure> {
  const config = getCloudinaryConfig();
  if (!config.configured) {
    return {
      ok: false,
      status: 503,
      code: "CLOUDINARY_NOT_CONFIGURED",
      missingKeys: config.missingKeys,
      error:
        "Image storage is not configured yet. Add your Cloudinary keys to .env to upload diagrams.",
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `siwes-vault/${options.userId}/week-${options.weekNumber}`;
  const signature = signCloudinaryParams(
    { folder, timestamp },
    config.apiSecret
  );

  const ext =
    options.mimeType === "image/jpeg"
      ? "jpg"
      : options.mimeType === "image/webp"
        ? "webp"
        : "png";

  const form = new FormData();
  const blob = new Blob([new Uint8Array(options.buffer)], {
    type: options.mimeType,
  });
  form.append("file", blob, `week-${options.weekNumber}-diagram.${ext}`);
  form.append("api_key", config.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`;

  try {
    const res = await fetch(endpoint, { method: "POST", body: form });
    const data = (await res.json().catch(() => ({}))) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    };

    if (!res.ok || !data.secure_url || !data.public_id) {
      return {
        ok: false,
        status: 502,
        code: "CLOUDINARY_UPLOAD_FAILED",
        error:
          data.error?.message ??
          "Could not upload the diagram to Cloudinary. Check your keys and try again.",
      };
    }

    return {
      ok: true,
      url: data.secure_url,
      publicId: data.public_id,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      code: "CLOUDINARY_NETWORK_ERROR",
      error:
        "Network error while uploading the diagram. Check your connection and try again.",
    };
  }
}

export async function deleteCloudinaryAsset(
  publicId: string
): Promise<{ deleted: boolean; error?: string }> {
  const trimmed = publicId.trim();
  if (!trimmed) return { deleted: false };

  const config = getCloudinaryConfig();
  if (!config.configured) {
    return { deleted: false, error: "Cloudinary keys are not configured." };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    { public_id: trimmed, timestamp },
    config.apiSecret
  );

  const body = new URLSearchParams({
    public_id: trimmed,
    api_key: config.apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const data = (await res.json().catch(() => ({}))) as { result?: string };
    return { deleted: res.ok && (data.result === "ok" || data.result === "not found") };
  } catch (err) {
    return {
      deleted: false,
      error: err instanceof Error ? err.message : "Delete failed",
    };
  }
}
