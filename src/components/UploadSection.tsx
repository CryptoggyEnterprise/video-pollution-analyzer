import React, { useRef, useState } from "react";
import { Upload, FileVideo, AlertCircle, Clock, FileImage } from "lucide-react";

interface UploadSectionProps {
  onFileSelect: (file: File) => void;
  isLoading: boolean;
  errorMessage: string | null;
}

export function UploadSection({ onFileSelect, isLoading, errorMessage }: UploadSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const processFile = (file: File) => {
    // Validate MIME type
    if (file.type.startsWith("image/")) {
      setValidationError(null);
      onFileSelect(file);
      return;
    }

    if (!file.type.startsWith("video/")) {
      setValidationError("Uploaded file must be a valid video clip or image file (MP4, WebM, MOV, JPEG, PNG, etc.)");
      return;
    }

    setValidationError(null);

    // Read metadata of video to check length
    const tempVideo = document.createElement("video");
    tempVideo.src = URL.createObjectURL(file);
    tempVideo.onloadedmetadata = () => {
      URL.revokeObjectURL(tempVideo.src);
      if (tempVideo.duration > 61) { // 1 second buffer for decimals
        setValidationError(`Video is too long (${Math.round(tempVideo.duration)}s). Maximum duration allowed is 1 minute (60 seconds).`);
        return;
      }
      onFileSelect(file);
    };
    tempVideo.onerror = () => {
      URL.revokeObjectURL(tempVideo.src);
      onFileSelect(file); // fallback to parent logic in case metadata reading fails
    };
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div id="upload-container" className="bg-white dark:bg-slate-900 rounded-2xl border border-zinc-100 dark:border-slate-800 p-8 shadow-sm transition-colors">
      <div className="max-w-2xl mx-auto">
        <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-105 mb-2">Upload Sample Record</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6 font-sans">
          Upload an environmental compliance drone video (max 1 minute) or high-resolution photograph.
        </p>

        <div
          id="drop-zone"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative group cursor-pointer border-2 border-dashed rounded-xl p-12 transition-all duration-250 flex flex-col items-center justify-center ${
            isDragActive
              ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20"
              : "border-zinc-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-zinc-50/50 dark:hover:bg-slate-850/30"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*"
            onChange={handleChange}
            className="hidden"
            disabled={isLoading}
          />

          <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 p-4 rounded-full border border-emerald-100 dark:border-emerald-900/30 group-hover:scale-110 transition-transform duration-250 mb-4">
            <Upload className="h-6 w-6" />
          </div>

          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-250 text-center mb-1">
            Drag &amp; drop media here, or <span className="text-emerald-600 dark:text-emerald-450 underline">browse computer</span>
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center">
            Supports MP4, WebM, MOV, JPG, JPEG, PNG, WEBP files
          </p>

          <div className="mt-6 flex items-center justify-center gap-6 text-zinc-500 dark:text-zinc-450 border-t border-zinc-100 dark:border-slate-800 pt-6 w-full max-w-sm">
            <div className="flex items-center gap-1.5 text-xs">
              <Clock className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
              <span>Videos max 60s</span>
            </div>
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-200 dark:bg-slate-800"></div>
            <div className="flex items-center gap-1.5 text-xs">
              <FileImage className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
              <span>Full EXIF geolocation extraction</span>
            </div>
          </div>
        </div>

        {(validationError || errorMessage) && (
          <div id="upload-error" className="mt-4 flex items-start gap-2 bg-rose-50 border border-rose-100 text-rose-700 px-4 py-3 rounded-xl text-xs animate-fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Upload failed: </span>
              {validationError || errorMessage}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
