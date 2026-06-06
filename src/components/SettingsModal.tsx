import React, { useState } from "react";
import { X, Sliders, Trash, Plus, Tag } from "lucide-react";
import { CategoryDefinition } from "../types";
import { DEFAULT_PROMPT_GUARDRAILS } from "../utils";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode: boolean;

  frameStep: number;
  setFrameStep: (val: number) => void;

  customPrompt: string;
  setCustomPrompt: (val: string) => void;

  categories: CategoryDefinition[];
  setCategories: (cats: CategoryDefinition[]) => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  isDarkMode,
  frameStep,
  setFrameStep,
  customPrompt,
  setCustomPrompt,
  categories,
  setCategories,
}: SettingsModalProps) {
  const [settingsTab, setSettingsTab] = useState<'parameters' | 'categories'>('parameters');
  const [newCatName, setNewCatName] = useState("");
  const [newCatSubs, setNewCatSubs] = useState("");
  const [inlineSubInput, setInlineSubInput] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const handleCreateCategory = () => {
    if (!newCatName.trim()) return;
    const catName = newCatName.trim().toUpperCase();

    if (categories.some(c => c.name.toUpperCase() === catName)) {
      alert("This category already exists!");
      return;
    }

    const subs = newCatSubs
      .split(",")
      .map(s => s.trim())
      .filter(s => s.length > 0);

    const updated = [...categories, { name: catName, subCategories: subs }];
    setCategories(updated);
    try {
      localStorage.setItem("compliance_categories", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save categories to localStorage:", e);
    }
    setNewCatName("");
    setNewCatSubs("");
  };

  const handleDeleteCategory = (catName: string) => {
    const updated = categories.filter(c => c.name !== catName);
    setCategories(updated);
    try {
      localStorage.setItem("compliance_categories", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save categories to localStorage:", e);
    }
  };

  const handleAddSubCategoryInline = (catName: string) => {
    const inputValue = inlineSubInput[catName] || "";
    if (!inputValue.trim()) return;

    const updated = categories.map(c => {
      if (c.name === catName) {
        if (c.subCategories.some(sub => sub.toLowerCase() === inputValue.trim().toLowerCase())) {
          return c;
        }
        return {
          ...c,
          subCategories: [...c.subCategories, inputValue.trim()]
        };
      }
      return c;
    });

    setCategories(updated);
    try {
      localStorage.setItem("compliance_categories", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save categories to localStorage:", e);
    }
    setInlineSubInput(prev => ({ ...prev, [catName]: "" }));
  };

  const handleRemoveSubCategory = (catName: string, subName: string) => {
    const updated = categories.map(c => {
      if (c.name === catName) {
        return {
          ...c,
          subCategories: c.subCategories.filter(s => s !== subName)
        };
      }
      return c;
    });

    setCategories(updated);
    try {
      localStorage.setItem("compliance_categories", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save categories to localStorage:", e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40 backdrop-blur-xs select-none">
      <div className={`p-6 rounded-2xl border max-w-3xl w-full shadow-2xl animate-fade-in ${
        isDarkMode ? "bg-slate-900 border-slate-800 text-white" : "bg-white border-zinc-100 text-zinc-800"
      }`}>
        <div className="flex items-center justify-between border-b pb-3.5 mb-4 border-slate-100 dark:border-slate-850">
          <h3 className="font-display font-black text-sm flex items-center gap-1.5 uppercase tracking-tight">
            <Sliders className="h-4.5 w-4.5 text-emerald-600" />
            <span>Compliance Calibration Settings</span>
          </h3>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-150 dark:border-slate-800 mb-5 text-[11px] tracking-wider uppercase">
          <button
            type="button"
            onClick={() => setSettingsTab('parameters')}
            className={`pb-2.5 px-4 font-black border-b-2 transition-all cursor-pointer ${
              settingsTab === 'parameters'
                ? "border-emerald-600 text-emerald-600"
                : "border-transparent text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-250"
            }`}
          >
            Engine Parameters
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('categories')}
            className={`pb-2.5 px-4 font-black border-b-2 transition-all cursor-pointer ${
              settingsTab === 'categories'
                ? "border-emerald-600 text-emerald-600"
                : "border-transparent text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-250"
            }`}
          >
            Category Taxonomy Map
          </button>
        </div>

        {/* TAB ONE: Parameters */}
        {settingsTab === 'parameters' && (
          <div className="space-y-4 text-left">
            <div className="space-y-1.5">
              <label className="text-[10.5px] font-extrabold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest">Drone Frame Step Interval</label>
              <select
                value={frameStep}
                onChange={(e) => {
                  const val = parseInt(e.target.value);
                  setFrameStep(val);
                  localStorage.setItem("compliance_frame_step", val.toString());
                }}
                className={`w-full text-xs p-2.5 rounded-xl border outline-none focus:border-emerald-600 select-none cursor-pointer ${
                  isDarkMode ? "border-slate-800 bg-slate-950 text-white" : "border-zinc-200 bg-white text-zinc-800"
                }`}
              >
                <option value={4} className="dark:bg-slate-900 text-zinc-800 dark:text-white">4 Frames (~0.13s) — Precise, heavy sequence</option>
                <option value={8} className="dark:bg-slate-900 text-zinc-800 dark:text-white">8 Frames (~0.27s) — Standard compliance baseline</option>
                <option value={12} className="dark:bg-slate-900 text-zinc-800 dark:text-white">12 Frames (~0.40s) — Mid resolution speed scan</option>
                <option value={16} className="dark:bg-slate-900 text-zinc-800 dark:text-white">16 Frames (~0.53s) — Sparse low token scan</option>
              </select>
              <p className="text-[10px] text-zinc-400 leading-normal">
                Define density of visual frame sequence. A higher rate sends more contextual frames to Gemini for analysis, improving reliability on swift compliance alarms.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10.5px] font-extrabold text-zinc-500 dark:text-zinc-400 uppercase tracking-widest">Core Intelligence Prompt Rules (Instructions)</label>
                <button
                  onClick={() => {
                    setCustomPrompt(DEFAULT_PROMPT_GUARDRAILS);
                    localStorage.setItem("compliance_custom_prompt", DEFAULT_PROMPT_GUARDRAILS);
                  }}
                  type="button"
                  className="text-[10px] font-bold text-emerald-600 hover:underline cursor-pointer"
                >
                  Reset defaults
                </button>
              </div>
              <textarea
                value={customPrompt}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomPrompt(val);
                  localStorage.setItem("compliance_custom_prompt", val);
                }}
                rows={8}
                className={`w-full text-xs p-3 font-mono rounded-xl outline-none focus:border-emerald-600 min-h-[160px] leading-relaxed ${
                  isDarkMode ? "border-slate-800 bg-slate-950 text-white" : "border-zinc-200 bg-white text-zinc-800"
                }`}
                placeholder="Insert drone rules..."
              />
              <p className="text-[10px] text-zinc-400 leading-normal">
                Instruct Gemini exactly how to flag, categorize, assess, and recommend solutions for airborne smoke, stubble burnings, or barren land dust pools.
              </p>
            </div>
          </div>
        )}

        {/* TAB TWO: Categories */}
        {settingsTab === 'categories' && (
          <div className="space-y-4">
            <div className="text-left space-y-1">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-350">Category &amp; Sub-category Taxonomy</p>
              <p className="text-[10.5px] text-zinc-400 leading-normal">
                Define primary categories and subcategories which the AI model must identify. Newly defined paths are instantly sent during image analyses.
              </p>
            </div>

            {/* Categories scrolling list */}
            <div className="max-h-[280px] overflow-y-auto pr-1.5 space-y-3.5">
              {categories.map((cat) => (
                <div
                  key={cat.name}
                  style={{ contentVisibility: 'auto' }}
                  className="p-3 rounded-xl border border-zinc-200 dark:border-slate-800 bg-zinc-50/50 dark:bg-slate-900/50 space-y-2.5 text-left"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-sans font-extrabold text-[11px] uppercase tracking-wider text-emerald-650 dark:text-emerald-450">
                      <Tag className="h-3.5 w-3.5 text-emerald-500/70" />
                      <span>{cat.name}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteCategory(cat.name)}
                      type="button"
                      title="Delete Category"
                      className="text-zinc-400 hover:text-rose-600 p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Sub-categories row */}
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {cat.subCategories.map((sub) => (
                      <span
                        key={sub}
                        className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-slate-950 border border-zinc-200 dark:border-slate-750 text-zinc-650 dark:text-zinc-350"
                      >
                        <span>{sub}</span>
                        <button
                          onClick={() => handleRemoveSubCategory(cat.name, sub)}
                          type="button"
                          className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100 h-3.5 w-3.5 flex items-center justify-center rounded-full hover:bg-zinc-100 dark:hover:bg-slate-800 cursor-pointer font-extrabold text-[12px] focus:outline-none"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                    {cat.subCategories.length === 0 && (
                      <span className="text-[10px] text-zinc-400 italic">No subcategories defined for this branch.</span>
                    )}
                  </div>

                  {/* Quick inline subcategory addition form */}
                  <div className="pt-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="add sub-category..."
                      value={inlineSubInput[cat.name] || ""}
                      onChange={(e) => setInlineSubInput(prev => ({ ...prev, [cat.name]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSubCategoryInline(cat.name);
                        }
                      }}
                      className="text-[11px] px-2.5 py-1 bg-white dark:bg-slate-950 border border-zinc-200 dark:border-slate-805 rounded-xl outline-none focus:border-emerald-600 flex-1 min-w-[150px]"
                    />
                    <button
                      onClick={() => handleAddSubCategoryInline(cat.name)}
                      type="button"
                      className="px-3 py-1 bg-emerald-50 dark:bg-emerald-950/20 hover:bg-emerald-100 text-emerald-650 hover:text-emerald-700 dark:text-emerald-450 border border-emerald-200/50 rounded-xl text-[10px] font-bold cursor-pointer transition-colors"
                    >
                      + Add Sub
                    </button>
                  </div>
                </div>
              ))}
              {categories.length === 0 && (
                <div className="py-6 text-center text-xs italic text-zinc-450">
                  No categories registered yet. Use the tool below to build one.
                </div>
              )}
            </div>

            {/* Category Addition Form at bottom */}
            <div className="p-4 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-900/60 bg-emerald-50/10 dark:bg-emerald-950/5 space-y-3 text-left">
              <span className="text-[10.5px] font-extrabold uppercase text-emerald-700 dark:text-emerald-450 tracking-wider flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Create Custom Category</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9.5px] font-extrabold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">Category Name</label>
                  <input
                    type="text"
                    placeholder="e.g., METHANE LEAKS"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-zinc-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl outline-none focus:border-emerald-600 text-zinc-800 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9.5px] font-extrabold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest">Sub-categories (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="e.g., Pipeline Leak, Tank Haze"
                    value={newCatSubs}
                    onChange={(e) => setNewCatSubs(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-zinc-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-xl outline-none focus:border-emerald-600 text-zinc-800 dark:text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  onClick={handleCreateCategory}
                  type="button"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs cursor-pointer select-none transition-all flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" />
                  <span>Create New Category</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="bg-emerald-600 text-white hover:bg-emerald-700 px-5 py-2 rounded-xl text-xs font-bold shadow-sm cursor-pointer hover:scale-[1.01] transition-transform"
          >
            Apply &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
}
