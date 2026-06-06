import { ExtractedFrame, CategoryDefinition } from "./types";

/**
 * Extracts frames from a video file URL at regular intervals.
 * Reports progress through a callback.
 */
export function extractFramesFromVideo(
  videoUrl: string,
  frameStep: number = 8,
  onProgress: (percent: number, message: string) => void
): Promise<ExtractedFrame[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.src = videoUrl;
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    
    // Add temporary styling to make sure it can render if needed, but keep it invisible
    video.style.position = "fixed";
    video.style.top = "-9999px";
    video.style.left = "-9999px";
    video.style.width = "480px";
    video.style.height = "360px";
    document.body.appendChild(video);

    const handleCleanup = () => {
      try {
        video.remove();
      } catch (e) {
        console.error("Cleanup error:", e);
      }
    };

    video.onerror = () => {
      handleCleanup();
      reject(new Error("Failed to load video file. Please ensure it is a valid browser-supported video."));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = video.duration;
        const width = video.videoWidth || 640;
        const height = video.videoHeight || 480;
        
        // At 30 FPS estimate, each frame frame step corresponds to:
        const frameTimeInterval = 1 / 30; 
        const seekStepInSeconds = frameStep * frameTimeInterval; // Default 8 is ~0.267 seconds
        
        const extracted: ExtractedFrame[] = [];
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          handleCleanup();
          throw new Error("Could not initialize 2D canvas context.");
        }

        // Downsample slightly to keep base64 sizes small, e.g. bounding size 480 width
        const targetWidth = 480;
        const targetHeight = Math.round((height / width) * targetWidth);
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        let currentTime = 0;
        let loopIdx = 0;
        
        // Define hard limit of frames to protect API token count & memory (e.g., 20 frames)
        const frameLimitMax = 20;

        while (currentTime < duration && extracted.length < frameLimitMax) {
          video.currentTime = currentTime;
          
          // Wait for seeking to complete
          await new Promise<void>((resSeek) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              resSeek();
            };
            video.addEventListener("seeked", onSeeked);
          });

          // Draw and compress frame
          ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
          try {
            const dataUrl = canvas.toDataURL("image/jpeg", 0.75); // 0.75 quality is a great balance of size & visual clarity
            extracted.push({
              index: loopIdx,
              timestamp: currentTime,
              dataUrl,
              selected: true // By default, select all extracted frames
            });
          } catch (canvasErr) {
            console.error("Error creating frame data URL:", canvasErr);
          }

          // Report progress
          const percentage = Math.min(100, Math.round((currentTime / duration) * 100));
          onProgress(
            percentage,
            `Captured frame ${loopIdx} at ${currentTime.toFixed(2)}s (${extracted.length}/${frameLimitMax})`
          );

          currentTime += seekStepInSeconds;
          loopIdx += frameStep;
        }

        handleCleanup();
        onProgress(100, "Extraction complete");
        resolve(extracted);
      } catch (err: any) {
        handleCleanup();
        reject(err);
      }
    };
  });
}

/**
 * Format duration helpers
 */
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
}

/**
 * Default presets matching the custom pollution compliance requirements
 */
