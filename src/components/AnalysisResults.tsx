import React, { useState, useEffect, useMemo } from "react";
// @ts-ignore
import gifshot from "gifshot";
import { 
  AlertTriangle, 
  CheckCircle, 
  Play, 
  Pause, 
  MapPin, 
  Hash, 
  Layers, 
  Tag, 
  ShieldAlert, 
  ArrowRight, 
  Save, 
  Compass, 
  RefreshCw, 
  Info,
  Check,
  Plus
} from "lucide-react";
import { AnalysisResult, ExtractedFrame, FindingFeedback } from "../types";
import { formatTime } from "../utils";

interface AnalysisResultsProps {
  result: AnalysisResult | null;
  frames: ExtractedFrame[];
  isLoading: boolean;
  onReanalyse: () => void;
  onReset: () => void;
  activeFindingIndex: number | null;
  setActiveFindingIndex: (idx: number | null) => void;
  feedbacks: Record<number, FindingFeedback>;
  onSaveFeedback: (frameIndex: number, fb: FindingFeedback) => void;
  onViewCases: () => void;
  isPicture?: boolean;
  defaultLat?: string;
  defaultLng?: string;
  uploadedFileName?: string;
}

export function AnalysisResults({
  result,
  frames,
  isLoading,
  onReanalyse,
  onReset,
  activeFindingIndex,
  setActiveFindingIndex,
  feedbacks,
  onSaveFeedback,
  onViewCases,
  isPicture = false,
  defaultLat = "",
  defaultLng = "",
  uploadedFileName = "",
}: AnalysisResultsProps) {
  // Generate stable / unique Case ID for the scan session
  const [caseId] = useState(() => `CASE-${Math.floor(100000 + Math.random() * 900000).toString(36).toUpperCase()}`);

  // Manual input state variables
  const [latVal, setLatVal] = useState<string>(defaultLat || "");
  const [lngVal, setLngVal] = useState<string>(defaultLng || "");
  const [addressVal, setAddressVal] = useState<string>("");
  const [activeSeverity, setActiveSeverity] = useState<"Low" | "Medium" | "High">("Medium");

  // Sync with default lat/lng when they auto-extract
  useEffect(() => {
    if (defaultLat) setLatVal(defaultLat);
    if (defaultLng) setLngVal(defaultLng);
  }, [defaultLat, defaultLng]);

  // Save database states
  const [saving, setSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [savedCaseId, setSavedCaseId] = useState<string>("");

  const pollutionDetected = result ? result.pollutionDetected : false;
  const findings = result ? result.findings : [];
  const primaryFinding = findings && findings.length > 0 ? findings[0] : null;

  // Initialize state based on detection details
  useEffect(() => {
    if (primaryFinding) {
      setActiveSeverity(primaryFinding.severity || "Medium");
    }
  }, [primaryFinding]);

  // Handle GPS coordinate read
  const handleUseCurrentGPS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatVal(position.coords.latitude.toFixed(6));
          setLngVal(position.coords.longitude.toFixed(6));
        },
        (err) => {
          alert("Could not retrieve GPS coordinate lock. Please select manually or enter values.");
        }
      );
    } else {
      alert("Geolocation coordinates not supported by browser environment.");
    }
  };

  // Filter 10-second window before & after finding timestamp
  const targetTimestamp = primaryFinding ? primaryFinding.timestampSec : 0;
  const playbackFrames = useMemo(() => {
    if (!frames || frames.length === 0) return [];
    if (!primaryFinding) return frames; // fallback to all frames
    const start = Math.max(0, targetTimestamp - 10);
    const end = targetTimestamp + 10;
    const filtered = frames.filter(f => f.timestamp >= start && f.timestamp <= end);
    return filtered.length > 0 ? filtered : frames;
  }, [frames, targetTimestamp, primaryFinding]);

  // Video/GIF Playback States
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Animate playback frames at ~280ms interval when active
  useEffect(() => {
    let timerId: any;
    if (isPlaying && playbackFrames.length > 1) {
      timerId = setInterval(() => {
        setPlaybackIndex((prev) => (prev + 1) % playbackFrames.length);
      }, 280);
    }
    return () => {
      if (timerId) clearInterval(timerId);
    };
  }, [isPlaying, playbackFrames.length]);

  // Reset to display exact finding frame when paused
  useEffect(() => {
    if (!isPlaying && primaryFinding) {
      const idx = playbackFrames.findIndex(f => f.index === primaryFinding.frameIndex);
      if (idx !== -1) {
        setPlaybackIndex(idx);
      } else {
        setPlaybackIndex(0);
      }
    }
  }, [isPlaying, playbackFrames, primaryFinding]);

  // Primary visual properties
  const displayedCategory = primaryFinding ? primaryFinding.category : "None";
  const displayedSubCategory = primaryFinding ? (primaryFinding.subCategory || primaryFinding.tag) : "None";
  const displayedDescription = primaryFinding 
    ? primaryFinding.explanation 
    : "No unauthorized emissions, heavy industrial smoke, stubble burning fires, or fugitive dust anomalies identified across current video timeline analysis.";

  // DB Sync Routine
  const handleSaveCaseToDatabase = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const savePayload: any = {
        id: caseId,
        location: {
          lat: parseFloat(latVal) || 0,
          lng: parseFloat(lngVal) || 0
        },
        address: addressVal,
        severity: activeSeverity,
        category: displayedCategory,
        subCategory: displayedSubCategory,
        comments: [displayedDescription],
        analysisResult: result,
        videoName: uploadedFileName || (isPicture ? "drone_photo.jpg" : "drone_captured_compliance.mp4"),
        uploadDate: new Date().toISOString(),
        videoGifUrl: isPicture ? (frames[0]?.dataUrl || "") : ""
      };

      // Generate visual GIF thumbnail for videos only
      if (frames && frames.length > 0 && !isPicture) {
        const imgSources = frames.map(f => f.dataUrl);
        const selectedImages = imgSources.slice(0, 10);
        
        gifshot.createGIF({
          images: selectedImages,
          gifWidth: 240,
          gifHeight: 135,
          interval: 0.5,
          numFrames: selectedImages.length
        }, async (obj: any) => {
          if (!obj.error) {
            savePayload.videoGifUrl = obj.image;
          }
          
          const response = await fetch("/api/cases", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(savePayload)
          });

          if (response.ok) {
            const savedCase = await response.json();
            setSavedCaseId(savedCase.id);
            setSaveSuccess(true);
          } else {
            alert("Error saving case to database.");
          }
          setSaving(false);
        });
      } else {
        const response = await fetch("/api/cases", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(savePayload)
        });

        if (response.ok) {
          const savedCase = await response.json();
          setSavedCaseId(savedCase.id);
          setSaveSuccess(true);
        } else {
          alert("Error saving case to database.");
        }
        setSaving(false);
      }
    } catch (err) {
      console.error(err);
      alert("Error contacting database.");
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div id="results-loading-state" className="bg-white dark:bg-slate-900 rounded-2xl border border-zinc-150 dark:border-slate-800 p-12 shadow-xs flex flex-col items-center justify-center min-h-[300px] transition-colors">
        <div className="relative flex items-center justify-center mb-6">
          <div className="animate-spin rounded-full h-14 w-14 border-4 border-emerald-100 dark:border-emerald-900 border-t-emerald-600"></div>
          <AlertTriangle className="absolute h-5 w-5 text-amber-500 animate-pulse" />
        </div>
        <h4 className="font-sans font-bold text-zinc-900 dark:text-zinc-100 text-lg mb-1.5">Running Compliance &amp; Vision Analysis...</h4>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md text-center leading-relaxed">
          The processing pipeline is running a frame-by-frame compliance comparison against custom settings to verify environmental anomalies and log results.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-fade-in text-left">
      
      {/* ACTION HEADER ROW WITH RE-ANALYZE & NEW SCAN BUTTONS IN TOP RIGHT */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 dark:border-slate-800 pb-5 gap-4">
        <div className="space-y-1">
          <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 font-mono">
            Assessment Results Archive
          </span>
          <h2 className="text-2xl font-black text-zinc-900 dark:text-zinc-50 tracking-tight">
            Field Compliance Inspection report
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onReanalyse}
            type="button"
            className="bg-white dark:bg-slate-805 hover:bg-zinc-50 dark:hover:bg-slate-750 text-zinc-800 dark:text-zinc-100 border border-zinc-250 dark:border-slate-700 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-95"
            title="Re-run compliance AI algorithms"
          >
            <RefreshCw className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-450 animate-hover-spin" />
            <span>Re-Analyse</span>
          </button>
          <button
            onClick={onReset}
            type="button"
            className="bg-zinc-900 hover:bg-zinc-850 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-95"
            title="Start fresh compliance inspect sequence"
          >
            <span>New Scan</span>
          </button>
        </div>
      </div>

      {/* CORE OUTCOME BOARD GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: CRITERIA METADATA GRID, DESCRIPTION, AND DATABASE SYNCING (Case Record) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* HEADER SCREEN & BASIC CLASSIFICATION DATA */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-zinc-200 dark:border-slate-800 shadow-xs space-y-4 transition-colors">
            
            {/* 1) Header Show the Result with Mark */}
            <div className="flex items-center gap-3.5 pb-2">
              {pollutionDetected ? (
                <>
                  <span className="h-7 w-7 bg-red-650 rounded-full flex items-center justify-center text-white font-extrabold text-sm shrink-0 animate-pulse shadow-md border border-red-500">
                    !
                  </span>
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-mono tracking-widest font-black text-red-500">
                      Warning - Action Required
                    </span>
                    <h1 className="text-2xl font-bold font-sans text-red-700 dark:text-rose-400 tracking-tight leading-none">
                      Pollution Sources Detected
                    </h1>
                  </div>
                </>
              ) : (
                <>
                  <span className="h-7 w-7 bg-emerald-600 rounded-full flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-sm">
                    ✓
                  </span>
                  <div className="space-y-0.5">
                    <span className="text-[9px] uppercase font-mono tracking-widest font-black text-emerald-600">
                      System Status Normal
                    </span>
                    <h1 className="text-2xl font-bold font-sans text-emerald-700 dark:text-emerald-400 tracking-tight leading-none">
                      Nothing Detected
                    </h1>
                  </div>
                </>
              )}
            </div>

            {/* 2) Category and Sub-category line below Result */}
            <div className="border-t border-zinc-150 dark:border-slate-800 pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <div className="flex items-center gap-2 bg-zinc-50 dark:bg-slate-950 border border-zinc-200 dark:border-slate-800 rounded-xl px-3 py-2">
                <Layers className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Category:</span>
                <span className="font-extrabold text-zinc-950 dark:text-white font-sans">
                  {displayedCategory}
                </span>
              </div>

              <div className="flex items-center gap-2 bg-zinc-50 dark:bg-slate-950 border border-zinc-200 dark:border-slate-800 rounded-xl px-3 py-2">
                <Tag className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Sub-category:</span>
                <span className="font-extrabold text-zinc-950 dark:text-white font-sans">
                  {displayedSubCategory}
                </span>
              </div>
            </div>

            {/* 3) Description text: 2-3 lines max */}
            <div className="bg-zinc-50 dark:bg-slate-950 border-l-4 border-zinc-300 dark:border-slate-700 p-4 rounded-r-xl">
              <span className="block text-[10px] uppercase font-mono tracking-wider font-extrabold text-zinc-400 dark:text-zinc-500 mb-1">
                Visual Inspection Summary Narrative
              </span>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans italic line-clamp-3">
                "{displayedDescription}"
              </p>
            </div>
          </div>

          {/* ICONISED COMPLIANCE ELEMENTS PARAMETERS BLOCK */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-zinc-200 dark:border-slate-800 shadow-xs space-y-4 transition-colors">
            <h3 className="font-sans font-bold text-zinc-900 dark:text-zinc-150 text-sm flex items-center gap-2 border-b pb-3 border-zinc-150 dark:border-slate-800">
              <Info className="h-4 w-4 text-emerald-600" />
              <span>Inspection Parameters &amp; Details</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Parameter: Result */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className={`p-2 rounded-xl border shrink-0 ${
                  pollutionDetected ? "bg-red-50 border-red-100 text-red-650 dark:bg-rose-950/25 dark:border-rose-900/30 dark:text-rose-400" : "bg-emerald-50 border-emerald-100 text-emerald-650 dark:bg-emerald-950/25 dark:border-emerald-900/30 dark:text-emerald-400"
                }`}>
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Result
                  </span>
                  <span className={`text-xs font-bold font-sans truncate block ${
                    pollutionDetected ? "text-red-650 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"
                  }`}>
                    {pollutionDetected ? "Violation Flagged" : "Compliant Grid"}
                  </span>
                </div>
              </div>

              {/* Parameter: Category */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-sky-50 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/30 text-sky-650 dark:text-sky-400 rounded-xl shrink-0">
                  <Layers className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Category
                  </span>
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 font-sans truncate block">
                    {displayedCategory}
                  </span>
                </div>
              </div>

              {/* Parameter: Subcategory */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 text-indigo-650 dark:text-indigo-400 rounded-xl shrink-0">
                  <Tag className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Subcategory
                  </span>
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 font-sans truncate block">
                    {displayedSubCategory}
                  </span>
                </div>
              </div>

              {/* Parameter: Case ID */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 text-amber-605 dark:text-amber-400 rounded-xl shrink-0">
                  <Hash className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Case ID (Unique)
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-755 dark:text-amber-350 truncate block select-all">
                    {caseId}
                  </span>
                </div>
              </div>

              {/* Parameter: Latitude */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider flex items-center justify-between">
                    <span>Latitude (WGS 84)</span>
                    <button
                      type="button"
                      onClick={handleUseCurrentGPS}
                      className="text-[9px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                      title="Read browser Geolocation sensors"
                    >
                      Detect
                    </button>
                  </span>
                  <input
                    type="text"
                    value={latVal}
                    onChange={(e) => setLatVal(e.target.value)}
                    placeholder="Empty (fill manually)..."
                    className="w-full bg-transparent border-b border-transparent focus:border-zinc-350 dark:focus:border-slate-705 text-xs font-bold text-zinc-900 dark:text-white font-mono outline-none py-0.5 transition-colors"
                  />
                </div>
              </div>

              {/* Parameter: Longitude */}
              <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
                  <MapPin className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider flex items-center justify-between">
                    <span>Longitude (WGS 84)</span>
                    <button
                      type="button"
                      onClick={handleUseCurrentGPS}
                      className="text-[9px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
                      title="Read browser Geolocation sensors"
                    >
                      Detect
                    </button>
                  </span>
                  <input
                    type="text"
                    value={lngVal}
                    onChange={(e) => setLngVal(e.target.value)}
                    placeholder="Empty (fill manually)..."
                    className="w-full bg-transparent border-b border-transparent focus:border-zinc-350 dark:focus:border-slate-705 text-xs font-bold text-zinc-900 dark:text-white font-mono outline-none py-0.5 transition-colors"
                  />
                </div>
              </div>

              {/* Parameter: Address (takes dual columns width) */}
              <div className="md:col-span-2 flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-purple-50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/30 text-purple-650 dark:text-purple-400 rounded-xl shrink-0">
                  <Compass className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Regional Site Address
                  </span>
                  <input
                    type="text"
                    value={addressVal}
                    onChange={(e) => setAddressVal(e.target.value)}
                    placeholder="Street/Region empty. Please tap to enter manually..."
                    className="w-full bg-transparent border-b border-transparent focus:border-zinc-350 dark:focus:border-slate-705 text-xs font-bold text-zinc-900 dark:text-white font-sans outline-none py-0.5 transition-colors"
                  />
                </div>
              </div>

              {/* Parameter: Severity */}
              <div className="md:col-span-2 flex items-start gap-3 p-4 bg-zinc-50 dark:bg-slate-950 rounded-2xl border border-zinc-200/80 dark:border-slate-805/40">
                <div className="p-2 bg-orange-50 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/30 text-orange-655 dark:text-orange-400 rounded-xl shrink-0">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 text-left flex-1 min-w-0">
                  <span className="block text-[10px] font-extrabold uppercase text-zinc-400 dark:text-zinc-500 font-mono tracking-wider">
                    Severity Tier Setting
                  </span>
                  <select 
                    value={activeSeverity} 
                    onChange={e => setActiveSeverity(e.target.value as any)}
                    className="bg-transparent text-xs font-bold text-zinc-900 dark:text-white font-sans outline-none cursor-pointer py-0.5 border-b border-transparent focus:border-zinc-350 dark:focus:border-slate-705"
                  >
                    <option value="Low" className="dark:bg-slate-900 text-zinc-800 dark:text-white">Low Severity - Minimal hazard footprint</option>
                    <option value="Medium" className="dark:bg-slate-900 text-zinc-800 dark:text-white">Medium Severity - Visible emission leakage</option>
                    <option value="High" className="dark:bg-slate-900 text-zinc-800 dark:text-white">High Severity - Absolute Compliance Violations</option>
                  </select>
                </div>
              </div>
            </div>

            {/* INTEGRATED PERSIST PANEL IN PRIMARY CARD BASE */}
            <div className="border-t border-zinc-150 dark:border-slate-800 pt-5 text-right animate-fade-in">
              {saveSuccess ? (
                <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-150 dark:border-emerald-900/45 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 text-left">
                  <div>
                    <h4 className="text-xs font-extrabold text-emerald-800 dark:text-emerald-400">SUCCESS: CASE RECORD LOGGED</h4>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400/80 mt-0.5">
                      The coordinates, customized street address parameters, and visual frame parameters have been successfully registered under Index Case ID: <span className="font-mono font-bold">{savedCaseId}</span>
                    </p>
                  </div>
                  <button
                    onClick={onViewCases}
                    type="button"
                    className="bg-emerald-600 text-white text-[11px] font-bold px-4 py-2 border border-emerald-600 rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-3xs cursor-pointer"
                  >
                    <span>Inspect Case Vault</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-550 text-left max-w-md leading-normal font-sans">
                    Verify information inputs, then lock and index this event logs into the Regional Case Database archive for future audits.
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveCaseToDatabase}
                    disabled={saving}
                    className="bg-zinc-950 dark:bg-emerald-600 hover:bg-zinc-850 dark:hover:bg-emerald-700 text-white text-xs px-5 py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50 inline-flex shadow-sm"
                  >
                    {saving ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving Case...</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Case Record</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: INTERACTIVE VIDEO TEMPORAL LOOP PLAYER */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-zinc-200 dark:border-slate-800 rounded-3xl p-5 shadow-xs space-y-4 transition-colors">
          <div className="text-left space-y-1">
            <span className="text-[10px] uppercase font-mono tracking-wider font-extrabold text-emerald-600 block">
              Incident Visual Evidence
            </span>
            <h3 className="font-sans font-extrabold text-zinc-900 dark:text-zinc-50 text-sm">
              {isPicture ? "High Definition Captured Image" : "Temporal Witness Window (+/- 10s)"}
            </h3>
            <p className="text-[10.5px] text-zinc-400 dark:text-zinc-550 leading-normal">
              {isPicture
                ? "Original high-definition photograph uploaded for compliance review."
                : "Plays back-and-forth drone camera frames surrounding the exact timeline of interest."}
            </p>
          </div>

          {playbackFrames && playbackFrames.length > 0 ? (
            <div className="space-y-3">
              {/* Eye-catching camera-viewfinder monitor frame */}
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-805 shadow-inner group cursor-pointer"
                onClick={() => {
                  if (!isPicture) setIsPlaying(!isPlaying);
                }}
              >
                {/* Visual grid viewfinder markings */}
                <div className="absolute inset-0 border border-dashed border-white/10 pointer-events-none z-10" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1 bg-black/60 px-1.5 py-0.5 rounded text-[8.5px] font-mono font-medium text-red-500 tracking-wider pointer-events-none z-10">
                  <span className={`w-1.5 h-1.5 bg-red-650 rounded-full ${isPlaying && !isPicture ? 'animate-ping' : ''}`} />
                  <span>{isPicture ? "REC STILL" : "REC PLAY"}</span>
                </div>

                <img
                  src={isPicture ? frames[0]?.dataUrl : playbackFrames[playbackIndex]?.dataUrl}
                  alt="Drone Witness Feed Loop"
                  className="w-full h-full object-cover select-none"
                  referrerPolicy="no-referrer"
                />

                {/* Big central blur play button (only for video) */}
                {!isPicture && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/35 transition-colors">
                    <button
                      type="button"
                      className="h-14 w-14 bg-white/15 backdrop-blur-md rounded-full border border-white/30 flex items-center justify-center text-white scale-100 hover:scale-110 active:scale-95 transition-all duration-200 focus:outline-none shadow-lg shadow-black/20"
                      aria-label={isPlaying ? "Pause scene stream" : "Play scene stream"}
                    >
                      {isPlaying ? (
                        <Pause className="h-6 w-6 text-white fill-white" />
                      ) : (
                        <Play className="h-6 w-6 text-white fill-white translate-x-0.5" />
                      )}
                    </button>
                  </div>
                )}

                {/* Frame count label */}
                {!isPicture && (
                  <div className="absolute bottom-2.5 right-2.5 bg-black/60 text-white font-mono text-[8px] px-2 py-0.5 rounded pointer-events-none tracking-widest text-zinc-400 z-10">
                    FRAME {playbackIndex + 1} / {playbackFrames.length}
                  </div>
                )}
              </div>

              {/* Player footer context widgets */}
              <div className="flex items-center justify-between text-xs bg-zinc-50 dark:bg-slate-950 border border-zinc-150 dark:border-slate-805 p-3 rounded-2xl">
                {isPicture ? (
                  <>
                    <div className="flex items-center gap-1.5 font-sans font-bold text-zinc-800 dark:text-zinc-200">
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500">File Type:</span>
                      <span>📸 Photograph</span>
                    </div>
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-zinc-220 dark:border-slate-800 px-2.5 py-1 rounded-xl text-[10px] font-medium text-zinc-500 dark:text-zinc-400 font-mono">
                      <span>Target:</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold font-sans">Static Proof</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 font-sans font-bold text-zinc-800 dark:text-zinc-200">
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500">Timestamp:</span>
                      <span>⏰ {formatTime(playbackFrames[playbackIndex]?.timestamp || 0)}s</span>
                    </div>
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-zinc-220 dark:border-slate-800 px-2.5 py-1 rounded-xl text-[10px] font-medium text-zinc-500 dark:text-zinc-400 font-mono">
                      <span>Loop:</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold font-sans">
                        {isPlaying ? "Active" : "Paused"}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="aspect-video bg-zinc-100 dark:bg-slate-950 rounded-2xl flex flex-col items-center justify-center border border-zinc-200 dark:border-slate-800 border-dashed text-zinc-400 p-4">
              <AlertTriangle className="h-8 w-8 text-zinc-300 dark:text-zinc-600 mb-2.5" />
              <p className="text-[11px] font-bold text-zinc-550 dark:text-zinc-500">Frames unavailable for compilation.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
