#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

function main() {
  const result = runFilterPresetSmoke();
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: filter presets save, apply and delete the current filter state.");
}

function runFilterPresetSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_filter_presets.js\n");
  const sandbox = createSandbox();
  const smokeCode = `
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD,NASDAQ:INTC"), DEFAULT_DATASET_NAME, { saveSymbols: false });
includeFilterLabels = new Set(["ai_infra", "gpu"]);
excludeFilterLabels = new Set(["china"]);
filterMode = "AND";
dashboardMode = null;
syncQueryFromFilters();
els.filterPresetNameInput.value = "AI GPU ex China";
saveCurrentFilterPreset();
if (filterPresets.length !== 1) throw new Error("Preset was not saved.");
const __presetId = filterPresets[0].id;
includeFilterLabels.clear();
excludeFilterLabels.clear();
filterMode = "OR";
els.queryInput.value = "";
dashboardMode = "name_missing";
els.filterPresetSelect.value = __presetId;
applySelectedFilterPreset();
if (filterMode !== "AND") throw new Error("Preset filterMode was not restored.");
if (!includeFilterLabels.has("ai_infra") || !includeFilterLabels.has("gpu")) throw new Error("Preset include labels were not restored.");
if (!excludeFilterLabels.has("china")) throw new Error("Preset exclude labels were not restored.");
if (dashboardMode !== null) throw new Error("Preset dashboardMode was not restored.");
if (!els.queryInput.value.includes("ai_infra") || !els.queryInput.value.includes("NOT china")) throw new Error("Preset query was not restored.");
deleteSelectedFilterPreset();
if (filterPresets.length !== 0) throw new Error("Preset was not deleted.");
globalThis.__smokeFilterPresetResult = {
  savedPresetId: __presetId,
  restoredQuery: els.queryInput.value,
  remainingPresets: filterPresets.length
};
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__smokeFilterPresetResult;
}

function createSandbox() {
  const storage = new Map();
  const elementMap = new Map();
  const documentBody = createMockElement();

  return {
    alert(message) {
      throw new Error(String(message));
    },
    console,
    document: {
      body: documentBody,
      createDocumentFragment() {
        return createMockElement();
      },
      createElement: createMockElement,
      execCommand() {
        return true;
      },
      querySelector(selector) {
        if (!elementMap.has(selector)) elementMap.set(selector, createMockElement());
        return elementMap.get(selector);
      },
      querySelectorAll() {
        return [];
      }
    },
    fetch: async () => {
      throw new Error("fetch disabled in smoke test");
    },
    localStorage: {
      getItem(key) {
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem(key, value) {
        storage.set(key, String(value));
      },
      removeItem(key) {
        storage.delete(key);
      }
    },
    navigator: {},
    window: {
      location: {
        reload() {}
      }
    }
  };
}

function createMockElement() {
  return {
    addEventListener() {},
    appendChild() {},
    classList: {
      contains() {
        return false;
      },
      toggle() {
        return false;
      }
    },
    click() {},
    disabled: false,
    hidden: false,
    innerHTML: "",
    querySelector() {
      return createMockElement();
    },
    querySelectorAll() {
      return [];
    },
    remove() {},
    select() {},
    setAttribute() {},
    style: {},
    textContent: "",
    value: ""
  };
}

main();
