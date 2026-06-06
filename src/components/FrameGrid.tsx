import React from "react";
import { CheckSquare, Square, Eye, Film, Info } from "lucide-react";
import { ExtractedFrame } from "../types";
import { formatTime } from "../utils";

interface FrameGridProps {
  frames: ExtractedFrame[];
  onToggleFrame: (index: number) => void;
  onToggleAll: (select: boolean) => void;
  videoUrl: string;
  onAnalyze: () => void;
  isAnalyzing: boolean;
}

export function FrameGrid({
  frames,
  onToggleFrame,
  onToggleAll,
  videoUrl,
  onAnalyze,
  isAnalyzing,
}: FrameGridProps) {
  const selectedCount = frames.filter((f) => f.selected).length;

  return (
    <div id="frames-inspector" className="bg-white dark:bg-slate-900 rounded-2xl border border-zinc-100 dark:border-slate-800 p-6 shadow-sm transition-colors">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-zinc-50 dark:border-slate-800 pb-4">
        <div>
          <h3 className="font-display font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Film className="h-4 w-4 text-emerald-600" /> Extracted Inspection Frames
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-sans">
            Review timeline frames. Toggle images to include or omit from vision compliance analysis.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onToggleAll(true)}
            className="text-[11px] text-zinc-650 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-zinc-50 dark:hover:bg-slate-755 border border-zinc-200 dark:border-slate-700 cursor-pointer transition-colors"
          >
            Select All
          </button>
          <button
            onClick={() => onToggleAll(false)}
            className="text-[11px] text-zinc-650 dark:text-zinc-350 hover:text-rose-600 dark:hover:text-rose-400 font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/20 border border-zinc-200 dark:border-slate-700 cursor-pointer transition-colors"
          >
            Deselect All
          </button>
        </div>
      </div>

      {/* Video & Stats strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-zinc-150 dark:border-slate-800 bg-zinc-950 flex items-center justify-center aspect-video max-h-[260px] relative w-full">
          <video
            src={videoUrl}
            controls
            className="w-full h-full object-contain"
          />
        </div>

        <div className="bg-emerald-50/50 dark:bg-emerald-950/10 rounded-xl border border-emerald-100/50 dark:border-emerald-900/30 p-5 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider block mb-2">Extraction Summary</span>
            <div className="space-y-3">
              <div className="flex justify-between border-b border-emerald-100/40 dark:border-emerald-900/10 pb-1.5">
                <span className="text-xs text-zinc-600 dark:text-zinc-350">Total Extracted:</span>
                <span className="text-xs font-mono font-bold text-zinc-900 dark:text-white">{frames.length} frames</span>
              </div>
              <div className="flex justify-between border-b border-emerald-100/40 dark:border-emerald-900/10 pb-1.5">
                <span className="text-xs text-zinc-600 dark:text-zinc-350">Selected for Inspection:</span>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">{selectedCount} frames</span>
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-zinc-600 dark:text-zinc-350">Avg Size per Frame:</span>
                <span className="text-xs font-mono font-bold text-zinc-900 dark:text-white">~38 KB</span>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-1.5 bg-white dark:bg-slate-950 border border-emerald-100 dark:border-emerald-900/30 p-2.5 rounded-lg">
              <Info className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                To maximize speed and stay within standard sandbox limits, we automatically optimized resolution to 480px width, resulting in extremely tiny payloads (under 1MB total!).
              </p>
            </div>
          </div>

          <div className="mt-5">
            <button
              onClick={onAnalyze}
              disabled={selectedCount === 0 || isAnalyzing}
              className="w-full bg-zinc-950 dark:bg-slate-800 text-white hover:bg-zinc-805 dark:hover:bg-slate-700 disabled:bg-zinc-300 dark:disabled:bg-slate-800 disabled:text-zinc-500 dark:disabled:text-slate-550 py-2.5 px-4 rounded-xl font-display font-medium text-xs transition-colors flex items-center justify-center gap-1.5 hover:scale-[1.01] shadow-md shadow-zinc-900/10 cursor-pointer"
            >
              Analyze {selectedCount} Selected Frame{selectedCount !== 1 ? 's' : ''}
            </button>
          </div>
        </div>
      </div>

      {/* Frame Gallery */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
        {frames.map((frame, idx) => (
          <div
            key={frame.index}
            onClick={() => onToggleFrame(idx)}
            className={`group relative rounded-lg overflow-hidden border cursor-pointer aspect-video transition-all p-0.5 duration-200 ${
              frame.selected
                ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm"
                : "border-zinc-200 dark:border-slate-800 bg-white dark:bg-slate-950 opacity-60 hover:opacity-100 hover:border-zinc-300 dark:hover:border-slate-700"
            }`}
          >
            {/* Image */}
            <img
              src={frame.dataUrl}
              alt={`Frame ${frame.index}`}
              className="w-full h-full object-cover rounded-md"
              referrerPolicy="no-referrer"
            />

            {/* Checkbox badge */}
            <div className="absolute top-1.5 left-1.5 z-10">
              {frame.selected ? (
                <div className="bg-emerald-600 border border-emerald-500 text-white p-0.5 rounded shadow">
                  <CheckSquare className="h-3.5 w-3.5" />
                </div>
              ) : (
                <div className="bg-zinc-900/60 border border-white/20 text-white p-0.5 rounded shadow group-hover:bg-zinc-900/85">
                  <Square className="h-3.5 w-3.5" />
                </div>
              )}
            </div>

            {/* Timestamp Badge */}
            <div className="absolute bottom-1.5 right-1.5 bg-zinc-950/70 border border-white/10 text-white px-1.5 py-0.5 rounded font-mono text-[9px] shadow">
              {formatTime(frame.timestamp)}
            </div>

            {/* Hover overlay indices */}
            <div className="absolute inset-0 bg-transparent hover:bg-zinc-950/10 rounded-md transition-colors flex items-center justify-center">
              <Eye className="h-4 w-4 text-white opacity-0 group-hover:opacity-100 drop-shadow duration-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
