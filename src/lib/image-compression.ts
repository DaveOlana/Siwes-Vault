import {
  ALLOWED_DIAGRAM_MIME_TYPES,
  MAX_DIAGRAM_BYTES,
  MAX_DIAGRAM_DIMENSION_PX,
  type DiagramMimeType,
} from "./validators";

export type ImageCompressionResult =
  | {
      ok: true;
      file: File;
      originalSize: number;
      compressedSize: number;
      width: number;
      height: number;
    }
  | { ok: false; error: string };

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file."));
    };
    img.src = objectUrl;
  });
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_DIAGRAM_DIMENSION_PX
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * Resize and compress a user-selected image on the client to <= 2 MB and <= 1600px max dimension.
 */
export async function compressImageForDiagram(
  file: File
): Promise<ImageCompressionResult> {
  if (!ALLOWED_DIAGRAM_MIME_TYPES.includes(file.type as DiagramMimeType)) {
    return {
      ok: false,
      error: "Select a PNG, JPEG, or WebP image file.",
    };
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(file);
  } catch {
    return {
      ok: false,
      error: "Could not open this image. Try another file.",
    };
  }

  const target = computeScaledDimensions(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    MAX_DIAGRAM_DIMENSION_PX
  );

  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { ok: false, error: "Canvas is not available in this browser." };
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(img, 0, 0, target.width, target.height);

  // Keep PNG if already <= 2 MB; otherwise step down quality with JPEG/WebP.
  const candidateFormats: Array<{ mime: DiagramMimeType; qualities: number[] }> =
    file.type === "image/png"
      ? [
          { mime: "image/png", qualities: [1] },
          { mime: "image/webp", qualities: [0.88, 0.76, 0.64, 0.5] },
          { mime: "image/jpeg", qualities: [0.85, 0.72, 0.6, 0.48] },
        ]
      : [
          {
            mime: file.type === "image/webp" ? "image/webp" : "image/jpeg",
            qualities: [0.88, 0.76, 0.64, 0.5],
          },
          { mime: "image/jpeg", qualities: [0.7, 0.55, 0.42] },
        ];

  for (const format of candidateFormats) {
    for (const quality of format.qualities) {
      const blob = await canvasToBlob(canvas, format.mime, quality);
      if (blob && blob.size <= MAX_DIAGRAM_BYTES) {
        const ext =
          format.mime === "image/png"
            ? "png"
            : format.mime === "image/webp"
              ? "webp"
              : "jpg";
        const baseName = file.name.replace(/\.[^.]+$/, "") || "diagram";
        const compressedFile = new File([blob], `${baseName}.${ext}`, {
          type: format.mime,
        });

        return {
          ok: true,
          file: compressedFile,
          originalSize: file.size,
          compressedSize: compressedFile.size,
          width: target.width,
          height: target.height,
        };
      }
    }
  }

  return {
    ok: false,
    error: "This image stays above 2 MB after compression. Choose a smaller image.",
  };
}