export const DEFAULT_PROMPT_GUARDRAILS = `You are an AI pollution detection analyst. I am uploading a video clip of maximum 60 seconds. Your job is to analyse this video and identify any active air pollution sources visible in it. Follow every instruction below exactly.

---

STEP 1 — FRAME SAMPLING

Internally sample the video at every 7th frame throughout its full duration. Analyse only those sampled frames. Skip all other frames.

---

STEP 2 — WHAT TO LOOK FOR IN EACH FRAME

For each sampled frame ask yourself: is an air pollution source visually present in this frame?

A source must be directly visible — smoke, dust plume, open fire, uncovered polluting material. Do not infer pollution from the location or setting alone. It must be something you can see.

If yes — identify the Category and Sub-Category from the list at the bottom of this prompt, locate it in the frame, estimate your confidence from 0 to 100%, and move to Step 3.

If no — move to the next sampled frame.

---

STEP 3 — VERIFY ACROSS TIME

Once you find a pollution source, check the video in the 1 second before and 1 second after that moment. If the source is consistently visible across that window, mark it as CONFIRMED. If it appears only in one frame and vanishes immediately, mark it as UNCONFIRMED and reduce confidence by 20%.

---

STEP 4 — IF TWO CATEGORIES FIT

If a frame could match two or more categories, pick the one with the higher confidence as PRIMARY. Note the other as SECONDARY in your output.

---

STEP 5 — OUTPUT

Produce structured detections using Category and Sub-Category with exact bounding box percentage and temporal confirmation.

---

STEP 6 — IF NOTHING IS FOUND

If you cannot find any pollution source above 30% confidence after scanning the full video, output DETECTION FAILED: No pollution source could be identified with sufficient confidence. Possible reasons: low resolution, excessive camera movement, source too distant, or no pollution present. Please try with a different clip that is closer to the source, more stable, and clearly lit.

Do not guess below 30% confidence. Do not produce a result you are not sure about.

---

BOUNDING BOX FORMAT

Express as percentage of frame size:
x_min% = left edge from left of frame
y_min% = top edge from top of frame
x_max% = right edge from left of frame
y_max% = bottom edge from top of frame

Draw the box tightly around the pollution source — not the whole scene.

Example, source in centre taking up roughly a quarter of the frame: [37%, 37%, 63%, 63%]
Example, smoke in top-right corner: [65%, 5%, 95%, 45%]

---

IMPORTANT RULES

1. Never guess. If you cannot clearly see a pollution source, say DETECTION FAILED.

2. White steam from a chimney is NOT pollution. Only flag industrial emissions that are grey, black, brown or yellow in colour.

3. General haze across the whole frame is background pollution — not a detectable source. Only flag localised point sources or clearly bounded area sources.

4. The pollution source must visually occupy at least 2% of the frame area. Distant specks do not qualify.

5. If a sampled frame is too blurry or motion-affected to read, skip it and use the next clear frame within 3 positions.

6. A construction site counts as a pollution source if any of these are visible: uncovered sand or aggregate, no perimeter hoarding, no green safety netting on exposed floors, no water sprinkler running, or dust visibly leaving the site boundary.

---

CATEGORY AND SUB-CATEGORY LIST

Use only these. Do not create new ones.

————————————————————————————

TRANSPORT — Vehicles

Dense slow-moving or stationary traffic with visible exhaust. Dark grey or black tailpipe smoke from diesel buses, trucks or autos. Or a persistent haze layer directly above a congested road. A single vehicle with no visible exhaust does not qualify.

————————————————————————————

CONSTRUCTION — Small Scale

Single residential plot construction, boundary walls, small private builds. One to three storeys. Uncovered sand, gravel or cement on open ground. Dust rising from manual mixing or digging. No perimeter hoarding or safety net. Dust visibly blowing from the plot.

CONSTRUCTION — Medium Scale

Apartments of 4 to 15 floors, offices, commercial buildings, schools. Multiple floors under construction. No green safety netting on perimeter or floor edges. Uncovered material stockpiles on site. No water suppression visible. Dust extending beyond the site.

CONSTRUCTION — Large Scale

High-rise towers of 15 or more floors, metro rail, highway or flyover construction, large road widening. Heavy machinery visible — cranes, excavators, road rollers. Large dust clouds from earthmoving. No water tankers or anti-smog guns visible across a large active area.

————————————————————————————

INDUSTRY — Small

Single small workshop, auto repair unit, kiln, foundry or fabrication unit. Thin smoke or dark fumes from a small chimney or vent. Open burning of scrap or waste at the unit. Raw material stored in the open without covering.

INDUSTRY — Medium

Medium factory, packaging plant, chemical or textile unit. Multiple buildings on one plot. Moderate smoke from one or two chimneys. Visible haze concentrated over the premises. Open raw material storage — coal, ash, scrap — without covering.

INDUSTRY — Large

Large industrial complex, power plant, cement or steel plant. Multiple chimneys. Dense or dark coloured stack emissions — grey, black or brown. Large open stockpiles of coal, fly ash or raw material. Remember: white steam from a chimney is not pollution.

————————————————————————————

BIOMASS / FUEL BURNING — Forest & Field Fire

Large uncontrolled fire in forest, scrubland or semi-forested area. Multiple fire fronts visible. Dense smoke columns. Charred earth visible showing fire spread direction.

BIOMASS / FUEL BURNING — Crop / Stubble Burning

Agricultural field with rows of stubble or dry crop residue burning. Fire follows the LINEAR PATTERN of crop rows — this is the strongest identifier. Thick white-grey smoke from a flat agricultural field. Surrounding land is clearly farmland.

BIOMASS / FUEL BURNING — Waste Burning

Fire on a roadside, open plot, landfill or vacant land. Mixed waste burning — plastic, paper, organic material — producing dark acrid smoke with a brown or black tinge. Fire at ground level. No agricultural pattern. Often near a visible garbage pile or dump.

BIOMASS / FUEL BURNING — Diesel Generators

Black or very dark grey exhaust from a stationary generator set at ground level. Smoke exits from a single narrow point — exhaust pipe or vent. Plume is concentrated and darker than ambient air. May pulse rhythmically. Generator housing may be visible nearby.

BIOMASS / FUEL BURNING — All Other Fire

Any fire that is clearly visible but does not match Forest Fire, Crop Burning, Waste Burning or Diesel Generator. Use only as a last resort when fire is present but cannot be classified more specifically.

————————————————————————————

DUST SOURCES — Barren Patch of Land

Open flat dry land with zero vegetation and no active construction or human activity but visibly generating dust. A dust haze or plume rising from the surface, especially at the windward edge. Surface is dry, loose, sandy or silty. Completely bare — no grass or green cover. Must be at least approximately 500 square metres in size.

DUST SOURCES — Roadside Dust

Dust rising from an unpaved road shoulder, dirt service lane, earthen track alongside a road, or a road under construction with exposed soil. Visible dust cloud at road level kicked up by vehicle movement on the unpaved surface. Clearly associated with a road — not open land.`;

