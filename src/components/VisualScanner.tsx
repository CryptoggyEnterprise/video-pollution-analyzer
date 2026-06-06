import React, { useState, useEffect } from "react";
import { UploadSection } from "./UploadSection";
import { FrameGrid } from "./FrameGrid";
import { AnalysisResults } from "./AnalysisResults";
import { extractFramesFromVideo, DEFAULT_PROMPT_GUARDRAILS, DEFAULT_CATEGORIES } from "../utils";
import { ExtractedFrame, AnalysisResult, FindingFeedback, CategoryDefinition } from "../types";
import { Sliders, X, Activity, Cpu, Check, Video, Trash, Plus, Tag } from "lucide-react";
import ExifReader from "exifreader";

// Helper to extract GPS coordinates from image file
async function extractGPSFromImage(file: File): Promise<{ lat: string; lng: string } | null> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const tags = ExifReader.load(arrayBuffer);
    
    if (tags && tags.GPSLatitude && tags.GPSLongitude) {
      console.log("GPS tags found in image:", tags.GPSLatitude, tags.GPSLongitude);

      const valStringLat = tags.GPSLatitude.description ? tags.GPSLatitude.description.toString() : "";
      const valStringLng = tags.GPSLongitude.description ? tags.GPSLongitude.description.toString() : "";

      const convertDMSToDecimal = (gpsTag: any, refTag: any): number | null => {
        if (!gpsTag) return null;
        const valString = gpsTag.description ? gpsTag.description.toString() : "";
        
        // If already looks like a decimal float
        if (valString && !valString.includes("deg") && !isNaN(parseFloat(valString))) {
          const ref = refTag ? refTag.description : "";
          const sign = (ref === "S" || ref === "W") ? -1 : 1;
          return parseFloat(valString) * sign;
        }

        // Parse standard degrees minutes seconds like "37 deg 46' 29.81\" N"
        const match = valString.match(/(\d+)\s*deg\s*(\d+)'\s*([\d\.]+)"?/i);
        if (match) {
          const deg = parseFloat(match[1]);
          const min = parseFloat(match[2]);
          const sec = parseFloat(match[3]);
          const ref = refTag ? refTag.description : "";
          let dec = deg + min / 60 + sec / 3600;
          if (ref === "S" || ref === "W" || valString.includes("S") || valString.includes("W")) {
            dec = -dec;
          }
          return dec;
        }

        // Try raw value array fallback
        if (Array.isArray(gpsTag.value) && gpsTag.value.length >= 3) {
          const getValue = (val: any) => {
            if (typeof val === "object" && val !== null && "numerator" in val && "denominator" in val) {
              return val.numerator / val.denominator;
            }
            return parseFloat(val);
          };
          const deg = getValue(gpsTag.value[0]);
          const min = getValue(gpsTag.value[1]);
          const sec = getValue(gpsTag.value[2]);
          const ref = refTag ? refTag.description : "";
          let dec = deg + min / 60 + sec / 3600;
          if (ref === "S" || ref === "W") {
            dec = -dec;
          }
          return dec;
        }

        return null;
      };

      const latRef = tags.GPSLatitudeRef;
      const lngRef = tags.GPSLongitudeRef;

      const latDec = convertDMSToDecimal(tags.GPSLatitude, latRef);
      const lngDec = convertDMSToDecimal(tags.GPSLongitude, lngRef);

      if (latDec !== null && lngDec !== null) {
        return {
          lat: latDec.toFixed(6),
          lng: lngDec.toFixed(6)
        };
      }
    }
  } catch (error) {
    console.warn("Failed to extract EXIF GPS data:", error);
  }
  return null;
}

