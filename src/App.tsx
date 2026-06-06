import React, { useState, useEffect } from "react";
import { Header } from "./components/Header";
import { CasesDashboard } from "./components/CasesDashboard";
import { VisualScanner } from "./components/VisualScanner";
import { SettingsModal } from "./components/SettingsModal";
import { DEFAULT_PROMPT_GUARDRAILS, DEFAULT_CATEGORIES } from "./utils";
import { CategoryDefinition } from "./types";

export default function App() {
  const [currentView, setCurrentView] = useState<'dashboard' | 'analyzer'>('dashboard');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("theme");
      if (savedTheme) {
        return savedTheme === "dark";
      }
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  const [frameStep, setFrameStep] = useState<number>(() => {
    const saved = localStorage.getItem("compliance_frame_step");
    return saved ? parseInt(saved) : 8;
  });

  const [customPrompt, setCustomPrompt] = useState<string>(() => {
    return localStorage.getItem("compliance_custom_prompt") || DEFAULT_PROMPT_GUARDRAILS;
  });

  const [categories, setCategories] = useState<CategoryDefinition[]>(() => {
    try {
      const stored = localStorage.getItem("compliance_categories");
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_CATEGORIES;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add("dark-mode");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark-mode");
      localStorage.setItem("theme", "light");
    }
  }, [isDarkMode]);

  return (
    <div id="eco-sentinel-app" className={`min-h-screen flex flex-col selection:bg-blue-100 transition-colors duration-200 ${
      isDarkMode ? "bg-slate-950 text-slate-100 dark" : "bg-slate-50 text-slate-800"
    }`}>
      <Header
        onToggleSettings={() => setShowSettings(!showSettings)}
        currentView={currentView}
        onViewChange={(view) => setCurrentView(view)}
        isDarkMode={isDarkMode}
        onToggleTheme={() => setIsDarkMode(!isDarkMode)}
      />

      <main className="flex-grow">
        {currentView === 'dashboard' ? (
          <CasesDashboard categories={categories} isDarkMode={isDarkMode} />
        ) : (
          <VisualScanner
            categories={categories}
            frameStep={frameStep}
            customPrompt={customPrompt}
            onViewCases={() => setCurrentView('dashboard')}
          />
        )}
      </main>

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        isDarkMode={isDarkMode}
        frameStep={frameStep}
        setFrameStep={setFrameStep}
        customPrompt={customPrompt}
        setCustomPrompt={setCustomPrompt}
        categories={categories}
        setCategories={setCategories}
      />
    </div>
  );
}