export const PRESET_CATEGORIES = [
  "TRANSPORT",
  "CONSTRUCTION",
  "INDUSTRY",
  "BIOMASS / FUEL BURNING",
  "DUST SOURCES"
];

export const CATEGORY_MAP: Record<string, string[]> = {
  "TRANSPORT": ["Vehicles"],
  "CONSTRUCTION": ["Small Scale", "Medium Scale", "Large Scale"],
  "INDUSTRY": ["Small", "Medium", "Large"],
  "BIOMASS / FUEL BURNING": ["Forest & Field Fire", "Crop / Stubble Burning", "Waste Burning", "Diesel Generators", "All Other Fire"],
  "DUST SOURCES": ["Barren Patch of Land", "Roadside Dust"]
};

export const DEFAULT_CATEGORIES: CategoryDefinition[] = [
  {
    name: "TRANSPORT",
    subCategories: ["Vehicles"]
  },
  {
    name: "CONSTRUCTION",
    subCategories: ["Small Scale", "Medium Scale", "Large Scale"]
  },
  {
    name: "INDUSTRY",
    subCategories: ["Small", "Medium", "Large"]
  },
  {
    name: "BIOMASS / FUEL BURNING",
    subCategories: ["Forest & Field Fire", "Crop / Stubble Burning", "Waste Burning", "Diesel Generators", "All Other Fire"]
  },
  {
    name: "DUST SOURCES",
    subCategories: ["Barren Patch of Land", "Roadside Dust"]
  }
];

