import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import fs from "fs/promises";

dotenv.config();

const CASES_FILE = path.join(process.cwd(), "cases.json");

async function readCases(): Promise<any[]> {
  try {
    const data = await fs.readFile(CASES_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

async function writeCases(cases: any[]): Promise<void> {
  await fs.writeFile(CASES_FILE, JSON.stringify(cases, null, 2), "utf-8");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Support large base64 image sequence payloads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Initialize Backend AI Client with lazy loading
  let aiClient: GoogleGenAI | null = null;
  function getAiClient(): GoogleGenAI {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("API Key is not defined in environment variables. Please configure the integration key in Settings > Secrets.");
      }
      aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return aiClient;
  }

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Geocode proxy using Google Maps Geocoding API
  app.get("/api/geocode", async (req, res) => {
    try {
      const { lat, lng } = req.query;
      if (!lat || !lng) {
        return res.status(400).json({ error: "Latitude and longitude query parameters are required." });
      }

      const apiKey = process.env.GOOGLE_MAPS_PLATFORM_KEY;
      if (!apiKey || apiKey === "YOUR_GOOGLE_MAPS_KEY" || apiKey.trim() === "") {
        // Safe mock reverse-geocoding fallback when no API key is specified so user has seamless local trial
        const numLat = parseFloat(lat as string);
        const numLng = parseFloat(lng as string);
        
        let mockAddress = `Environmental Inspection Zone, Sector Coordinates: [${numLat.toFixed(4)}, ${numLng.toFixed(4)}]`;
        if (numLat > 37.41 && numLat < 37.43 && numLng < -122.07 && numLng > -122.10) {
          mockAddress = "Googleplex, 1600 Amphitheatre Pkwy, Mountain View, CA 94043, United States";
        } else if (numLat > 40.70 && numLat < 40.80 && numLng < -73.90 && numLng > -74.05) {
          mockAddress = "Compliance Block, Manhattan, New York, NY 10007, United States";
        } else if (numLat > 34.00 && numLat < 34.10 && numLng < -118.20 && numLng > -118.35) {
          mockAddress = "Clean Air Monitoring Grid, Downtown Los Angeles, CA 90012, United States";
        }
        return res.json({ address: mockAddress, note: "Loaded via fallback geocoder (please configure GOOGLE_MAPS_PLATFORM_KEY for real live reverse lookup)" });
      }

      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
      const response = await fetch(url);
      const data = await response.json();

      if (data.status === "OK" && data.results && data.results.length > 0) {
        res.json({ address: data.results[0].formatted_address });
      } else {
        res.status(400).json({ status: data.status, error_message: data.error_message || "No address resolved." });
      }
    } catch (err: any) {
      console.error("Geocoding proxy error:", err);
      res.status(500).json({ error: err.message || "Failed to contact reverse-geocoding API." });
    }
  });

  // Main endpoint to analyze extracted video frames
  app.post("/api/analyze", async (req, res) => {
    try {
      const { frames, prompt, categories } = req.body;

      if (!frames || !Array.isArray(frames) || frames.length === 0) {
        return res.status(400).json({ error: "No video frames provided for analysis." });
      }

      const activePrompt = prompt || "Identify any pollution source in these frames.";
      const ai = getAiClient();

      // Formulate image parts for input to GenAI
      const imageParts = frames.map((frame: { dataUrl: string; index: number; timestamp: number }) => {
        let base64Data = frame.dataUrl;
        if (base64Data.includes(";base64,")) {
          base64Data = base64Data.split(";base64,")[1];
        }
        return {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Data
          }
        };
      });

      // Construct dynamic selection criteria using the categories list passed from UI
      let selectionSchemeText = "";
      if (categories && Array.isArray(categories) && categories.length > 0) {
        selectionSchemeText = categories.map((cat, index) => {
          const subs = Array.isArray(cat.subCategories) ? cat.subCategories.map((s: string) => `"${s}"`).join(", ") : "";
          return `${index + 1}. Category: "${cat.name}"\n   Sub-categories: ${subs || "none"}`;
        }).join("\n");
      } else {
        selectionSchemeText = `1. TRANSPORT
   - Sub-category: "Vehicles"
2. CONSTRUCTION
   - Sub-category: "Small Scale", "Medium Scale", "Large Scale"
3. INDUSTRY
   - Sub-category: "Small", "Medium", "Large"
4. BIOMASS / FUEL BURNING
   - Sub-category: "Forest & Field Fire", "Crop / Stubble Burning", "Waste Burning", "Diesel Generators", "All Other Fire"
5. DUST SOURCES
   - Sub-category: "Barren Patch of Land", "Roadside Dust"`;
      }

      const categoryListStr = categories && Array.isArray(categories) 
        ? categories.map((c: any) => c.name).join(", ") 
        : "TRANSPORT, CONSTRUCTION, INDUSTRY, BIOMASS / FUEL BURNING, DUST SOURCES";

      // Request structured vision analysis using gemini-3.5-flash
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          {
            text: `You are an expert environmental compliance inspector and digital drone surveillance visual assistant.
Your task is to analyze the sequence of video frames provided as images to detect, isolate, and tag any visible source of pollution matching the strict selection scheme below.

GUARDRAILS, CRITERIA AND STEPS TO ENFORCE (Use this to decide what constitutes pollution):
"${activePrompt}"

STRICT SELECTION SCHEME:
You MUST categorize any detected pollution exactly into one of the following primary categories and subcategories:

${selectionSchemeText}

INSPECT SPECIFICS:
1. Examine each frame carefully. Check for dust sources, especially a 'Barren Patch of Land' (open, flat, dry terrain with zero vegetation/ground cover).
2. BARREN LAND RISK RULE: If a "Barren Patch of Land" (naked dry soil/dirt/earth) of significant or sizeable area is visible, you MUST detect and tag it under Category: "DUST SOURCES" and Subcategory: "Barren Patch of Land". You must do this EVEN IF you do not see active dust plumes, haze, or airborne dust clouds rising from it with real eyes at that exact moment.
3. For these barren land cases where no active airborne plume is seen, set "severity" exactly to "Low", set a corresponding "confidence" score, and explain in your "explanation" that while active dust is not currently aloft, the dry un-vegetated land represents a major prospective source of fugitive dust risk that requires proactive vegetative ground cover or treatment.
4. For all other categories (transport, industry, construction, fuel burning), a source must be directly visible — smoke, fire, waste burning, emissions, generator haze, etc. Do not infer them from location setting alone.
5. If no pollution sources (including sizeable barren land patches or active emissions) are visible, you can set "pollutionDetected" = false.
6. Evaluate the severity ("Low", "Medium", "High") with factual justification and provide clear rationale based on these visual specifics.`
          },
          ...imageParts
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              pollutionDetected: {
                type: Type.BOOLEAN,
                description: "True if any pollution source is visible, false if all frames are clean."
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    frameIndex: {
                      type: Type.INTEGER,
                      description: "The frame index/number where visual indicator is present."
                    },
                    timestampSec: {
                      type: Type.NUMBER,
                      description: "The corresponding timestamp in seconds."
                    },
                    category: {
                      type: Type.STRING,
                      description: `Must be exactly: ${categoryListStr}`
                    },
                    subCategory: {
                      type: Type.STRING,
                      description: "Must be exactly the sub-category matching the category from the categories list."
                    },
                    tag: {
                      type: Type.STRING,
                      description: "Short descriptive label (e.g., 'Vehicles', 'Waste Burning', etc.)"
                    },
                    severity: {
                      type: Type.STRING,
                      description: "Must be: Low, Medium, or High."
                    },
                    explanation: {
                      type: Type.STRING,
                      description: "Brief factual summary of visual evidence."
                    },
                    confidence: {
                      type: Type.NUMBER,
                      description: "Your confidence level in the rating from 0.0 to 1.0."
                    }
                  },
                  required: ["frameIndex", "category", "subCategory", "tag", "severity", "explanation"]
                }
              },
              overallSummary: {
                type: Type.STRING,
                description: "Environmental status summary of the analyzed frames."
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING
                },
                description: "Recommended next steps to stop, report, or remediate."
              }
            },
            required: ["pollutionDetected", "findings", "overallSummary", "recommendations"]
          }
        }
      });

      const responseText = response.text || "{}";
      const resultObj = JSON.parse(responseText.trim());

      res.json(resultObj);
    } catch (error: any) {
      console.error("Frame Analysis Error:", error);
      res.status(500).json({ error: error.message || "An error occurred during frame inspection." });
    }
  });

  // REST API endpoints for environmental Cases database
  app.get("/api/cases", async (req, res) => {
    try {
      const cases = await readCases();
      res.json(cases);
    } catch (err: any) {
      res.status(500).json({ error: "Failed to retrieve cases." });
    }
  });

  app.post("/api/cases", async (req, res) => {
    try {
      const { 
        id,
        videoGifUrl, 
        location, 
        uploadDate, 
        category, 
        subCategory, 
        comments, 
        analysisResult,
        feedbacks,
        videoName,
        address,
        severity
      } = req.body;

      // Validate required inputs
      if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
        return res.status(400).json({ error: "A valid location (latitude and longitude) is required." });
      }

      const cases = await readCases();
      
      // Use client-passed ID if provided, otherwise generate a unique Case ID: CASE-XXXX
      let caseId = id;
      if (!caseId) {
        let isUnique = false;
        while (!isUnique) {
          const randNum = Math.floor(1000 + Math.random() * 9000); // 1000 - 9999
          caseId = `CASE-${randNum}`;
          isUnique = !cases.some(c => c.id === caseId);
        }
      }

      const newCase = {
        id: caseId,
        videoGifUrl: videoGifUrl || "",
        location,
        address: address || "",
        severity: severity || "Medium",
        uploadDate: uploadDate || new Date().toISOString(),
        category: category || "Unknown",
        subCategory: subCategory || "Unknown",
        comments: comments || [],
        analysisResult: analysisResult || null,
        feedbacks: feedbacks || {},
        videoName: videoName || "drone_clip.mp4"
      };

      cases.unshift(newCase); // prepending newest files
      await writeCases(cases);

      res.status(201).json(newCase);
    } catch (err: any) {
      console.error("Failed to save case:", err);
      res.status(500).json({ error: err.message || "Failed to save case." });
    }
  });

  app.delete("/api/cases/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const cases = await readCases();
      const initialLength = cases.length;
      const filtered = cases.filter(c => c.id !== id);

      if (filtered.length === initialLength) {
        return res.status(404).json({ error: "Case not found." });
      }

      await writeCases(filtered);
      res.json({ success: true, message: `Case ${id} deleted successfully.` });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to delete case." });
    }
  });

  app.put("/api/cases/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { 
        location, 
        category, 
        subCategory, 
        comments, 
        uploadDate,
        analysisResult,
        address,
        severity
      } = req.body;

      const cases = await readCases();
      const caseIndex = cases.findIndex(c => c.id === id);

      if (caseIndex === -1) {
        return res.status(404).json({ error: "Case not found." });
      }

      // Update case attributes
      if (location && typeof location.lat === 'number' && typeof location.lng === 'number') {
        cases[caseIndex].location = location;
      }
      if (category) {
        cases[caseIndex].category = category;
      }
      if (subCategory !== undefined) {
        cases[caseIndex].subCategory = subCategory;
      }
      if (req.body.status !== undefined) {
        cases[caseIndex].status = req.body.status;
      }
      if (comments) {
        cases[caseIndex].comments = comments;
      }
      if (uploadDate) {
        cases[caseIndex].uploadDate = uploadDate;
      }
      if (address !== undefined) {
        cases[caseIndex].address = address;
      }
      if (severity !== undefined) {
        cases[caseIndex].severity = severity;
      }
      if (analysisResult) {
        cases[caseIndex].analysisResult = {
          ...cases[caseIndex].analysisResult,
          ...analysisResult
        };
      }

      await writeCases(cases);
      res.json(cases[caseIndex]);
    } catch (err: any) {
      console.error("Failed to update case:", err);
      res.status(500).json({ error: "Failed to update case." });
    }
  });


  // Serve static assets in production, otherwise Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