// Helper to extract GPS coordinates from any drone video clip metadata or file headers
async function extractGPSFromVideo(file: File): Promise<{ lat: string; lng: string } | null> {
  try {
    // 1. Failsafe checks: Parse coordinates from file name if encoded there
    const fileName = file.name;
    const nameRegex = /([+-]?\d{1,2}\.\d{4,12})\s*[\s,_\-]\s*([+-]?\d{1,3}\.\d{4,12})/;
    const nameMatch = nameRegex.exec(fileName);
    if (nameMatch) {
      const lat = parseFloat(nameMatch[1]);
      const lng = parseFloat(nameMatch[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        console.log("Extracted GPS from video file name:", lat, lng);
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }

    // 2. Binary text scanning for common drone metadata payloads
    const fileSize = file.size;
    const chunkLimit = Math.min(fileSize, 4 * 1024 * 1024); // Scan up to 4MB at borders
    
    const startBlob = file.slice(0, chunkLimit);
    const startBuffer = await startBlob.arrayBuffer();

    let endBuffer = new ArrayBuffer(0);
    if (fileSize > chunkLimit) {
      const endBlob = file.slice(fileSize - chunkLimit, fileSize);
      endBuffer = await endBlob.arrayBuffer();
    }

    const decoder = new TextDecoder("utf-8", { fatal: false });
    const startText = decoder.decode(new Uint8Array(startBuffer));
    const endText = decoder.decode(new Uint8Array(endBuffer));
    const combinedText = startText + "\n\n---END CHUNK---\n\n" + endText;

    // A. ISO 6709 location string format: e.g. "+37.4223-122.0841/"
    const iso6709Regex = /([+-]\d{2}\.\d{4,10})([+-]\d{3}\.\d{4,10})/g;
    let match = iso6709Regex.exec(combinedText);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        console.log("Extracted GPS from video via ISO 6709 string:", lat, lng);
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }

    // B. Explicit "latitude" and "longitude" references
    const latRegex = /(?:lat|latitude)(?:[\"\'\s:\=]+)([+-]?\d+\.\d{3,10})/i;
    const lngRegex = /(?:lng|lon|longitude)(?:[\"\'\s:\=]+)([+-]?\d+\.\d{3,10})/i;
    const latMatch = latRegex.exec(combinedText);
    const lngMatch = lngRegex.exec(combinedText);
    if (latMatch && lngMatch) {
      const lat = parseFloat(latMatch[1]);
      const lng = parseFloat(lngMatch[1]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        console.log("Extracted GPS from video via lat/lng labels:", lat, lng);
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }

    // C. GPS coordinate string tags inside subtitle tracks / DJI subtitles
    const gpsRegex = /GPS\s*(?:[\k\w\s\:\(\[\]]*)\s*([+-]?\d{1,2}\.\d{4,10})\s*,\s*([+-]?\d{1,3}\.\d{4,10})/i;
    const gpsMatch = gpsRegex.exec(combinedText);
    if (gpsMatch) {
      const lat = parseFloat(gpsMatch[1]);
      const lng = parseFloat(gpsMatch[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        console.log("Extracted GPS from video via GPS label:", lat, lng);
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }

    // D. General high-precision coordinate pair search (e.g., "37.422345, -122.084123")
    const generalCoordsRegex = /([+-]?\d{1,2}\.\d{5,10})\s*,\s*([+-]?\d{1,3}\.\d{5,10})/g;
    let genMatch;
    while ((genMatch = generalCoordsRegex.exec(combinedText)) !== null) {
      const lat = parseFloat(genMatch[1]);
      const lng = parseFloat(genMatch[2]);
      if (Math.abs(lat) >= 1.0 && Math.abs(lat) <= 90 && Math.abs(lng) >= 1.0 && Math.abs(lng) <= 180) {
        console.log("Extracted GPS from video via general precise coordinate patterns:", lat, lng);
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }
  } catch (err) {
    console.warn("Failed to extract GPS from video:", err);
  }
  return null;
}

interface VisualScannerProps {
  categories: CategoryDefinition[];
  frameStep: number;
  customPrompt: string;
  onViewCases: () => void;
}

export function VisualScanner({ categories, frameStep, customPrompt, onViewCases }: VisualScannerProps) {
  // States for Video Processing Workflow
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isPicture, setIsPicture] = useState<boolean>(false);
  const [gpsCoordinates, setGpsCoordinates] = useState<{ lat: string; lng: string } | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'extracting' | 'ready' | 'analyzing' | 'completed' | 'error'>('idle');
  const [progressPercentage, setProgressPercentage] = useState<number>(0);
  const [progressMsg, setProgressMsg] = useState<string>("");
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeFindingIndex, setActiveFindingIndex] = useState<number | null>(null);
  const [feedbacks, setFeedbacks] = useState<Record<number, FindingFeedback>>({});

  // Handle selected drone video file
  const handleFileSelect = async (file: File) => {
    const isImg = file.type.startsWith("image/");
    setIsPicture(isImg);
    setGpsCoordinates(null);

    setVideoFile(file);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setStatus("extracting");
    setErrorMessage(null);
    setProgressPercentage(0);

    if (isImg) {
      setProgressMsg("Scanning image file and extracting EXIF GPS coordinates...");
      const coords = await extractGPSFromImage(file);
      if (coords) {
        setGpsCoordinates(coords);
        console.log("Automatically extracted image GPS coordinates:", coords);
      } else {
        console.log("No GPS metadata coordinates found in this picture.");
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const imgFrame: ExtractedFrame = {
          index: 0,
          timestamp: 0,
          dataUrl,
          selected: true
        };
        setProgressPercentage(100);
        setProgressMsg("Image loading complete.");
        setFrames([imgFrame]);
        // Automatically proceed to analyze directly with this single image frame
        handleAnalyze([imgFrame]);
      };
      reader.onerror = () => {
        setErrorMessage("Could not read image file.");
        setStatus("error");
      };
      reader.readAsDataURL(file);
    } else {
      setProgressMsg("Scanning video files and extracting location metadata...");
      const coords = await extractGPSFromVideo(file);
      if (coords) {
        setGpsCoordinates(coords);
        console.log("Automatically extracted video GPS coordinates:", coords);
      } else {
        console.log("No GPS location metadata found in this video.");
      }

      setProgressMsg("Scanning video Track files...");

      extractFramesFromVideo(url, frameStep, (percent, message) => {
        setProgressPercentage(percent);
        setProgressMsg(message);
      })
        .then((extracted) => {
          setFrames(extracted);
          // Automatically proceed to analyze directly with these extracted frames!
          handleAnalyze(extracted);
        })
        .catch((err) => {
          setErrorMessage(err.message || "Decoding error: failed to extract frames.");
          setStatus("error");
        });
    }
  };

  // Toggle selection status on dynamic gallery frames before submission
  const handleToggleFrame = (index: number) => {
    setFrames((prev) =>
      prev.map((f, idx) => (idx === index ? { ...f, selected: !f.selected } : f))
    );
  };

  const handleToggleAll = (select: boolean) => {
    setFrames((prev) => prev.map((f) => ({ ...f, selected: select })));
  };

  // Trigger Gemini AI inspection via server proxy
  const handleAnalyze = async (framesToUse?: ExtractedFrame[]) => {
    setStatus("analyzing");
    setErrorMessage(null);
    try {
      const targetFrames = framesToUse || frames.filter((f) => f.selected);
      if (targetFrames.length === 0) {
        throw new Error("No inspector frames have been selected for parsing.");
      }

      // Package subset of frames to base64
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frames: targetFrames,
          prompt: customPrompt,
          categories: categories,
        }),
      });

      if (!response.ok) {
        const errObj = await response.json();
        throw new Error(errObj.error || "Compliance API inspection error occurred.");
      }

      const result: AnalysisResult = await response.json();
      setAnalysisResult(result);
      setStatus("completed");
      setActiveFindingIndex(result.findings && result.findings.length > 0 ? 0 : null);
      setFeedbacks({});
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to contact compliance intelligence pipeline.");
      setStatus("error");
    }
  };

  // Saved feedback action on finding index
  const handleSaveFeedback = (frameIndex: number, fb: FindingFeedback) => {
    setFeedbacks((prev) => ({
      ...prev,
      [frameIndex]: fb,
    }));
  };

  // Reset/Redo logic
  const handleReset = () => {
    setVideoFile(null);
    setIsPicture(false);
    setGpsCoordinates(null);
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setVideoUrl(null);
    setFrames([]);
    setAnalysisResult(null);
    setFeedbacks({});
    setActiveFindingIndex(null);
    setStatus("idle");
    setErrorMessage(null);
  };

  const handleReanalyse = () => {
    handleAnalyze(frames);
  };

  const handleViewCases = () => {
    onViewCases();
    // Soft reset to clean up current model buffer so it's fresh for next run
    handleReset();
  };

  return (
    <div className="w-full max-w-7xl mx-auto py-6 px-4 md:px-6 space-y-6">
      
      {/* ERROR SUMMARY AREA */}
      {errorMessage && status !== 'extracting' && status !== 'analyzing' && (
        <div className="bg-rose-50 border border-rose-100 dark:bg-rose-900/10 dark:border-rose-950 text-rose-800 dark:text-rose-450 p-4 rounded-xl flex items-start gap-2.5 text-xs text-left animate-fade-in">
          <div className="font-bold">Error:</div>
          <div>{errorMessage}</div>
        </div>
      )}

      {/* PIPELINE STAGES CONTENT ROUTING */}
      {(status === 'idle' || status === 'error') && (
        <div className="animate-fade-in space-y-8">
          {/* GIANT POLLUTION LOG SIGNATURE HERO BLOCK */}
          <div className="bg-zinc-90 w-full rounded-3xl p-8 md:p-12 mb-8 relative flex flex-col md:flex-row items-center justify-between overflow-hidden shadow-md text-left bg-zinc-900 text-white">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/10 text-emerald-450 border border-emerald-500/20 text-[10.5px] font-bold font-mono tracking-wider uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-450 animate-ping inline-block" />
                Active Scanner System Initialized
              </span>
              <h1 className="text-3xl md:text-5xl font-extrabold font-sans tracking-tight text-white leading-none">
                Analyze &amp; Verify <br />
                Pollution Source Signatures
              </h1>
              <p className="text-sm text-zinc-400 font-sans leading-relaxed">
                Upload a video or picture sample to immediately scan environmental criteria metrics, identify target source families, and generate active feedback logs without secondary steps.
              </p>
            </div>
            
            <div className="flex-shrink-0 bg-emerald-500/10 text-emerald-400 p-8 rounded-full border border-emerald-500/20 shadow-inner">
              <Video className="h-11 w-11 text-emerald-450 animate-pulse" />
            </div>
          </div>

          <UploadSection
            onFileSelect={handleFileSelect}
            isLoading={false}
            errorMessage={null}
          />
        </div>
      )}

      {status === 'extracting' && (
        <div className="bg-white rounded-2xl border border-zinc-150 p-12 text-center shadow-xs flex flex-col items-center justify-center space-y-5 animate-fade-in py-16">
          <div className="relative h-20 w-20 flex items-center justify-center shrink-0">
            {/* Spinning ring around the big percentage */}
            <div className="absolute inset-x-0 bottom-0 top-0 border-4 border-t-emerald-600 border-emerald-100 rounded-full animate-spin" />
            <span className="text-lg font-mono font-black text-emerald-600">{progressPercentage}%</span>
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="font-sans font-extrabold text-lg text-zinc-900">Decompressing Video Streams</h3>
            <p className="text-xs text-zinc-500 font-sans">{progressMsg}</p>
          </div>
          <p className="text-[11px] text-zinc-400 max-w-sm font-sans italic leading-relaxed">
            Parsing drone clip sequences off-screen under high-fidelity capture step parameters.
          </p>
        </div>
      )}

      {status === 'ready' && frames.length > 0 && (
        <div className="animate-fade-in space-y-4">
          <FrameGrid
            frames={frames}
            onToggleFrame={handleToggleFrame}
            onToggleAll={handleToggleAll}
            videoUrl={videoUrl || ""}
            onAnalyze={handleAnalyze}
            isAnalyzing={false}
          />
          
          <div className="flex justify-start">
            <button
              onClick={handleReset}
              type="button"
              className="text-xs text-zinc-500 hover:text-zinc-800 py-2.5 px-4 rounded-xl border border-zinc-200 hover:bg-zinc-50 dark:hover:bg-slate-800 cursor-pointer transition-colors font-medium"
            >
              Cancel &amp; Select Different Video File
            </button>
          </div>
        </div>
      )}

      {status === 'analyzing' && (
        <div className="bg-white rounded-2xl border border-zinc-150 p-12 text-center shadow-xs flex flex-col items-center justify-center space-y-6 animate-fade-in py-16">
          <div className="relative h-16 w-16 bg-emerald-50 border border-emerald-100 rounded-full flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/10 to-transparent animate-ping" />
            <Cpu className="h-6 w-6 text-emerald-650 animate-spin [animation-duration:4s]" />
          </div>
          <div className="space-y-2 text-center max-w-md">
            <h3 className="font-sans font-bold text-lg text-zinc-900">Running Compliance &amp; Vision Analysis...</h3>
            <p className="text-xs text-zinc-500 font-sans leading-relaxed">
              The processing pipeline is running a frame-by-frame compliance comparison against custom settings to verify environmental anomalies and log results.
            </p>
          </div>
        </div>
      )}

      {status === 'completed' && (
        <div className="animate-fade-in">
          <AnalysisResults
            result={analysisResult}
            frames={frames}
            isLoading={false}
            onReanalyse={handleReanalyse}
            onReset={handleReset}
            activeFindingIndex={activeFindingIndex}
            setActiveFindingIndex={setActiveFindingIndex}
            feedbacks={feedbacks}
            onSaveFeedback={handleSaveFeedback}
            onViewCases={handleViewCases}
            isPicture={isPicture}
            defaultLat={gpsCoordinates?.lat}
            defaultLng={gpsCoordinates?.lng}
            uploadedFileName={videoFile?.name}
          />
        </div>
      )}

    </div>
  );
}
