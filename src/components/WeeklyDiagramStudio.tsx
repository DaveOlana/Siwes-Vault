"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eraser,
  Image as ImageIcon,
  Loader2,
  PenTool,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { compressImageForDiagram } from "@/lib/image-compression";
import type { SerializedWeek } from "@/lib/placement-service";

interface WeeklyDiagramStudioProps {
  week: SerializedWeek;
  cloudinaryConfigured: boolean;
  onWeekUpdated: (updatedWeek: SerializedWeek) => void;
}

interface Stroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function WeeklyDiagramStudio({
  week,
  cloudinaryConfigured,
  onWeekUpdated,
}: WeeklyDiagramStudioProps) {
  const [mode, setMode] = useState<"sketchpad" | "upload">("sketchpad");
  const [showStudio, setShowStudio] = useState(!week.diagramUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Sketchpad state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [penColor, setPenColor] = useState("#111827");
  const [penWidth, setPenWidth] = useState(2.5);

  // Upload state
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [uploadMeta, setUploadMeta] = useState<{
    originalSize: number;
    compressedSize: number;
    width: number;
    height: number;
    previewUrl: string;
  } | null>(null);

  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = uploadMeta?.previewUrl ?? null;
  }, [uploadMeta]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const redrawCanvas = useCallback((list: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  useEffect(() => {
    if (showStudio && mode === "sketchpad") {
      redrawCanvas(strokes);
    }
  }, [showStudio, mode, strokes, redrawCanvas]);

  function getCanvasPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = getCanvasPoint(e);
    const nextStroke: Stroke = {
      color: penColor,
      width: penWidth,
      points: [point],
    };
    activeStrokeRef.current = nextStroke;
    redrawCanvas([...strokes, nextStroke]);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeStrokeRef.current) return;
    const point = getCanvasPoint(e);
    activeStrokeRef.current.points.push(point);
    redrawCanvas([...strokes, activeStrokeRef.current]);
  }

  function handlePointerUp() {
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setStrokes((prev) => [...prev, finished]);
  }

  function handleUndo() {
    setStrokes((prev) => prev.slice(0, -1));
  }

  function handleClearCanvas() {
    activeStrokeRef.current = null;
    setStrokes([]);
  }

  function handleDownloadLocalSketch() {
    const canvas = canvasRef.current;
    if (!canvas || strokes.length === 0) {
      setError("Draw a diagram before downloading.");
      return;
    }
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `siwes-week-${week.weekNumber}-sketch.png`;
    link.click();
  }

  async function uploadDiagramFile(
    file: File,
    diagramSource: "upload" | "sketchpad"
  ) {
    setBusy(true);
    setError(null);
    setStatusNotice(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("diagramSource", diagramSource);

      const res = await fetch(`/api/weeks/${week.weekNumber}/diagram`, {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        week?: SerializedWeek;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.week) {
        setError(data.error ?? "Could not upload diagram.");
        setBusy(false);
        return;
      }

      onWeekUpdated(data.week);
      setShowStudio(false);
      setStatusNotice("Weekly diagram saved.");
    } catch {
      setError("Network error while uploading diagram.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSketch() {
    const canvas = canvasRef.current;
    if (!canvas || strokes.length === 0) {
      setError("Draw a sketch before saving.");
      return;
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) {
      setError("Could not export your sketch.");
      return;
    }

    const file = new File([blob], `week-${week.weekNumber}-sketch.png`, {
      type: "image/png",
    });
    await uploadDiagramFile(file, "sketchpad");
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setError(null);
    setStatusNotice(null);

    const compressed = await compressImageForDiagram(selected);
    if (!compressed.ok) {
      setError(compressed.error);
      setCompressedFile(null);
      setUploadMeta(null);
      return;
    }

    setUploadMeta((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        originalSize: compressed.originalSize,
        compressedSize: compressed.compressedSize,
        width: compressed.width,
        height: compressed.height,
        previewUrl: URL.createObjectURL(compressed.file),
      };
    });
    setCompressedFile(compressed.file);
  }

  async function handleDeleteDiagram() {
    setBusy(true);
    setError(null);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/weeks/${week.weekNumber}/diagram`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        week?: SerializedWeek;
        error?: string;
      };

      if (!res.ok || !data.week) {
        setError(data.error ?? "Could not delete diagram.");
        setBusy(false);
        return;
      }

      onWeekUpdated(data.week);
      setStrokes([]);
      setShowStudio(true);
      setStatusNotice("Weekly diagram deleted.");
    } catch {
      setError("Network error while deleting diagram.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-slate-200 text-[#0071e3]">
            <ImageIcon className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Week {week.weekNumber} Diagram Studio
            </h3>
            <p className="text-xs text-slate-500">
              Draw a sketch or upload a photo (compressed to max 2 MB, 1600px).
            </p>
          </div>
        </div>

        {week.diagramUrl && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowStudio((prev) => !prev)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              {showStudio ? "View Saved Diagram" : "Replace Diagram"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteDiagram}
              className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>

      {!cloudinaryConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">
              Cloud image upload is waiting for Cloudinary keys in <code>.env</code>.
            </p>
            <p className="mt-0.5 text-amber-800">
              Add <code>CLOUDINARY_CLOUD_NAME</code>, <code>CLOUDINARY_API_KEY</code>, and{" "}
              <code>CLOUDINARY_API_SECRET</code> to upload diagrams. You can still draw on the sketchpad and download PNG files locally.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {statusNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
          {statusNotice}
        </div>
      )}

      {/* Existing Saved Diagram View */}
      {week.diagramUrl && !showStudio && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Source:{" "}
              <strong className="text-slate-700">
                {week.diagramSource === "sketchpad"
                  ? "Sketchpad Drawing"
                  : "Uploaded Image"}
              </strong>
            </span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={week.diagramUrl}
            alt={`Week ${week.weekNumber} SIWES diagram`}
            className="max-h-[340px] w-full object-contain rounded-xl border border-slate-100 bg-white"
          />
        </div>
      )}

      {/* Diagram Creation Studio */}
      {showStudio && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("sketchpad")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                mode === "sketchpad"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>Draw Sketch</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("upload")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                mode === "upload"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Image</span>
            </button>
          </div>

          {mode === "sketchpad" ? (
            <div className="space-y-3">
              {/* Sketchpad Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: "Black", value: "#111827" },
                    { label: "Blue", value: "#0071e3" },
                    { label: "Red", value: "#dc2626" },
                  ].map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => setPenColor(swatch.value)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        penColor === swatch.value
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {swatch.label}
                    </button>
                  ))}

                  <select
                    aria-label="Pen thickness"
                    value={penWidth}
                    onChange={(e) => setPenWidth(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                  >
                    <option value={2}>Thin Pen</option>
                    <option value={3.5}>Medium Pen</option>
                    <option value={6}>Thick Pen</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={900}
                height={420}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-56 sm:h-72 rounded-xl border border-slate-200 bg-white cursor-crosshair touch-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleDownloadLocalSketch}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  disabled={busy || !cloudinaryConfigured}
                  onClick={handleSaveSketch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-4 py-2 text-xs font-medium text-white hover:bg-[#0062c4] disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <span>Save Sketch to Week {week.weekNumber}</span>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label
                htmlFor={`diagram-upload-w${week.weekNumber}`}
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center cursor-pointer hover:border-[#0071e3] transition"
              >
                <Upload className="h-5 w-5 text-slate-400 mb-2" />
                <span className="text-xs font-medium text-slate-700">
                  Choose a PNG, JPEG, or WebP image
                </span>
                <span className="mt-1 text-[11px] text-slate-400">
                  Resized automatically to max 1600px and compressed under 2 MB
                </span>
                <input
                  id={`diagram-upload-w${week.weekNumber}`}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
              </label>

              {uploadMeta && compressedFile && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                      Ready: {uploadMeta.width}×{uploadMeta.height}px ·{" "}
                      {formatBytes(uploadMeta.originalSize)} →{" "}
                      <strong className="text-emerald-700">
                        {formatBytes(uploadMeta.compressedSize)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={busy || !cloudinaryConfigured}
                      onClick={() => uploadDiagramFile(compressedFile, "upload")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0062c4] disabled:opacity-50"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <span>Upload Diagram</span>
                      )}
                    </button>
                  </div>

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={uploadMeta.previewUrl}
                    alt="Compressed diagram preview"
                    className="max-h-52 w-full object-contain rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
