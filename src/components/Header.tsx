import React from "react";
import { Settings, Video, Database, Sun, Moon } from "lucide-react";

interface HeaderProps {
  onToggleSettings: () => void;
  currentView: 'analyzer' | 'dashboard';
  onViewChange: (view: 'analyzer' | 'dashboard') => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

export function Header({
  onToggleSettings,
  currentView,
  onViewChange,
  isDarkMode,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header id="app-header" className="border-b border-zinc-200 bg-white dark:bg-slate-900 dark:border-slate-850 py-4 px-6 sticky top-0 z-50 shadow-xs transition-colors duration-200">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="font-sans text-base font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">
            Monitor Backend - Detect Pollution Sources
          </h1>
        </div>

        {/* High contrast visual navigation switcher & Settings & Dark Mode Toggle */}
        <div className="flex items-center gap-4">
          <div className="bg-zinc-100 dark:bg-slate-800 p-0.5 rounded-lg flex items-center select-none">
            <button
              onClick={() => onViewChange('analyzer')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                currentView === 'analyzer'
                  ? "bg-white dark:bg-slate-950 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Inspector</span>
            </button>
            <button
              onClick={() => onViewChange('dashboard')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                currentView === 'dashboard'
                  ? "bg-white dark:bg-slate-950 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </button>
          </div>

          {/* Theme Toggle Button */}
          <button
            onClick={onToggleTheme}
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDarkMode ? <Sun className="h-5 w-5 text-amber-500" /> : <Moon className="h-5 w-5" />}
          </button>

          <button
            onClick={onToggleSettings}
            title="Calibration Diagnostics"
            className="text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            id="disguised-settings-trigger"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}


