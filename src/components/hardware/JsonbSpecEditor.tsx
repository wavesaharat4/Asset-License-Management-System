"use client";

import { Plus, Trash2 } from "lucide-react";

interface JsonbSpecEditorProps {
  specs: Array<{ key: string; value: string }>;
  onChange: (next: Array<{ key: string; value: string }>) => void;
}

export function JsonbSpecEditor({ specs, onChange }: JsonbSpecEditorProps) {
  function updateRow(index: number, field: "key" | "value", val: string) {
    const next = specs.map((item, idx) =>
      idx === index ? { ...item, [field]: val } : item
    );
    onChange(next);
  }

  function addRow() {
    onChange([...specs, { key: "", value: "" }]);
  }

  function removeRow(index: number) {
    onChange(specs.filter((_, idx) => idx !== index));
  }

  return (
    <div className="surface-subtle p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-slate-800">
          Technical Specifications (สเปกทางเทคนิค)
        </div>
        <button
          type="button"
          onClick={addRow}
          className="btn-secondary px-2.5 py-1 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Spec
        </button>
      </div>

      {specs.length === 0 ? (
        <div className="text-xs text-slate-500 py-2 text-center">
          No specifications added yet
        </div>
      ) : (
        <div className="space-y-2">
          {specs.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <input
                type="text"
                value={row.key}
                onChange={(e) => updateRow(idx, "key", e.target.value)}
                placeholder="Key (e.g. CPU)"
                className="input-dark col-span-5 py-1.5 text-xs font-mono"
              />
              <input
                type="text"
                value={row.value}
                onChange={(e) => updateRow(idx, "value", e.target.value)}
                placeholder="Value (e.g. Core i7)"
                className="input-dark col-span-6 py-1.5 text-xs"
              />
              <div className="col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/90 bg-white/85 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                  title="Remove"
                  aria-label={`Remove specification ${row.key || idx + 1}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
