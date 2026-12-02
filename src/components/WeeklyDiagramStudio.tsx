"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Eraser,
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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [penColor, setPenColor] = useState("#111827");
  const [penWidth, setPenWidth] = useState(2.5);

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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Week {week.weekNumber} Sketch &amp; Diagram
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            {cloudinaryConfigured
              ? "Sketch directly below or attach a diagram image for this week."
              : "Draw a technical sketch for this week and export it as a PNG."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cloudinaryConfigured && showStudio && (
            <div className="inline-flex rounded-[9px] bg-[var(--color-input-bg)] p-0.5">
              <button
                type="button"
                onClick={() => setMode("sketchpad")}
                className={`inline-flex items-center gap-1.5 min-h-[32px] rounded-[7px] px-3 py-1 text-xs font-medium transition-all duration-150 ${
                  mode === "sketchpad"
                    ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <PenTool className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Sketchpad</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("upload")}
                className={`inline-flex items-center gap-1.5 min-h-[32px] rounded-[7px] px-3 py-1 text-xs font-medium transition-all duration-150 ${
                  mode === "upload"
                    ? "bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Upload</span>
              </button>
            </div>
          )}

          {week.diagramUrl && (
            <>
              <button
                type="button"
                onClick={() => setShowStudio((prev) => !prev)}
                className="min-h-[34px] rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-input-bg)] transition-colors duration-150"
              >
                {showStudio ? "View Saved Diagram" : "Replace"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteDiagram}
                className="inline-flex items-center gap-1 min-h-[34px] rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-danger-text)] hover:bg-[var(--color-danger-bg)] disabled:opacity-60 transition-colors duration-150"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Remove</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-danger-text)]"
        >
          {error}
        </div>
      )}

      {statusNotice && (
        <div
          aria-live="polite"
          className="rounded-lg border border-[var(--color-success-border)] bg-[var(--color-success-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-success-text)]"
        >
          {statusNotice}
        </div>
      )}

      {/* Existing Saved Diagram View */}
      {week.diagramUrl && !showStudio && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
            <span>
              {week.diagramSource === "sketchpad"
                ? "Sketchpad drawing"
                : "Attached image"}
            </span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={week.diagramUrl}
            alt={`Week ${week.weekNumber} SIWES diagram`}
            className="max-h-[340px] w-full object-contain rounded-lg border border-[var(--color-border)] bg-white"
          />
        </div>
      )}

      {/* Diagram Creation Workspace */}
      {showStudio && (
        <div className="space-y-3">
          {mode === "sketchpad" || !cloudinaryConfigured ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] px-2 py-1">
                    {[
                      { label: "Black ink", value: "#111827" },
                      { label: "Blue ink", value: "#0071e3" },
                      { label: "Red ink", value: "#dc2626" },
                    ].map((swatch) => {
                      const active = penColor === swatch.value;
                      return (
                        <button
                          key={swatch.value}
                          type="button"
                          aria-label={swatch.label}
                          aria-pressed={active}
                          onClick={() => setPenColor(swatch.value)}
                          className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                            active
                              ? "ring-2 ring-offset-1 ring-[var(--color-text-primary)] scale-105"
                              : "opacity-75 hover:opacity-100"
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full block"
                            style={{ backgroundColor: swatch.value }}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <select
                    aria-label="Pen thickness"
                    value={penWidth}
                    onChange={(e) => setPenWidth(Number(e.target.value))}
                    className="min-h-[36px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-primary)]"
                  >
                    <option value={2}>Thin line</option>
                    <option value={3.5}>Medium line</option>
                    <option value={6}>Bold line</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 min-h-[34px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-input-bg)] disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    disabled={strokes.length === 0}
                    className="inline-flex items-center gap-1 min-h-[34px] rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-input-bg)] disabled:opacity-40"
                  >
                    <Eraser className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={900}
                height={420}
                aria-label={`Week ${week.weekNumber} sketchpad`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-56 sm:h-72 rounded-xl border border-[var(--color-border-strong)] bg-white cursor-crosshair touch-none shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadLocalSketch}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] rounded-[10px] px-4 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    cloudinaryConfigured
                      ? "border border-[var(--color-border-strong)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:bg-[var(--color-input-bg)]"
                      : "bg-[var(--color-text-primary)] text-white hover:bg-[#333336]"
                  }`}
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Download PNG</span>
                </button>

                {cloudinaryConfigured && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveSketch}
                    className="inline-flex items-center gap-1.5 min-h-[38px] rounded-[10px] bg-[var(--color-primary)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50 transition-colors duration-150"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Sketch to Week {week.weekNumber}</span>
                    )}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label
                htmlFor={`diagram-upload-w${week.weekNumber}`}
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-7 text-center cursor-pointer hover:border-[var(--color-primary)] transition-colors duration-150"
              >
                <Upload
                  className="h-5 w-5 text-[var(--color-text-muted)] mb-2"
                  strokeWidth={1.75}
                />
                <span className="text-xs font-medium text-[var(--color-text-primary)]">
                  Select a PNG, JPEG, or WebP diagram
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
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
                    <span>
                      Ready: {uploadMeta.width}×{uploadMeta.height}px ·{" "}
                      <strong className="text-[var(--color-success-text)]">
                        {formatBytes(uploadMeta.compressedSize)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => uploadDiagramFile(compressedFile, "upload")}
                      className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[10px] bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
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
                    alt="Diagram preview"
                    className="max-h-52 w-full object-contain rounded-lg border border-[var(--color-border)] bg-white"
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
