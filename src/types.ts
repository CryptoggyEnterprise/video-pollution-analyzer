/**
 * Shared Type Definitions for the Video Pollution Analyzer app
 */

export interface ExtractedFrame {
  index: number;
  timestamp: number;
  dataUrl: string;
  selected: boolean;
}

export interface PollutionFinding {
  frameIndex: number;
  timestampSec: number;
  category: string;
  subCategory: string;
  tag: string;
  severity: "Low" | "Medium" | "High";
  explanation: string;
  confidence: number;
}

export interface CategoryDefinition {
  name: string;
  subCategories: string[];
}

export interface AnalysisResult {
  pollutionDetected: boolean;
  findings: PollutionFinding[];
  overallSummary: string;
  recommendations: string[];
}

export interface FindingFeedback {
  frameIndex: number;
  status: 'confirmed' | 'corrected' | 'pending';
  correctedCategory?: string;
  correctedSubCategory?: string;
  correctedTag?: string;
  correctedSeverity?: string;
  correctedExplanation?: string;
  userNotes?: string;
}

export interface CaseRecord {
  id: string;
  videoGifUrl?: string;
  location: {
    lat: number;
    lng: number;
  };
  address?: string;
  severity?: "Low" | "Medium" | "High";
  uploadDate: string;
  category: string;
  subCategory: string;
  comments: string[];
  analysisResult: AnalysisResult;
  feedbacks?: Record<number, FindingFeedback>;
  videoName?: string;
  status?: 'OPEN' | 'CLOSED';
}

export interface AppState {

  videoFile: File | null;
  videoUrl: string | null;
  duration: number;
  status: 'idle' | 'extracting' | 'ready' | 'analyzing' | 'completed' | 'error';
  progressMsg: string;
  frames: ExtractedFrame[];
  frameStep: number;
  customPrompt: string;
  categories: string[];
  newCategoryInput: string;
  analysisResult: AnalysisResult | null;
  errorMessage: string | null;
  activeFindingIndex: number | null;
  feedbacks: Record<number, FindingFeedback>;
}
