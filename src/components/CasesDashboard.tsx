import React, { useState, useEffect } from "react";
import L from "leaflet";
import { CaseRecord, CategoryDefinition } from "../types";
import { 
  Database, 
  MapPin, 
  Calendar, 
  Trash2, 
  RefreshCw,
  Edit, 
  Save, 
  X, 
  Filter, 
  Sliders, 
  Clock, 
  ShieldAlert, 
  Compass, 
  Terminal,
  Play,
  Sparkles,
  Search,
  CheckCircle2,
  AlertTriangle,
  FolderLock,
  Workflow,
  CheckCircle,
  AlertCircle,
  Sun,
  Moon,
  Check
} from "lucide-react";

const isCaseImage = (record: any) => {
  if (!record?.videoName) return false;
  const name = record.videoName.toLowerCase();
  return name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png") || name.endsWith(".webp") || (record.videoGifUrl && !record.videoGifUrl.includes(".gif") && record.videoGifUrl.startsWith("data:image/"));
};

// Predefined high-contrast default seed database with Open/Closed statuses
const SEED_CASES: CaseRecord[] = [
  {
    id: "CASE-4892",
    videoGifUrl: "https://media.giphy.com/media/Vek38vSnPpN5vE99b1/giphy.gif?cid=ecf05e47&rid=giphy.gif",
    location: { lat: 28.6253, lng: 77.3724 },
    uploadDate: "2026-05-26T08:12:00.000Z",
    category: "CONSTRUCTION",
    subCategory: "Transit Dust Pollution",
    videoName: "drone_highway_scan_20260526.mp4",
    status: "OPEN",
    comments: [
      "Fugitive dust plume emanating from unmitigated truck cargo bed carrying dry topsoil.",
      "High speed transit wind causing secondary sweeping emission patterns.",
      "Opacity exceedance determined in sector 4 corridor."
    ],
    analysisResult: {
      pollutionDetected: true,
      overallSummary: "Visual drone analysis verified fugitive dust emissions originating from an uncovered dump truck bed transit along the sector highway.",
      recommendations: [
        "Issue strict transport tarpaulin mitigation enforcement warning.",
        "Increase ground inspection patrols along Sector 4 highway corridors.",
        "Apply wet dust suppression on secondary bypass lanes."
      ],
      findings: []
    }
  },
  {
    id: "CASE-5821",
    videoGifUrl: "https://media.giphy.com/media/l46Cgctdy5C2yv6Zq/giphy.gif?cid=ecf05e47&rid=giphy.gif",
    location: { lat: 28.7164, lng: 77.3101 },
    uploadDate: "2026-05-26T11:21:00.000Z",
    category: "BIOMASS",
    subCategory: "Agricultural Stubble Burn",
    videoName: "harbor_port_docks_0526.mp4",
    status: "OPEN",
    comments: [
      "Biomass stubble fire detected emitting thick dark black plumes near farm block C.",
      "No active misting or dust cover active during high volume stubble discharge.",
      "PM10 particulate dispersion recorded extending 150m downwind."
    ],
    analysisResult: {
      pollutionDetected: true,
      overallSummary: "High volume dry bulk stubble residues discharging fine particulate matter under 18 knot wind drafts near regional perimeter.",
      recommendations: [
        "Enforce real-time stubble moisture sensors.",
        "Deploy automated high-pressure spray cannons during agricultural processing phases.",
        "Install high wind fence barriers along southern boundary."
      ],
      findings: []
    }
  },
  {
    id: "CASE-1290",
    videoGifUrl: "https://media.giphy.com/media/62T5mCO0O0WqY/giphy.gif?cid=ecf05e47&rid=giphy.gif",
    location: { lat: 28.6442, lng: 77.2228 },
    uploadDate: "2026-05-26T10:15:00.000Z",
    category: "INDUSTRIAL",
    subCategory: "Mineral Carbon Dispersion",
    videoName: "rural_fumes_thermal_0525.mp4",
    status: "CLOSED",
    comments: [
      "Fugitive industrial residue combustion registered on refinery outskirts during evening drone patrol sweep.",
      "Thermal infrared imaging registered core fire point temperatures exceeding 420°C.",
      "Heavy visual smog dispersion drifting towards residential sector 9."
    ],
    analysisResult: {
      pollutionDetected: true,
      overallSummary: "Fugitive residue combustion registered on factory perimeter.",
      recommendations: [
        "Map location coordinates to regional farming permit database.",
        "Notify factory smoke containment officers.",
        "Promote organic mulching alternatives rather than open incineration."
      ],
      findings: []
    }
  },
  {
    id: "CASE-9021",
    videoGifUrl: "https://media.giphy.com/media/Vek38vSnPpN5vE99b1/giphy.gif?cid=ecf05e47&rid=giphy.gif",
    location: { lat: 28.6139, lng: 77.2090 },
    uploadDate: "2026-05-25T14:45:00.000Z",
    category: "TRAFFIC",
    subCategory: "Diesel Soot Plumes",
    videoName: "highway_crossing_south.mp4",
    status: "CLOSED",
    comments: [
      "Diesel soot emission recorded during peak hour drone transit scan.",
      "Localized AQI particulate peak exceeding state compliance guidelines."
    ],
    analysisResult: {
      pollutionDetected: true,
      overallSummary: "Combustion particulate plumes tracked on highway crossing under high ambient heat.",
      recommendations: [
        "Issue vehicle smog warning flag.",
        "Audit heavy traffic congestion lanes."
      ],
      findings: []
    }
  }
];

// Helper to determine severity visual properties
function getSeverityForCase(c: CaseRecord): { label: "HIGH" | "MEDIUM" | "LOW"; bgClass: string; borderClass: string; textClass: string } {
  let storedSev: "HIGH" | "MEDIUM" | "LOW" = "MEDIUM";
  if (c.severity) {
    const s = c.severity.toUpperCase();
    if (s === "HIGH") storedSev = "HIGH";
    else if (s === "MEDIUM") storedSev = "MEDIUM";
    else if (s === "LOW") storedSev = "LOW";
  } else {
    // Fallback heuristic based on category
    const cat = c.category.toUpperCase();
    if (cat === "BIOMASS" || cat.includes("BIOMASS")) {
      storedSev = "HIGH";
    } else if (cat === "CONSTRUCTION" || cat === "INDUSTRIAL") {
      storedSev = "MEDIUM";
    } else {
      storedSev = "LOW";
    }
  }

  if (storedSev === "HIGH") {
    return { label: "HIGH", bgClass: "bg-red-50 text-red-700 border-red-200", borderClass: "border-red-200", textClass: "text-red-700 font-bold" };
  }
  if (storedSev === "MEDIUM") {
    return { label: "MEDIUM", bgClass: "bg-amber-50 text-amber-700 border-amber-200", borderClass: "border-amber-200", textClass: "text-amber-700 font-bold" };
  }
  return { label: "LOW", bgClass: "bg-blue-50 text-blue-700 border-blue-200", borderClass: "border-blue-200", textClass: "text-blue-700 font-bold" };
}

// Helper to reverse map/lookup beautiful addresses based on coordinates
function getAddressFromCoordinates(lat: number, lng: number): string {
  const latR = Math.round(lat * 100) / 100;
  const lngR = Math.round(lng * 100) / 100;

  if (latR === 28.63 && lngR === 77.37) {
    return "National Highway 24, Sector 62, Noida, Uttar Pradesh 201301";
  }
  if (latR === 28.72 && lngR === 77.31) {
    return "Loni Wazirabad Road, Sonia Vihar, Ghaziabad Corridor, Uttar Pradesh 201102";
  }
  if (latR === 28.64 && lngR === 77.22) {
    return "Connaught Circle, Near Connaught Place, New Delhi, Delhi 110001";
  }
  if (latR === 28.61 && lngR === 77.21) {
    return "Rajpath Area, Central Secretariat, New Delhi, Delhi 110011";
  }

  // Fallback calculation for custom coordinates
  return `District Road, Block ${Math.floor(lat * 10) % 15 + 1}, National Capital Region (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`;
}

export function CasesDashboard({ categories, isDarkMode = false }: { categories?: CategoryDefinition[]; isDarkMode?: boolean }) {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);

  // Filters State
  const [selectedDate, setSelectedDate] = useState<string>("2026-05-26");
  const [dateFilterActive, setDateFilterActive] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Events Table sorting & Log Table search queries
  const [eventsSortType, setEventsSortType] = useState<"newest" | "oldest" | "severe">("newest");
  const [logTableSearchQuery, setLogTableSearchQuery] = useState<string>("");

  // Derived unique sub-categories based on selectedCategory
  const availableSubCategories = React.useMemo(() => {
    const relevantCases = cases.filter(c => {
      if (selectedCategory === "ALL") return true;
      return c.category.toUpperCase() === selectedCategory.toUpperCase() ||
        (selectedCategory.toUpperCase() === "BIOMASS" && c.category.toUpperCase().includes("BIOMASS"));
    });
    const subs = new Set<string>();
    relevantCases.forEach(c => {
      if (c.subCategory) {
        subs.add(c.subCategory);
      }
    });
    return Array.from(subs).sort();
  }, [cases, selectedCategory]);

  // UI Interactive States
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [hoveredCase, setHoveredCase] = useState<CaseRecord | null>(null);
  const [mapType, setMapType] = useState<"satellite" | "roadmap">("roadmap");
  const [editMode, setEditMode] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [overlayOpen, setOverlayOpen] = useState<boolean>(true);
  const [showSystemLogs, setShowSystemLogs] = useState<boolean>(false);

  // Editable Form states
  const [formLat, setFormLat] = useState<string>("");
  const [formLng, setFormLng] = useState<string>("");
  const [formCategory, setFormCategory] = useState<string>("");
  const [formSubCategory, setFormSubCategory] = useState<string>("");
  const [formDate, setFormDate] = useState<string>("");
  const [formComments, setFormComments] = useState<string>("");
  const [formSummary, setFormSummary] = useState<string>("");
  const [formRecs, setFormRecs] = useState<string>("");
  const [formStatus, setFormStatus] = useState<'OPEN' | 'CLOSED'>("OPEN");
  const [formAddress, setFormAddress] = useState<string>("");
  const [formSeverity, setFormSeverity] = useState<"Low" | "Medium" | "High">("Medium");

  const dynamicCategories = React.useMemo(() => {
    try {
      const stored = localStorage.getItem("compliance_categories");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((c: any) => c.name.toUpperCase());
        }
      }
    } catch (e) {
      console.error(e);
    }
    return ["BIOMASS", "CONSTRUCTION", "INDUSTRIAL", "TRAFFIC"];
  }, []);

  const addLog = (msg: string) => {
    const timestampStr = new Date().toISOString().substring(11, 19);
    setConsoleLogs((prev) => [`[${timestampStr}] ${msg}`, ...prev.slice(0, 15)]);
  };

  // Fetch Cases from API on Mount/Refresh
  useEffect(() => {
    async function fetchCases() {
      setLoading(true);
      try {
        const response = await fetch("/api/cases");
        if (response.ok) {
          const data = await response.json();
          if (data && data.length > 0) {
            // Apply standard statuses to default cases if not found
            const mapped = data.map((c: any) => ({
              ...c,
              status: c.status || (c.id === "CASE-1290" || c.id === "CASE-9021" ? "CLOSED" : "OPEN")
            }));
            setCases(mapped);
            addLog(`Established REST uplink. Loaded ${data.length} registered drone pollution records.`);
          } else {
            // Seed defaults on DB init
            setCases(SEED_CASES);
            addLog("Database file is healthy but empty. Initialized default compliance records.");
          }
        } else {
          setCases(SEED_CASES);
          addLog("Uplink unavailable. Mounting offline backup compliance database.");
        }
      } catch (err) {
        console.error("Database connection failure:", err);
        setCases(SEED_CASES);
        addLog("Offline mode active. Rendering local state database.");
      } finally {
        setLoading(false);
      }
    }
    fetchCases();
  }, [refreshTrigger]);

  // Derived KPI variables from all registered cases
  const totalCases = cases.length;
  const closedCases = cases.filter(c => c.status === "CLOSED").length;
  const openCases = cases.filter(c => c.status === "OPEN").length;
  const resolutionPercentage = totalCases > 0 ? Math.round((closedCases / totalCases) * 100) : 0;

  // Category counts calculations for dynamic Spark distribution chart
  const getCategoryCount = (catName: string) => {
    return cases.filter(c => c.category.toUpperCase().includes(catName.toUpperCase())).length;
  };

  const biomassCount = getCategoryCount("BIOMASS");
  const constructionCount = getCategoryCount("CONSTRUCTION");
  const industrialCount = getCategoryCount("INDUSTRIAL");
  const trafficCount = getCategoryCount("TRAFFIC");

  // Perform map filtering (Pills filter which points to show on navigation)
  const mapFilteredCases = cases.filter((c) => {
    const caseDateStr = c.uploadDate.substring(0, 10);
    const matchesDate = !dateFilterActive || caseDateStr === selectedDate;
    
    const matchesCategory = 
      selectedCategory === "ALL" || 
      c.category.toUpperCase() === selectedCategory.toUpperCase() ||
      (selectedCategory.toUpperCase() === "BIOMASS" && (c.category.toUpperCase().includes("BIOMASS")));

    const matchesSubCategory =
      selectedSubCategory === "ALL" ||
      (c.subCategory && c.subCategory.toLowerCase() === selectedSubCategory.toLowerCase());

    const matchesSearch = searchQuery === "" || 
      c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.subCategory && c.subCategory.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesDate && matchesCategory && matchesSubCategory && matchesSearch;
  });

  // Active highlighted case focuses either on chosen row or defaults to first in database
  const activeCase = cases.find(c => c.id === activeCaseId) || cases[0] || null;

  // Helper to format dates dynamically for the progression timeline
  const getTimelineDates = (uploadDateStr: string | undefined, status: string | undefined) => {
    if (!uploadDateStr) return { created: "Pending", inProcess: "Pending", complete: "Pending" };
    try {
      const createdDate = new Date(uploadDateStr);
      if (isNaN(createdDate.getTime())) {
        return { created: "Pending", inProcess: "Pending", complete: "Pending" };
      }
      
      // Stage 2 is + 2 hr 15 min
      const inProcessDate = new Date(createdDate.getTime() + (2 * 60 + 15) * 60 * 1000);
      
      // Stage 3 is + 20 hr 30 min (only valid if CLOSED, otherwise placeholder)
      const completeDate = new Date(createdDate.getTime() + (20 * 60 + 30) * 60 * 1000);

      const formatDate = (d: Date) => {
        return d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric"
        }) + " • " + d.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true
        });
      };

      return {
        created: formatDate(createdDate),
        inProcess: formatDate(inProcessDate),
        complete: status === "CLOSED" ? formatDate(completeDate) : "Awaiting Resolution"
      };
    } catch (e) {
      return { created: "Pending", inProcess: "Pending", complete: "Pending" };
    }
  };

  // Filter cases specifically for the independent log table based on the case ID search
  const logTableCases = React.useMemo(() => {
    if (!logTableSearchQuery) return cases;
    return cases.filter(c => c.id.toLowerCase().includes(logTableSearchQuery.toLowerCase()));
  }, [cases, logTableSearchQuery]);

  // Derived sorted events based on the user's selected Sort type ("newest", "oldest", "severe")
  const sortedEventsCases = React.useMemo(() => {
    const list = [...mapFilteredCases];
    if (eventsSortType === "newest") {
      return list.sort((a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime());
    } else if (eventsSortType === "oldest") {
      return list.sort((a, b) => new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime());
    } else if (eventsSortType === "severe") {
      const getSeverityValue = (c: CaseRecord) => {
        const sev = getSeverityForCase(c).label;
        if (sev === "HIGH") return 3;
        if (sev === "MEDIUM") return 2;
        return 1;
      };
      return list.sort((a, b) => {
        const diff = getSeverityValue(b) - getSeverityValue(a);
        if (diff !== 0) return diff;
        return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime(); // secondary sort by newest
      });
    }
    return list;
  }, [mapFilteredCases, eventsSortType]);

  // Sync edit form whenever focused case shifts
  useEffect(() => {
    if (activeCase) {
      if (!activeCaseId || activeCaseId !== activeCase.id) {
        setActiveCaseId(activeCase.id);
      }
      setFormLat(activeCase.location.lat.toString());
      setFormLng(activeCase.location.lng.toString());
      setFormCategory(activeCase.category);
      setFormSubCategory(activeCase.subCategory || "");
      setFormDate(activeCase.uploadDate.substring(0, 16));
      setFormComments((activeCase.comments || []).join("\n"));
      setFormSummary(activeCase.analysisResult?.overallSummary || "");
      setFormRecs((activeCase.analysisResult?.recommendations || []).join("\n"));
      setFormStatus(activeCase.status || "OPEN");
      setFormAddress(activeCase.address || getAddressFromCoordinates(activeCase.location.lat, activeCase.location.lng));
      const originalSev = activeCase.severity || "Medium";
      setFormSeverity(originalSev === "Low" || originalSev === "Medium" || originalSev === "High" ? originalSev : "Medium");
      setOverlayOpen(true);
      setEditMode(false);
      addLog(`Tracking telemetry focused on Case: ${activeCase.id} [${activeCase.location.lat}, ${activeCase.location.lng}]`);
    } else {
      setActiveCaseId(null);
    }
  }, [activeCase?.id]);

  // Handle saving compliance mutations to express disk
  const handleSaveChanges = async () => {
    if (!activeCase) return;
    setSavingEdit(true);
    addLog(`Broadcasting compliance update stream for Case ${activeCase.id}...`);

    const updatePayload = {
      location: {
        lat: parseFloat(formLat) || activeCase.location.lat,
        lng: parseFloat(formLng) || activeCase.location.lng
      },
      category: formCategory,
      subCategory: formSubCategory,
      uploadDate: new Date(formDate).toISOString(),
      status: formStatus,
      comments: formComments.split("\n").map(s => s.trim()).filter(Boolean),
      address: formAddress,
      severity: formSeverity,
      analysisResult: {
        ...activeCase.analysisResult,
        overallSummary: formSummary,
        recommendations: formRecs.split("\n").map(s => s.trim()).filter(Boolean)
      }
    };

    try {
      const response = await fetch(`/api/cases/${activeCase.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatePayload)
      });

      if (response.ok) {
        const updatedRecord = await response.json();
        setCases(prev => prev.map(c => c.id === activeCase.id ? { ...c, ...updatedRecord, status: formStatus } : c));
        setEditMode(false);
        addLog(`COMMITTED: Case parameters for ${activeCase.id} updated in cases.json.`);
      } else {
        // Fallback offline session
        setCases(prev => prev.map(c => c.id === activeCase.id ? { ...c, ...updatePayload, id: c.id } as any : c));
        setEditMode(false);
        addLog(`[UPLINK FAILURE] Parameters cached in memory state session successfully.`);
      }
    } catch (err) {
      console.error(err);
      setCases(prev => prev.map(c => c.id === activeCase.id ? { ...c, ...updatePayload, id: c.id } as any : c));
      setEditMode(false);
      addLog(`[UPLINK DISCONNECTED] Changes cached locally inside browser storage.`);
    } finally {
      setSavingEdit(false);
    }
  };

  // Perform coordinate index deletion
  const handleDeleteCase = async (id: string) => {
    if (!window.confirm(`PERMANENT DISK PURGE: Are you sure you want to delete Case record ${id}?`)) {
      return;
    }
    addLog(`Executing disk sector purge for Case ID: ${id}...`);
    try {
      const response = await fetch(`/api/cases/${id}`, { method: "DELETE" });
      if (response.ok) {
        setCases(prev => prev.filter(c => c.id !== id));
        setActiveCaseId(null);
        addLog(`SUCCESSFUL PURGE: Index ${id} is fully cleared.`);
      } else {
        setCases(prev => prev.filter(c => c.id !== id));
        setActiveCaseId(null);
        addLog(`Offline override. Purged ${id} from browser index state.`);
      }
    } catch (err) {
      console.error(err);
      setCases(prev => prev.filter(c => c.id !== id));
      setActiveCaseId(null);
      addLog(`Forced removal of Case ${id} from active view panel.`);
    }
  };

  // Run dynamic bulk server seeding
  const handleForceSeedServer = async () => {
    addLog("Re-seeding clean baseline incidents into CASES server database...");
    try {
      let count = 0;
      for (const item of SEED_CASES) {
        await fetch("/api/cases", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
        });
        count++;
      }
      addLog(`Uplink Complete: Seeded ${count} high-fidelity cases on server.`);
      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      addLog("Failed server-side seeding transaction. Loaded local virtual records instead.");
    }
  };

  // Leaflet map refs to preserve map objects across render cycles
  const mapContainerRef = React.useRef<HTMLDivElement>(null);
  const mapInstanceRef = React.useRef<L.Map | null>(null);
  const tileLayerRef = React.useRef<L.TileLayer | null>(null);
  const markersRef = React.useRef<{ [key: string]: L.Marker }>({});
  const hasInitializedBounds = React.useRef<boolean>(false);

  // 1. Initialize map on container mount
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initialLat = activeCase?.location.lat || 28.6139;
    const initialLng = activeCase?.location.lng || 77.2090;

    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
      minZoom: 2,
      maxZoom: 18
    }).setView([initialLat, initialLng], 12);

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 2. Dynamically update Tile Layers based on satellite/roadmap setting and light/dark theme
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    let url = "";
    let attribution = "";

    if (mapType === "satellite") {
      url = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
      attribution = "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community";
    } else {
      if (isDarkMode) {
        url = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
        attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
      } else {
        url = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
        attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
      }
    }

    const newLayer = L.tileLayer(url, { attribution }).addTo(map);
    tileLayerRef.current = newLayer;
  }, [mapType, isDarkMode]);

  // 3. Keep Pins synchronized with case records list, fitting view bounds on initial load
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear old markers
    Object.keys(markersRef.current).forEach((id) => {
      map.removeLayer(markersRef.current[id]);
    });
    markersRef.current = {};

    if (cases.length === 0) return;

    const bounds = L.latLngBounds([]);

    cases.forEach((c) => {
      const lat = c.location.lat;
      const lng = c.location.lng;
      if (isNaN(lat) || isNaN(lng)) return;

      bounds.extend([lat, lng]);

      const sevInfo = getSeverityForCase(c);
      const isSelected = activeCaseId === c.id;

      let markerColor = "#3bb2f6"; // Low (Blue)
      if (sevInfo.label === "HIGH") markerColor = "#ef4444"; // High (Red)
      else if (sevInfo.label === "MEDIUM") markerColor = "#f59e0b"; // Medium (Amber)

      const statusColor = c.status === "CLOSED" ? "#10b981" : markerColor;

      const isPulsing = c.status !== "CLOSED" && sevInfo.label === "HIGH";
      const pulseHtml = isPulsing
        ? `<div class="absolute -top-1 -left-1 w-8 h-8 rounded-full bg-red-400/35 animate-pulse map-marker-pulse"></div>`
        : '';

      const markerHtml = `
        <div class="relative flex items-center justify-center" style="width: 24px; height: 24px;">
          ${pulseHtml}
          <!-- Outer border -->
          <div class="absolute rounded-full transition-all duration-200 border-2" 
               style="
                 width: 20px; 
                 height: 20px; 
                 background-color: ${statusColor}22; 
                 border-color: ${isSelected ? '#ffffff' : statusColor};
                 transform: ${isSelected ? 'scale(1.25)' : 'scale(1)'};
                 box-shadow: ${isSelected ? '0 0 10px rgba(0,0,0,0.5), 0 0 0 5px ' + statusColor + 'aa' : '0 1.5px 4px rgba(0,0,0,0.3)'};
               ">
          </div>
          <!-- Centered indicator dot -->
          <div class="absolute rounded-full" 
               style="
                 width: 8px; 
                 height: 8px; 
                 background-color: ${statusColor};
               ">
          </div>
        </div>
      `;

      const divIcon = L.divIcon({
        html: markerHtml,
        className: 'custom-leaflet-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -10]
      });

      const popupContent = `
        <div class="p-3 text-left font-sans text-xs" style="min-width: 200px;">
          <div class="flex items-center gap-1.5 border-b pb-1.5 mb-1.5">
            <span class="w-1.5 h-1.5 rounded-full ${c.status === 'CLOSED' ? 'bg-emerald-500' : 'bg-red-500'}"></span>
            <span class="font-mono font-black text-slate-900 dark:text-white text-[11px]">${c.id}</span>
            <span class="text-[9px] font-bold px-1.5 py-0.5 rounded ml-auto uppercase ${
              c.status === 'CLOSED' 
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40' 
                : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-400 border border-red-200 dark:border-red-900/40'
            }">${c.status || 'OPEN'}</span>
          </div>
          <div class="space-y-1 text-slate-700 dark:text-slate-350">
            <div>
              <span class="text-[9px] uppercase font-bold text-slate-400 block leading-tight">Category:</span>
              <span class="font-bold text-slate-800 dark:text-zinc-200 text-[11px]">${c.category}</span>
            </div>
            ${c.subCategory ? `
            <div>
              <span class="text-[9px] uppercase font-bold text-slate-400 block leading-tight">Sub-Category:</span>
              <span class="text-[10.5px] font-medium text-slate-600 dark:text-slate-400">${c.subCategory}</span>
            </div>` : ''}
            <div>
              <span class="text-[9px] uppercase font-bold text-slate-400 block leading-tight">Severity:</span>
              <span class="font-extrabold ${sevInfo.label === 'HIGH' ? 'text-red-500' : sevInfo.label === 'MEDIUM' ? 'text-amber-500' : 'text-blue-500'}">${sevInfo.label}</span>
            </div>
            <div class="pt-1.5 border-t border-slate-100 dark:border-slate-800 mt-1.5 text-[9.5px] leading-relaxed text-slate-500 dark:text-slate-450">${c.address || getAddressFromCoordinates(lat, lng)}</div>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: divIcon })
        .addTo(map)
        .bindPopup(popupContent, { minWidth: 200, closeButton: false, autoPan: false });

      marker.on("mouseover", () => {
        marker.openPopup();
        setHoveredCase(c);
      });

      marker.on("mouseout", () => {
        marker.closePopup();
        setHoveredCase(null);
      });

      marker.on("click", () => {
        setActiveCaseId(c.id);
        addLog(`Focused index ${c.id} via coordinates interaction layer.`);
      });

      markersRef.current[c.id] = marker;
    });

    // Auto-fit bounds on the first successful loading of pins so they are all beautifully visible at once!
    if (!hasInitializedBounds.current && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 13 });
      hasInitializedBounds.current = true;
    }
  }, [cases]);

  // 4. Glide transition viewport & trigger popup automatically when selection changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !activeCaseId) return;

    const marker = markersRef.current[activeCaseId];
    if (marker) {
      const targetLatLng = marker.getLatLng();
      map.setView(targetLatLng, 14, { animate: true, duration: 0.8 });
      
      // Delay minor offset to integrate beautifully with gliding transition
      const timer = setTimeout(() => {
        if (markersRef.current[activeCaseId]) {
          markersRef.current[activeCaseId].openPopup();
        }
      }, 550);
      return () => clearTimeout(timer);
    }
  }, [activeCaseId]);

  const activeLat = parseFloat(formLat) || activeCase?.location.lat || 28.6139;
  const activeLng = parseFloat(formLng) || activeCase?.location.lng || 77.2090;
  
  const severityMetadata = activeCase ? getSeverityForCase(activeCase) : { label: "LOW" as const, bgClass: "", borderClass: "", textClass: "" };

  const hoveredLat = hoveredCase ? hoveredCase.location.lat : 28.6139;
  const hoveredLng = hoveredCase ? hoveredCase.location.lng : 77.2090;
  const hoveredSeverityMetadata = hoveredCase ? getSeverityForCase(hoveredCase) : null;

  return (
    <div className="w-full max-w-7xl mx-auto py-6 px-4 md:px-6 space-y-6 text-slate-800 dark:text-zinc-100 relative">
      
      {/* HEADER SECTION */}
      <div id="application-header" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 select-none text-left font-sans">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2 w-2 bg-emerald-500 rounded-full shrink-0" />
            <span className="text-[11px] font-semibold tracking-wider text-emerald-700 dark:text-emerald-450 uppercase">
              • Environmental Monitoring Service
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-705">
              Compliant System Active
            </span>
          </div>
          
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-zinc-50 tracking-tight mt-1.5 flex flex-wrap items-center gap-2.5">
            <span>Air Quality &amp; Emissions Incident Registry</span>
            <span className="text-[10px] bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40 px-2 py-0.5 rounded font-semibold whitespace-nowrap">
              Public Record
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Track, verify, and document complaints and violations regarding regional pollution, stubble burn fires, and industrial emissions.
          </p>
        </div>

        {/* Dashboard Reload Tools */}
        <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-center">
          {cases.length === 0 && (
            <button
              onClick={handleForceSeedServer}
              type="button"
              className="text-xs bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 border border-amber-300 dark:border-amber-900/40 hover:bg-amber-100 dark:hover:bg-amber-900/35 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-sm font-semibold animate-pulse"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-450" />
              <span>Load Default Registry Data</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setRefreshTrigger(prev => prev + 1);
              addLog("Registry refreshed. Loaded database state.");
            }}
            title="Reload registry records"
            className="p-2.5 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-805 border border-slate-200 dark:border-slate-700 hover:text-slate-800 dark:hover:text-zinc-100 hover:bg-slate-50 dark:hover:bg-slate-750 rounded-xl transition-all cursor-pointer shrink-0 shadow-sm flex items-center gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh Board</span>
          </button>
        </div>
      </div>

      {/* KPI METRICS TILES */}
      <div id="kpi-dashboard-metrics" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* KPI TILE 1: TOTAL CASES */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl flex flex-col justify-between text-left h-[135px] shadow-sm transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Total Logged Incidents
            </span>
            <Database className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="mt-2.5">
            <div className="text-3xl font-bold text-slate-900 dark:text-zinc-50 tracking-tight flex items-baseline gap-2">
              <span>{totalCases}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">registered complaints</span>
            </div>
            {/* Visual indicator bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mt-3 overflow-hidden border border-slate-200/50 dark:border-slate-700/50">
              <div 
                className="bg-blue-605 h-full transition-all duration-300" 
                style={{ width: `${Math.min(100, (totalCases / 15) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI TILE 2: SOURCE CATEGORIES CHIP STATUS */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl flex flex-col justify-between text-left h-[135px] shadow-sm transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Incidents By Primary Source
            </span>
            <Workflow className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
          </div>
          
          <div className="mt-2">
            {/* Split segmented bar showing distribution ratios */}
            <div className="w-full bg-slate-100 dark:bg-slate-850 h-3 rounded-md overflow-hidden border border-slate-200/70 dark:border-slate-800 flex">
              {biomassCount > 0 && (
                <div 
                  className="bg-red-500 hover:brightness-105 h-full transition-all cursor-help"
                  style={{ width: `${(biomassCount / Math.max(1, totalCases)) * 100}%` }}
                  title={`Biomass Burn: ${biomassCount}`}
                />
              )}
              {constructionCount > 0 && (
                <div 
                  className="bg-amber-500 hover:brightness-105 h-full transition-all cursor-help"
                  style={{ width: `${(constructionCount / Math.max(1, totalCases)) * 100}%` }}
                  title={`Construction dust: ${constructionCount}`}
                />
              )}
              {industrialCount > 0 && (
                <div 
                  className="bg-yellow-405 hover:brightness-105 h-full transition-all cursor-help"
                  style={{ width: `${(industrialCount / Math.max(1, totalCases)) * 100}%` }}
                  title={`Industrial Fumes: ${industrialCount}`}
                />
              )}
              {trafficCount > 0 && (
                <div 
                  className="bg-blue-500 hover:brightness-105 h-full transition-all cursor-help"
                  style={{ width: `${(trafficCount / Math.max(1, totalCases)) * 100}%` }}
                  title={`Vehicular emissions: ${trafficCount}`}
                />
              )}
              {totalCases === 0 && (
                <div className="w-full h-full bg-slate-100 dark:bg-slate-800" />
              )}
            </div>

            {/* Custom Simple Legislative Legend */}
            <div className="flex items-center justify-between font-medium text-[10px] text-slate-500 dark:text-slate-450 mt-2 select-none overflow-x-auto gap-2 scrollbar-none">
              <span className="flex items-center gap-1 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <span>BIOMASS ({biomassCount})</span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <span>CONSTR ({constructionCount})</span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                <span>INDUS ({industrialCount})</span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                <span>TRAFFIC ({trafficCount})</span>
              </span>
            </div>
          </div>
        </div>

        {/* KPI TILE 3: RESOLVED MATTERS RATE */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl flex flex-col justify-between text-left h-[135px] shadow-sm transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Remediation &amp; Closure Status
            </span>
            <FolderLock className="h-4.5 w-4.5 text-slate-400 dark:text-slate-500" />
          </div>
          
          <div className="mt-2.5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-3xl font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
                {closedCases} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/ {totalCases} COMPLIANT</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-normal">
                Complaints resolved &amp; safely archived.
              </p>
            </div>
            
            {/* Visual ratio percentage disk */}
            <div className="relative shrink-0 flex items-center justify-center px-2.5 py-1 text-xs font-bold rounded-lg border border-emerald-250 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-850 dark:text-emerald-450 shadow-sm">
              {resolutionPercentage}% CLOSED
            </div>
          </div>
        </div>

      </div>

      {/* FILTER CONTROLS PANEL */}
      <div id="dashboard-filters" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-left shadow-sm transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-zinc-200">
            <Filter className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span>INCIDENT REGISTRY FILTERS</span>
          </div>

          {/* Search box input criteria */}
          <div className="relative w-full md:w-80">
            <span className="absolute inset-y-0 left-3 flex items-center justify-center text-slate-400 dark:text-slate-500 pointer-events-none">
              <Search className="h-3.5 w-3.5" />
            </span>
            <input
              type="text"
              placeholder="Search by Case ID, coordinates, description..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                addLog(`Filtered incidents by query: "${e.target.value}"`);
              }}
              className="w-full text-xs pl-9 pr-3.5 py-2 bg-slate-55 dark:bg-slate-950 border border-slate-220 dark:border-slate-800 rounded-xl outline-none text-slate-800 dark:text-zinc-100 focus:bg-white dark:focus:bg-slate-900 focus:border-slate-400 dark:focus:border-slate-705 transition-all placeholder-slate-400"
            />
          </div>
        </div>

        {/* Tab pills specifically representing Industrial, Construction, Traffic, Biomass categories */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 md:pb-0 scrollbar-none">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-1.5 select-none shrink-0">
              PRIMARY CATEGORY:
            </span>
            {[
              "ALL",
              "BIOMASS",
              "CONSTRUCTION",
              "INDUSTRIAL",
              "TRAFFIC"
            ].map((tab) => {
              const isSelected = selectedCategory === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(tab);
                    setSelectedSubCategory("ALL");
                    addLog(`Switched category view filter: [${tab}]`);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer shrink-0 transition-all ${
                    isSelected 
                      ? "bg-blue-606 text-white border-blue-606 font-semibold shadow-sm" 
                      : "bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-205 dark:border-slate-800 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  {tab === "ALL" ? "⭐ All Groupings" : tab}
                </button>
              );
            })}
          </div>

          {/* Optional date criteria */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="active-date-trigger"
                checked={dateFilterActive}
                onChange={(e) => {
                  setDateFilterActive(e.target.checked);
                  addLog(`Date constraint toggled: ${e.target.checked ? "ENABLED" : "DISABLED"}`);
                }}
                className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
              />
              <label htmlFor="active-date-trigger" className="text-xs text-slate-505 dark:text-slate-405 select-none cursor-pointer font-medium">
                Filter by detection date:
              </label>
            </div>

            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                type="date"
                disabled={!dateFilterActive}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  addLog(`Lock view date limit: ${e.target.value}`);
                }}
                className="text-xs pl-9 pr-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-zinc-100 rounded-xl outline-none focus:border-slate-400 dark:focus:border-slate-705 transition-colors disabled:opacity-35"
              />
            </div>
          </div>
        </div>

        {/* Dynamic subcategory pills selector driven by selectedCategory */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
          <div className="flex flex-wrap items-center gap-1.5 select-none text-left">
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mr-1.5 shrink-0">
              SPECIFIC EMISSION CHANNEL:
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedSubCategory("ALL");
                addLog(`Cleared sub-category filtering`);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer shrink-0 transition-all ${
                selectedSubCategory === "ALL"
                  ? "bg-amber-600 text-white border-amber-606 font-semibold shadow-sm"
                  : "bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
              }`}
            >
              ⭐ Show All Subcategories
            </button>
            {availableSubCategories.map((sub) => {
              const isSelected = selectedSubCategory.toLowerCase() === sub.toLowerCase();
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setSelectedSubCategory(sub);
                    addLog(`Secured subcategory focus: [${sub}]`);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer shrink-0 transition-all ${
                    isSelected
                      ? "bg-amber-600 text-white border-amber-606 font-semibold shadow-sm"
                      : "bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  {sub}
                </button>
              );
            })}
            {availableSubCategories.length === 0 && (
              <span className="text-xs italic text-slate-400 select-none flex items-center gap-1 pt-1">
                No active sub-channels listed for this category.
              </span>
            )}
          </div>
          
          <div className="text-xs text-slate-400 select-none italic">
            {selectedCategory !== "ALL" ? (
              <span>Currently showing items for: <strong className="text-blue-600 font-semibold">{selectedCategory}</strong></span>
            ) : (
              <span>Showing all generic sub-channels</span>
            )}
          </div>
        </div>
      </div>

      {/* CORE CONTENT LAYOUT: INCIDENT MAP & LISTING REGISTRY SIDE BY SIDE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        
        {/* LEFT COLUMN: VISITATION MAP VIEW */}
        <div id="radar-monitoring" className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col space-y-4 relative min-h-[610px] text-left shadow-sm transition-colors">
          
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5 select-none">
              <MapPin className="h-4 w-4 text-rose-500 fill-rose-500/10" />
              <span>Geographic Location Map View</span>
            </span>

            {/* Terrain Type Switcher */}
            <div className="bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMapType("satellite");
                  addLog("Satellite layer enabled");
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                  mapType === "satellite" 
                    ? "bg-white dark:bg-slate-850 text-slate-900 dark:text-zinc-100 font-bold shadow-xs" 
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-zinc-100"
                }`}
              >
                SATELLITE
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapType("roadmap");
                  addLog("Roadmap layer enabled");
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-semibold transition-all cursor-pointer ${
                  mapType === "roadmap" 
                    ? "bg-white dark:bg-slate-850 text-slate-900 dark:text-zinc-100 font-bold shadow-xs" 
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-zinc-100"
                }`}
              >
                ROADMAP
              </button>
            </div>
          </div>

          {/* Interactive Leaflet Map showing all pins */}
          <div className="relative w-full flex-grow min-h-[510px] bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center z-10">
            <div 
              ref={mapContainerRef} 
              className="w-full h-full absolute inset-0 text-slate-900 border-0"
              style={{ minHeight: "510px" }}
            />
            
            {/* Direct Fit Bounds / Reset View Controller Floating Icon */}
            <div className="absolute bottom-4 right-4 z-[400]">
              <button
                type="button"
                onClick={() => {
                  const map = mapInstanceRef.current;
                  if (map && cases.length > 0) {
                    const bounds = L.latLngBounds([]);
                    cases.forEach(c => bounds.extend([c.location.lat, c.location.lng]));
                    if (bounds.isValid()) {
                      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 13 });
                      addLog("Coordinates view recalibrated to encompass all registered violations.");
                    }
                  }
                }}
                className="bg-white dark:bg-slate-900 shadow-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-zinc-200 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 select-none"
                title="Fit all incidents on modern visual map layer"
              >
                <Compass className="h-4 w-4 text-emerald-600" />
                <span>Encompass City Pins</span>
              </button>
            </div>

            {/* FLOATING POPUP DETAILS ON TOP OF MAP */}
            {hoveredCase && (
              <div className="absolute top-4 left-4 z-20 w-80 bg-slate-900 border border-slate-750 rounded-2xl p-4 shadow-xl text-left animate-fade-in text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                    <span className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 select-none">
                      INCIDENT DETAILS:
                    </span>
                    <span className="font-mono text-emerald-400 font-extrabold text-xs select-all">
                      {hoveredCase.id}
                    </span>
                  </div>
                </div>

                {/* Status elements */}
                <div className="mt-3 space-y-3 text-xs">
                  {/* Category & Subcategory */}
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-500 block tracking-wider select-none">
                      Category &amp; Subcategory
                    </span>
                    <span className="text-white font-bold block mt-0.5 text-[11.5px]">
                      {hoveredCase.category} — <span className="text-slate-300 font-medium">{hoveredCase.subCategory || "Unspecified"}</span>
                    </span>
                  </div>

                  {/* Iconised Severity & Status in one row */}
                  <div className="flex items-center gap-4 border-t border-slate-800/65 pt-2.5">
                    {/* Severity */}
                    <div className="flex items-center gap-2">
                      <ShieldAlert className={`h-4.5 w-4.5 shrink-0 ${
                        hoveredSeverityMetadata?.label === "HIGH" 
                          ? "text-red-400 animate-pulse" 
                          : hoveredSeverityMetadata?.label === "MEDIUM" 
                          ? "text-amber-400" 
                          : "text-blue-400"
                      }`} />
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider leading-none select-none">Severity</span>
                        <span className={`text-[10.5px] font-extrabold mt-0.5 leading-none ${
                          hoveredSeverityMetadata?.label === "HIGH" ? "text-red-450" : hoveredSeverityMetadata?.label === "MEDIUM" ? "text-amber-450" : "text-blue-400"
                        }`}>
                          {hoveredSeverityMetadata?.label}
                        </span>
                      </div>
                    </div>

                    {/* Divider line */}
                    <span className="h-6 w-[1px] bg-slate-800 shrink-0" />

                    {/* Status */}
                    <div className="flex items-center gap-2">
                      {hoveredCase.status === 'CLOSED' ? (
                        <CheckCircle className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4.5 w-4.5 text-rose-400 shrink-0" />
                      )}
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider leading-none select-none">Status</span>
                        <span className={`text-[10.5px] font-extrabold mt-0.5 leading-none ${
                          hoveredCase.status === 'CLOSED' ? 'text-emerald-400' : 'text-rose-450'
                        }`}>
                          {hoveredCase.status || "OPEN"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Location & Lat/Lng on same line with icon */}
                  <div className="flex items-center gap-2 border-t border-slate-800/65 pt-2.5">
                    <MapPin className="h-4 w-4 text-sky-400 shrink-0" />
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider select-none">Location:</span>
                      <span className="text-slate-205 font-bold font-mono text-[11px] select-all">
                        {hoveredLat.toFixed(5)}, {hoveredLng.toFixed(5)}
                      </span>
                    </div>
                  </div>

                  {/* Address */}
                  <div className="border-t border-slate-800/65 pt-2.5">
                    <span className="text-[9px] uppercase font-bold text-slate-500 block tracking-wider select-none">
                      Address
                    </span>
                    <span className="text-slate-300 font-semibold block mt-0.5 leading-relaxed text-[10.5px]">
                      {hoveredCase?.address ? hoveredCase.address : getAddressFromCoordinates(hoveredLat, hoveredLng)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

             {/* RIGHT COLUMN: CAMERA EVIDENCE */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* CAMERA EVIDENCE BLOCK */}
          <div id="material-proof-panel" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col space-y-3 text-left shadow-sm transition-colors">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5 select-none">
                <Play className="h-4 w-4 text-slate-500" />
                <span>Associated Environmental Footage</span>
              </span>

              <span className="text-[10px] bg-slate-100 dark:bg-slate-950 text-slate-650 dark:text-slate-400 px-2.5 py-0.5 rounded border border-slate-200 dark:border-slate-800 font-semibold select-none">
                Incident Proof Verification
              </span>
            </div>

            {/* Graphic footage thumbnail list container */}
            <div className="relative w-full aspect-video bg-slate-55 dark:bg-slate-950 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-end p-3 select-none">
              
              {activeCase?.videoGifUrl ? (
                <img
                  src={activeCase.videoGifUrl}
                  alt="Incident visual proof video"
                  className="absolute inset-0 w-full h-full object-cover z-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-950 text-slate-400 z-0 text-xs space-y-1">
                  <Clock className="h-5 w-5 text-slate-300 dark:text-slate-705 animate-pulse" />
                  <span>No media attachment connected to this case.</span>
                </div>
              )}

              {/* Text indicator details on top of proof frame */}
              <div className="z-10 bg-black/55 backdrop-blur-xs p-1.5 rounded text-[10px] text-white self-start scale-95 origin-top-left border border-white/10 font-bold font-mono">
                COMPLAINT ID: {activeCase?.id || "N/A"}
              </div>

              <div className="z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm p-2.5 rounded-lg text-xs text-slate-800 dark:text-zinc-200 w-full flex items-center justify-between leading-none border border-slate-200/50 dark:border-slate-800 shadow-sm mt-2">
                <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldAlert className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>{activeCase?.category || "Unknown"}: {activeCase?.subCategory || "General"}</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium font-mono">Recorded Track</span>
              </div>
            </div>
          </div>

          {/* EVENTS LIST VIEW PANEL */}
          <div id="events-list-panel" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col space-y-3 text-left shadow-sm flex-grow transition-colors">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-805 pb-2.5 gap-2 select-none">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-1.5">
                <Sliders className="h-4 w-4 text-teal-600 animate-pulse" />
                <span>Active Filtered Events</span>
              </span>
              <span className="text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 px-2 py-0.5 rounded">
                {sortedEventsCases.length} Match{sortedEventsCases.length !== 1 ? 'es' : ''}
              </span>
            </div>

            {/* SORTING CONTROLS FOR EVENTS */}
            <div className="flex items-center gap-2 text-[10.5px]">
              <span className="text-slate-500 font-semibold select-none shrink-0">Sort events:</span>
              <div className="flex gap-1.5 flex-wrap">
                {[
                  { value: "newest" as const, label: "Newest" },
                  { value: "oldest" as const, label: "Oldest" },
                  { value: "severe" as const, label: "Severe Alerts" }
                ].map(opt => {
                  const isActive = eventsSortType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setEventsSortType(opt.value);
                        addLog(`Events sorted by configuration: [${opt.label.toUpperCase()}]`);
                      }}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? "bg-teal-600 text-white border-teal-600 shadow-3xs"
                          : "bg-slate-50 text-slate-650 border-slate-200 hover:bg-slate-100 hover:text-slate-800"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
                   {/* TABLE GRID AREA WITH MAX HEIGHT */}
            <div className="overflow-y-auto w-full rounded-xl border border-slate-200 dark:border-slate-800 max-h-[195px] shadow-3xs bg-white dark:bg-slate-900">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[9px] select-none sticky top-0 z-10">
                    <th className="py-2.5 px-3 font-bold">Case ID</th>
                    <th className="py-2.5 px-3 font-bold">Category</th>
                    <th className="py-2.5 px-3 font-bold">Address</th>
                    <th className="py-2.5 px-3 font-bold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-800">
                  {sortedEventsCases.map((c) => {
                    const isSelected = activeCase?.id === c.id;
                    const dateObj = new Date(c.uploadDate);
                    const formattedDate = dateObj.toLocaleDateString([], { 
                      month: 'short', 
                      day: 'numeric' 
                    });
                    const formattedTime = dateObj.toLocaleTimeString([], { 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    });
                    const shortAddress = c.address ? c.address : getAddressFromCoordinates(c.location.lat, c.location.lng);

                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setActiveCaseId(c.id);
                          addLog(`Focused event telemetry via side event click: ${c.id}`);
                        }}
                        className={`group transition-all hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer ${
                          isSelected 
                            ? "bg-teal-50/35 dark:bg-teal-950/10 border-l-2 border-l-teal-600 font-semibold" 
                            : "bg-white dark:bg-slate-900"
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-black text-slate-900 dark:text-zinc-100 group-hover:text-teal-600 transition-colors">
                          <div className="flex items-center gap-1.5">
                            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${isSelected ? "bg-teal-600 animate-ping" : "bg-slate-300 dark:bg-slate-700"}`} />
                            <span>{c.id}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 dark:text-zinc-200">{c.category}</span>
                            <span className="text-[10px] text-slate-450 dark:text-slate-400 mt-0.5">{c.subCategory || "General"}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-650 dark:text-slate-400 truncate max-w-[120px]" title={shortAddress}>
                          {shortAddress}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                          <div className="flex flex-col text-left">
                            <span className="font-semibold text-slate-700 dark:text-zinc-350">{formattedDate}</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-550 mt-0.5">{formattedTime}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {sortedEventsCases.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-slate-400 dark:text-slate-500 italic">
                        No active complaints meet filtered constraints.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

           {/* FULL WIDTH LOG TABLE SECTION spanning 12 columns */}
      <div id="alerts-listing-panel" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col space-y-4 text-left shadow-sm mt-5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-150 dark:border-slate-800 pb-3 gap-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-zinc-100 select-none tracking-tight">
            <Sliders className="h-4 w-4 text-blue-600" />
            <span>Incidents Log Registry Table</span>
          </div>

          {/* Persistent Case ID finder */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Search className="h-3.5 w-3.5 text-slate-400" />
              </span>
              <input
                id="log-table-finder-id"
                type="text"
                placeholder="Find Case ID..."
                value={logTableSearchQuery}
                onChange={(e) => setLogTableSearchQuery(e.target.value)}
                className="pl-9 pr-8 py-1.5 w-44 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all font-mono"
              />
              {logTableSearchQuery && (
                <button
                  type="button"
                  onClick={() => setLogTableSearchQuery("")}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <span className="text-xs text-slate-550 dark:text-slate-400 font-semibold bg-slate-100 dark:bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-805 whitespace-nowrap">
              Showing {logTableCases.length} of {cases.length} records
            </span>
          </div>
        </div>

        <div className="overflow-x-auto w-full rounded-2xl border border-slate-205 dark:border-slate-800 shadow-2xs">
          <table className="w-full text-left border-collapse text-xs mt-1">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-405 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4 font-bold">Case ID</th>
                <th className="py-3 px-4 font-bold">Category - Sub Category</th>
                <th className="py-3 px-4 font-bold">Severity Level</th>
                <th className="py-3 px-4 font-bold">Location (Lat, Long)</th>
                <th className="py-3 px-4 font-bold">Identified Address</th>
                <th className="py-3 px-4 font-bold">Date &amp; Time</th>
                <th className="py-3 px-4 font-bold text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 dark:divide-slate-800">
              {logTableCases.map((c) => {
                const isSelected = activeCase?.id === c.id;
                const sev = getSeverityForCase(c);
                
                // Beautiful date formatting
                const dateObj = new Date(c.uploadDate);
                const formattedDate = dateObj.toLocaleDateString([], { 
                  month: 'short', 
                  day: 'numeric', 
                  year: 'numeric' 
                });
                const formattedTime = dateObj.toLocaleTimeString([], { 
                   hour: '2-digit', 
                  minute: '2-digit' 
                });
 
                  return (
                    <tr
                      key={c.id}
                      onClick={() => {
                        setActiveCaseId(c.id);
                        addLog(`Complaint selected via row tap: focus record ${c.id}`);
                      }}
                      className={`group transition-all hover:bg-slate-50/80 dark:hover:bg-slate-805/45 cursor-pointer ${
                        isSelected 
                          ? "bg-blue-50/35 dark:bg-blue-950/15 border-l-4 border-l-blue-600 font-medium" 
                          : "bg-white dark:bg-slate-900"
                      }`}
                    >
                     {/* Case ID with Status */}
                     <td className="py-4 px-4 font-mono font-bold text-slate-900 dark:text-zinc-100">
                       <div className="flex items-center gap-2">
                         <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${isSelected ? "bg-blue-600 animate-pulse" : "bg-slate-300 dark:bg-slate-700"}`} />
                         <span>{c.id}</span>
                         <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-sans uppercase ${c.status === 'CLOSED' ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40' : 'bg-red-50 dark:bg-red-955/20 text-red-800 dark:text-red-405 border border-red-200 dark:border-red-900/40'}`}>
                           {c.status || "OPEN"}
                         </span>
                       </div>
                     </td>
 
                     {/* Category - Sub Category */}
                     <td className="py-4 px-4">
                       <div className="flex flex-col">
                         <span className="font-bold text-slate-900 dark:text-zinc-100 text-xs text-left">
                           {c.category}
                         </span>
                         <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 text-left">
                           {c.subCategory || "General Compliance"}
                         </span>
                       </div>
                     </td>
 
                     {/* Severity Level */}
                     <td className="py-4 px-4">
                       <span className={`text-[9.5px] font-bold tracking-wider px-2 py-0.5 rounded border uppercase leading-none ${sev.bgClass} ${sev.borderClass} ${sev.textClass}`}>
                         {sev.label}
                       </span>
                     </td>
 
                     {/* Location: Lat Long */}
                     <td className="py-4 px-4 font-mono text-slate-650 dark:text-slate-400 font-semibold whitespace-nowrap text-[11px]">
                       {c.location.lat.toFixed(5)}, {c.location.lng.toFixed(5)}
                     </td>
 
                     {/* Address: Captured description from map lookup */}
                     <td className="py-4 px-4 text-slate-600 dark:text-slate-400 max-w-[280px] break-words leading-relaxed text-[11px] text-left">
                       {c.address ? c.address : getAddressFromCoordinates(c.location.lat, c.location.lng)}
                     </td>
 
                     {/* Date & Time */}
                     <td className="py-4 px-4 whitespace-nowrap">
                       <div className="flex flex-col text-[11px] text-slate-650 dark:text-slate-400 text-left">
                         <span className="font-semibold text-slate-800 dark:text-zinc-200">{formattedDate}</span>
                         <span className="text-[10px] text-slate-450 dark:text-slate-500 mt-0.5">{formattedTime}</span>
                       </div>
                     </td>
 
                     {/* Action Play Video button */}
                     <td className="py-4 px-4 text-center">
                       <button
                         type="button"
                         onClick={(e) => {
                           e.stopPropagation(); // Avoid triggering row on-click twice
                           setActiveCaseId(c.id);
                           setOverlayOpen(true);
                           addLog(`Requested active footage streaming sequence for Case ID: ${c.id}`);
                         }}
                         className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all shadow-2xs border whitespace-nowrap cursor-pointer ${
                           isSelected 
                             ? "bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700" 
                             : "bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-755 text-slate-700 dark:text-zinc-250 border-slate-205 dark:border-slate-700"
                         }`}
                       >
                         <Play className={`h-3 w-3 ${isSelected ? "fill-white text-white animate-pulse" : "text-slate-600 dark:text-slate-405"}`} />
                         <span>Play Footage</span>
                       </button>
                     </td>
                   </tr>
                 );
               })}
 
               {logTableCases.length === 0 && (
                 <tr>
                   <td colSpan={7} className="py-12 text-center text-slate-400 italic text-xs">
                     No registered logs match your Case ID search filter.
                   </td>
                 </tr>
               )}
             </tbody>
           </table>
         </div>
        {/* DETAILED CASE REMEDIATION DETAILS FORM */}
      </div>
      {activeCase && (
        <div id="compliance-mutate-panel" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full rounded-2xl overflow-hidden shadow-sm mt-5 text-left font-sans transition-colors">
          
          <div className="bg-slate-50 dark:bg-slate-950 px-5 py-4 border-b border-slate-200 dark:border-slate-855 flex flex-col md:flex-row md:items-center justify-between gap-4 select-none">
            <div className="flex items-center gap-2.5 text-left">
              <Terminal className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-zinc-100 uppercase tracking-wide">
                  Case Detail Section
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review and manage telemetry fields, geographical details, and active proof footage for this case.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {editMode ? (
                <>
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={savingEdit}
                    className="bg-blue-600 text-xs text-white font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 hover:bg-blue-700 cursor-pointer disabled:opacity-40 transition-colors shadow-sm"
                  >
                    {savingEdit ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save File Changes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMode(false);
                      addLog("Exited edit mode. Restored pre-edited record info.");
                    }}
                    className="bg-white dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-755 cursor-pointer transition-colors"
                  >
                    <span>Cancel</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMode(true);
                      addLog(`Enabled editing rights on complaint Case: ${activeCase.id}`);
                    }}
                    className="bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-755 text-xs text-slate-700 dark:text-zinc-250 font-semibold px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  >
                    <Edit className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Edit Record</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCase(activeCase.id)}
                    className="text-red-705 dark:text-red-400 bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-900/35 text-xs font-semibold px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900/40 transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    <span>Delete Record</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Core Parameters Row */}
          <div className="p-5 border-b border-slate-150 bg-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-5 items-stretch">
            
            {/* Case Detail Section Params 1 - 4 */}
            <div className="contents">
              {/* Parameter 1: Case ID */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Case ID</span>
                <div className="h-[42px] bg-slate-50 border border-slate-200 px-3 rounded-xl font-bold font-mono tracking-wider text-slate-900 text-xs flex items-center justify-center">
                  {activeCase.id}
                </div>
              </div>

              {/* Parameter 2: Status */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Status</span>
                <div className="h-[42px] flex items-center font-sans">
                  {editMode ? (
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as 'OPEN' | 'CLOSED')}
                      className="w-full bg-slate-50 border border-slate-200 px-2 py-2 rounded-xl outline-none text-xs text-slate-800 font-semibold focus:bg-white focus:border-slate-400 h-full text-center"
                    >
                      <option value="OPEN">OPEN (Pending)</option>
                      <option value="CLOSED">CLOSED (Resolved)</option>
                    </select>
                  ) : (
                    <div className={`w-full h-full px-3 rounded-xl border font-bold flex items-center justify-center gap-1.5 leading-none ${activeCase.status === 'CLOSED' ? 'bg-emerald-50 border-emerald-250 text-emerald-850' : 'bg-red-50 border-red-250 text-red-850'}`}>
                      {activeCase.status === 'CLOSED' ? (
                        <CheckCircle className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-650" />
                      )}
                      <span className="uppercase text-[10px] tracking-wider">{activeCase.status === 'CLOSED' ? 'CLOSED' : 'OPEN'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 3: Severity */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Severity</span>
                <div className="h-[42px] flex items-center">
                  {editMode ? (
                    <select
                      value={formSeverity}
                      onChange={(e) => setFormSeverity(e.target.value as 'Low' | 'Medium' | 'High')}
                      className="w-full bg-slate-50 border border-slate-200 px-2 py-2 rounded-xl outline-none text-xs text-slate-800 font-semibold focus:bg-white focus:border-slate-400 h-full"
                    >
                      <option value="Low">LOW</option>
                      <option value="Medium">MEDIUM</option>
                      <option value="High">HIGH</option>
                    </select>
                  ) : (
                    <div className={`w-full h-full px-3 rounded-xl border font-bold flex items-center justify-center text-[10px] tracking-wider leading-none uppercase ${
                      activeCase.severity === 'High' 
                        ? 'bg-red-50 border-red-250 text-red-850' 
                        : activeCase.severity === 'Medium'
                          ? 'bg-amber-50 border-amber-250 text-amber-850'
                          : 'bg-blue-50 border-blue-250 text-blue-850'
                    }`}>
                      {activeCase.severity || 'Medium'}
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 4: Lat Long */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between font-mono">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider font-sans">Lat Long</span>
                <div className="h-[42px] flex items-center font-mono">
                  {editMode ? (
                    <div className="flex gap-1 w-full h-full items-stretch font-mono">
                      <input
                        type="number"
                        step="any"
                        value={formLat}
                        onChange={(e) => setFormLat(e.target.value)}
                        placeholder="Lat"
                        className="w-1/2 bg-slate-50 border border-slate-200 px-1 rounded-xl text-[10px] font-semibold outline-none text-slate-900 focus:bg-white focus:border-slate-400 h-full text-center font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        value={formLng}
                        onChange={(e) => setFormLng(e.target.value)}
                        placeholder="Lng"
                        className="w-1/2 bg-slate-50 border border-slate-200 px-1 rounded-xl text-[10px] font-semibold outline-none text-slate-900 focus:bg-white focus:border-slate-400 h-full text-center font-mono"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-[42px] bg-slate-50 border border-slate-200 px-2 rounded-xl text-slate-700 text-[10px] font-medium leading-none select-all truncate flex items-center justify-center font-mono font-bold">
                      {activeCase.location.lat.toFixed(5)}, {activeCase.location.lng.toFixed(5)}
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 5: Address */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider font-sans">Address</span>
                <div className="h-[42px] flex items-center font-sans">
                  {editMode ? (
                    <input
                      type="text"
                      value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 px-2 rounded-xl outline-none text-xs text-slate-850 focus:bg-white focus:border-slate-400 h-full font-sans"
                    />
                  ) : (
                    <div className="w-full px-1 text-slate-655 font-medium text-[10.5px] leading-snug break-words h-full overflow-y-auto pr-1 flex items-center font-sans">
                      <span className="line-clamp-2" title={activeCase.address || getAddressFromCoordinates(activeCase.location.lat, activeCase.location.lng)}>
                        {activeCase.address || getAddressFromCoordinates(activeCase.location.lat, activeCase.location.lng)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 6: Category - Subcategory */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between font-sans">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider font-sans">Category - Subcategory</span>
                <div className="h-[42px] flex items-center font-sans">
                  {editMode ? (
                    <div className="flex flex-col gap-1 w-full h-full justify-between font-sans">
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 px-1 rounded-lg text-[10px] outline-none text-slate-900 focus:bg-white focus:border-slate-400 h-[20px] font-sans"
                      >
                        {dynamicCategories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={formSubCategory}
                        onChange={(e) => setFormSubCategory(e.target.value)}
                        placeholder="Subcategory"
                        className="w-full bg-slate-50 border border-slate-200 px-1 rounded-lg text-[10px] outline-none text-slate-900 focus:bg-white focus:border-slate-400 h-[20px] text-center font-sans"
                      />
                    </div>
                  ) : (
                    <div className="w-full flex flex-col justify-center leading-normal text-left h-full font-sans">
                      <span className="text-slate-800 font-bold uppercase text-[10px] leading-tight flex items-center">
                        {activeCase.category}
                      </span>
                      <span className="text-[9.5px] text-slate-500 font-semibold leading-none mt-1 truncate" title={activeCase.subCategory || "General Compliance"}>
                        {activeCase.subCategory || "General Compliance"}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter 7: Footage / Video Proof */}
              <div className="flex flex-col gap-1 text-left min-w-0 justify-between">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider font-sans font-semibold">Footage / Video Proof</span>
                <div className="h-[42px] flex flex-col justify-between">
                  {/* Clickable mini animated preview thumb */}
                  <div 
                    onClick={() => {
                      setOverlayOpen(true);
                      addLog(`Expanded active footage sequence view for Case: ${activeCase.id}`);
                    }}
                    title="Click to view full footage stream overlay"
                    className="group relative w-full h-[22px] bg-slate-950 rounded-lg overflow-hidden border border-slate-200 shadow-xs cursor-pointer select-none shrink-0"
                  >
                    {activeCase.videoGifUrl ? (
                      <>
                        <img 
                          src={activeCase.videoGifUrl} 
                          alt="Mini Footage Preview" 
                          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-200"
                          referrerPolicy="no-referrer"
                        />
                        {!isCaseImage(activeCase) && (
                          <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 flex items-center justify-center transition-colors">
                            <Play className="h-2 w-2 text-white fill-white shadow-md group-hover:scale-110 transition-transform" />
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                        <Play className="h-2 w-2 text-slate-400" />
                      </div>
                    )}
                  </div>

                  {/* Subtitle file metadata */}
                  <span className="text-[9px] text-slate-400 font-mono tracking-tight font-medium truncate max-w-full text-center block leading-none" title={activeCase.videoName || "complaint_record.mp4"}>
                    {activeCase.videoName || "complaint_record.mp4"}
                  </span>
                </div>
              </div>

            </div> {/* Closing contents */}
          </div> {/* Closing grid container */}
        </div>

          {/* COMPLAINT PROGRESSION TIMELINE (3 STAGES) */}
          <div className="mt-8 pt-6 border-t border-slate-100 w-full font-sans select-none text-left">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-5">
              <Workflow className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Case Progression Timeline</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 md:p-8 max-w-4xl mx-auto shadow-xs relative">
              <div className="relative w-full">
                {/* Background Track Line */}
                <div className="absolute top-[16px] left-[16.67%] right-[16.67%] h-0.5 bg-slate-200 -translate-y-1/2 z-0" />
                
                {/* Active Progress Track Line */}
                <div 
                  className="absolute top-[16px] left-[16.67%] h-0.5 bg-emerald-500 -translate-y-1/2 z-0 transition-all duration-500" 
                  style={{ 
                    width: activeCase.status === 'CLOSED' ? "66.67%" : "33.33%"
                  }}
                />

                <div className="grid grid-cols-3 relative z-10 w-full">
                  {/* Timeline Step 1: Created */}
                  <div className="flex flex-col items-center text-center">
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center border-4 border-white shadow-sm font-semibold text-xs shrink-0">
                      <Check className="h-4 w-4 stroke-[3px]" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider mt-2.5">Created</span>
                    <span className="text-[9.5px] text-slate-450 font-mono tracking-tight font-semibold mt-1">
                      {getTimelineDates(activeCase.uploadDate, activeCase.status).created}
                    </span>
                  </div>

                  {/* Timeline Step 2: In Process */}
                  <div className="flex flex-col items-center text-center">
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center border-4 border-white shadow-sm font-semibold text-xs shrink-0 relative">
                      {activeCase.status !== 'CLOSED' && (
                        <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-25" />
                      )}
                      <Check className="h-4 w-4 stroke-[3px]" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider mt-2.5">In Process</span>
                    <span className="text-[9.5px] text-slate-450 font-mono tracking-tight font-semibold mt-1">
                      {getTimelineDates(activeCase.uploadDate, activeCase.status).inProcess}
                    </span>
                  </div>

                  {/* Timeline Step 3: Complete */}
                  <div className="flex flex-col items-center text-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center border-4 border-white shadow-sm font-semibold text-xs shrink-0 transition-all duration-300 relative ${
                      activeCase.status === 'CLOSED' 
                        ? 'bg-emerald-500 text-white border-white' 
                        : 'bg-white border-slate-250 text-slate-450'
                    }`}>
                      {activeCase.status === 'CLOSED' ? (
                        <Check className="h-4 w-4 stroke-[3px]" />
                      ) : (
                        <span className="text-[10px] font-extrabold text-slate-400 font-sans">3</span>
                      )}
                    </div>
                    <span className={`text-[11px] font-bold uppercase tracking-wider mt-2.5 ${
                      activeCase.status === 'CLOSED' ? 'text-slate-800' : 'text-slate-400'
                    }`}>Complete</span>
                    <span className="text-[9.5px] text-slate-450 font-mono tracking-tight font-semibold mt-1">
                      {getTimelineDates(activeCase.uploadDate, activeCase.status).complete}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Details: Notes & Logs */}
          <div className="bg-slate-50 border-t border-slate-200 p-6 md:p-8 font-sans flex flex-col gap-6 w-full text-left">
            {/* Observer notes - Entire width of the section, no scrolling */}
            <div className="text-slate-700 text-xs w-full font-sans">
              <div className="space-y-3 text-left font-sans">
                <span className="text-[10px] text-slate-505 font-bold block tracking-wider uppercase flex items-center gap-1.5 font-sans">
                  <AlertTriangle className="h-3.5 w-3.5 text-slate-400 shrink-0 font-sans" />
                  <span>Observer Field Notes</span>
                </span>
                {editMode ? (
                  <textarea
                    value={formComments}
                    onChange={(e) => setFormComments(e.target.value)}
                    placeholder="Enter observer details..."
                    rows={4}
                    className="w-full bg-white border border-slate-200 rounded-2xl p-4 outline-none text-xs text-slate-800 leading-relaxed focus:border-slate-400 font-sans shadow-2xs"
                  />
                ) : (
                  <div className="space-y-3 text-xs leading-relaxed text-slate-700 font-sans h-auto bg-white p-5 rounded-2xl border border-slate-150 shadow-2xs">
                    {activeCase.comments && activeCase.comments.map((cmt, idx) => (
                      <div key={idx} className="flex gap-2.5 items-start font-sans">
                        <span className="text-[10px] font-bold text-blue-500 shrink-0 select-none mt-0.5">•</span>
                        <span className="text-[12px] font-medium text-slate-800 font-sans">{cmt}</span>
                      </div>
                    ))}
                    {(!activeCase.comments || activeCase.comments.length === 0) && (
                      <span className="italic text-slate-400 block py-1 font-sans">No observer notes filed yet.</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* System log toggle panel */}
            <div className="border-t border-slate-200 pt-5 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10.5px] uppercase font-bold text-slate-450 tracking-wider">
                    Secured Signal Database Connection Synchronized
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowSystemLogs(!showSystemLogs);
                    addLog(`${showSystemLogs ? "Deactivated" : "Activated"} active registry telemetry stream display.`);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all shadow-2xs cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5 text-slate-500" />
                  <span>{showSystemLogs ? "Hide System Activity Registry Trace" : "Show System Activity Registry Trace"}</span>
                </button>
              </div>

              {/* Collapsed System Registry Trace Console */}
              {showSystemLogs && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-left font-mono text-xs text-slate-200 space-y-3.5 shadow-md animate-fade-in">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-1">
                    <div className="flex items-center gap-2">
                      <Terminal className="h-4 w-4 text-blue-400 animate-pulse" />
                      <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Live Trace Registry Console</span>
                    </div>
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest bg-slate-800 px-2 py-0.5 rounded">
                      READ_ONLY
                    </span>
                  </div>

                  <div className="space-y-2 h-[120px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                    {consoleLogs.map((log, lIdx) => (
                      <div key={lIdx} className="flex gap-2.5 items-start font-mono text-[11px] text-slate-300 font-sans">
                        <span className="text-blue-450 font-bold select-none shrink-0 font-mono">{`>`}</span>
                        <span className="leading-relaxed font-mono">{log}</span>
                      </div>
                    ))}
                    {consoleLogs.length === 0 && (
                      <div className="text-slate-500 italic">Connected to local database stream safely.</div>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
