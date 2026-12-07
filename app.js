const SEED_URL = "input/demo-watchlist.txt";
const DEFAULT_DATASET_NAME = "Symbol Library";
const SYMBOLS_STORAGE_KEY = "watchlist-labeler-symbols-v1";
const STORAGE_KEY = "watchlist-labeler-v1";
const THEME_STORAGE_KEY = "watchlist-labeler-theme";
const LABEL_ORDER_STORAGE_KEY = "watchlist-labeler-label-order-v1";
const FILTER_SECTIONS_STORAGE_KEY = "watchlist-labeler-filter-sections-v1";
const COMPANY_NAMES_STORAGE_KEY = "watchlist-labeler-company-names-v1";
const FILTER_PRESETS_STORAGE_KEY = "watchlist-labeler-filter-presets-v1";
const TABLE_SORT_STORAGE_KEY = "watchlist-labeler-table-sort-v1";
const RS_READY_MIN_MEMBERS = 5;
const RS_RESEARCH_MIN_MEMBERS = 2;
const RS_EXPORT_MODE = "rs_handoff";

const QUICK_LABELS = ["software", "gpu", "cpu", "cloud", "fund", "bank", "consumer", "crypto"];
const LABEL_CLUSTERS = [
  { name: "Themes", labels: [...QUICK_LABELS, "semiconductors", "hardware"] },
  { name: "Region", labels: ["region_us", "region_unknown"] },
  { name: "Size", labels: ["size_unknown"] },
  { name: "Status", labels: ["reviewed", "needs_theme_review"] }
];
const LABEL_DISPLAY_NAMES = { region_us: "US market", region_unknown: "Other market", size_unknown: "Size unassigned", gpu: "GPU", cpu: "CPU", needs_theme_review: "Needs review" };
const COMPANY_NAMES = {
  AAPL: "Apple", MSFT: "Microsoft", NVDA: "NVIDIA", AMD: "Advanced Micro Devices",
  INTC: "Intel", GOOGL: "Alphabet", AMZN: "Amazon", JPM: "JPMorgan Chase",
  SPY: "SPDR S&P 500 ETF Trust", QQQ: "Invesco QQQ Trust", BTCUSDT: "Bitcoin / Tether", KO: "Coca-Cola"
};
const SEED_LABELS = {
  "NASDAQ:AAPL": ["hardware:4", "consumer:3"],
  "NASDAQ:MSFT": ["software:4", "cloud:3"],
  "NASDAQ:NVDA": ["gpu:4", "semiconductors:3"],
  "NASDAQ:AMD": ["gpu:3", "cpu:4", "semiconductors:3"],
  "NASDAQ:INTC": ["cpu:4", "semiconductors:3"],
  "NASDAQ:GOOGL": ["software:3", "cloud:3"],
  "NASDAQ:AMZN": ["consumer:3", "cloud:3"],
  "NYSE:JPM": ["bank:4"],
  "AMEX:SPY": ["fund:4"],
  "NASDAQ:QQQ": ["fund:4"],
  "BINANCE:BTCUSDT": ["crypto:4"],
  "NYSE:KO": ["consumer:4"]
};

let symbols = [];
let labelsBySymbol = loadStoredLabels();
let selectedSymbol = null;
let currentDatasetName = DEFAULT_DATASET_NAME;
let undoStack = [];
let activeFilterLabels = new Set();
let filterMode = "AND";
let detailEditing = false;
let lastSavedAt = null;
let hideReviewed = false;
let labelOrder = loadStoredLabelOrder();
let filterSections = loadStoredFilterSections();
let filterIntent = "include";
let includeFilterLabels = new Set();
let excludeFilterLabels = new Set();
let dashboardMode = null;
let customCompanyNames = loadStoredCompanyNames();
let selectedBasketLabel = null;
let basketTierFilter = "all";
let checkedExportSymbols = new Set();
let lastImportSummary = null;
let filterPresets = loadStoredFilterPresets();
let showSelectedOnly = false;
let tableSort = loadStoredTableSort();

const els = {
  datasetName: document.querySelector("#datasetName"),
  totalCount: document.querySelector("#totalCount"),
  shownCount: document.querySelector("#shownCount"),
  labeledCount: document.querySelector("#labeledCount"),
  checkedCount: document.querySelector("#checkedCount"),
  selectedCount: document.querySelector("#selectedCount"),
  savedStatus: document.querySelector("#savedStatus"),
  helpButton: document.querySelector("#helpButton"),
  themeToggleButton: document.querySelector("#themeToggleButton"),
  helpModal: document.querySelector("#helpModal"),
  helpBackdrop: document.querySelector("#helpBackdrop"),
  closeHelpButton: document.querySelector("#closeHelpButton"),
  exportLabelsButton: document.querySelector("#exportLabelsButton"),
  importLabelsInput: document.querySelector("#importLabelsInput"),
  exportFullBackupButton: document.querySelector("#exportFullBackupButton"),
  importFullBackupInput: document.querySelector("#importFullBackupInput"),
  exportBasketsButton: document.querySelector("#exportBasketsButton"),
  exportAllBasketsButton: document.querySelector("#exportAllBasketsButton"),
  exportBasketQualityButton: document.querySelector("#exportBasketQualityButton"),
  exportDataPackButton: document.querySelector("#exportDataPackButton"),
  exportAuditReportButton: document.querySelector("#exportAuditReportButton"),
  exportCurrentBasketButton: document.querySelector("#exportCurrentBasketButton"),
  exportSelectedBasketButton: document.querySelector("#exportSelectedBasketButton"),
  exportUniverseButton: document.querySelector("#exportUniverseButton"),
  exportCompanyNamesButton: document.querySelector("#exportCompanyNamesButton"),
  exportMissingNamesButton: document.querySelector("#exportMissingNamesButton"),
  importCompanyNamesInput: document.querySelector("#importCompanyNamesInput"),
  resetSelectedButton: document.querySelector("#resetSelectedButton"),
  auditSummary: document.querySelector("#auditSummary"),
  filterNeedsReviewButton: document.querySelector("#filterNeedsReviewButton"),
  filterSizeUnknownButton: document.querySelector("#filterSizeUnknownButton"),
  filterNoThemeButton: document.querySelector("#filterNoThemeButton"),
  filterNoRegionButton: document.querySelector("#filterNoRegionButton"),
  filterNoSizeButton: document.querySelector("#filterNoSizeButton"),
  filterLowConfidenceButton: document.querySelector("#filterLowConfidenceButton"),
  filterTooManyLabelsButton: document.querySelector("#filterTooManyLabelsButton"),
  filterUnreviewedButton: document.querySelector("#filterUnreviewedButton"),
  filterMicroCapButton: document.querySelector("#filterMicroCapButton"),
  filterNameMissingButton: document.querySelector("#filterNameMissingButton"),
  clearOrphanLabelsButton: document.querySelector("#clearOrphanLabelsButton"),
  refreshBasketPreviewButton: document.querySelector("#refreshBasketPreviewButton"),
  basketPreviewFindInput: document.querySelector("#basketPreviewFindInput"),
  basketTierFilter: document.querySelector("#basketTierFilter"),
  labelDetailPanel: document.querySelector("#labelDetailPanel"),
  basketPreviewList: document.querySelector("#basketPreviewList"),
  labelOrderList: document.querySelector("#labelOrderList"),
  labelOrderFindInput: document.querySelector("#labelOrderFindInput"),
  resetLabelOrderButton: document.querySelector("#resetLabelOrderButton"),
  filterSectionList: document.querySelector("#filterSectionList"),
  resetFilterSectionsButton: document.querySelector("#resetFilterSectionsButton"),
  sectionAssignmentFindInput: document.querySelector("#sectionAssignmentFindInput"),
  sectionAssignmentList: document.querySelector("#sectionAssignmentList"),
  settingsDataset: document.querySelector("#settingsDataset"),
  settingsTickers: document.querySelector("#settingsTickers"),
  settingsLabeled: document.querySelector("#settingsLabeled"),
  settingsNeedsReview: document.querySelector("#settingsNeedsReview"),
  settingsMissingNames: document.querySelector("#settingsMissingNames"),
  rsHandoffSummary: document.querySelector("#rsHandoffSummary"),
  fileInput: document.querySelector("#fileInput"),
  reloadSeedButton: document.querySelector("#reloadSeedButton"),
  pasteInput: document.querySelector("#pasteInput"),
  parsePasteButton: document.querySelector("#parsePasteButton"),
  importSummary: document.querySelector("#importSummary"),
  queryInput: document.querySelector("#queryInput"),
  clearQueryButton: document.querySelector("#clearQueryButton"),
  exportTxtButton: document.querySelector("#exportTxtButton"),
  exportCsvButton: document.querySelector("#exportCsvButton"),
  selectAllShownButton: document.querySelector("#selectAllShownButton"),
  deselectShownButton: document.querySelector("#deselectShownButton"),
  showSelectedOnlyButton: document.querySelector("#showSelectedOnlyButton"),
  clearSelectionButton: document.querySelector("#clearSelectionButton"),
  selectAllVisibleCheckbox: document.querySelector("#selectAllVisibleCheckbox"),
  copyTvPasteButton: document.querySelector("#copyTvPasteButton"),
  copySelectedTvButton: document.querySelector("#copySelectedTvButton"),
  exportSelectedTxtButton: document.querySelector("#exportSelectedTxtButton"),
  exportSelectedBasketInlineButton: document.querySelector("#exportSelectedBasketInlineButton"),
  copyFilteredTvButton: document.querySelector("#copyFilteredTvButton"),
  exportFilteredTxtButton: document.querySelector("#exportFilteredTxtButton"),
  tableSortSelect: document.querySelector("#tableSortSelect"),
  tableSortDirectionButton: document.querySelector("#tableSortDirectionButton"),
  checkedExportCount: document.querySelector("#checkedExportCount"),
  shownSelectedExportCount: document.querySelector("#shownSelectedExportCount"),
  filteredExportCount: document.querySelector("#filteredExportCount"),
  copyExportStatus: document.querySelector("#copyExportStatus"),
  filteredAuditStrip: document.querySelector("#filteredAuditStrip"),
  undoButton: document.querySelector("#undoButton"),
  rows: document.querySelector("#rows"),
  labelCloud: document.querySelector("#labelCloud"),
  detailSymbol: document.querySelector("#detailSymbol"),
  detailExchange: document.querySelector("#detailExchange"),
  copySymbolButton: document.querySelector("#copySymbolButton"),
  editDetailButton: document.querySelector("#editDetailButton"),
  doneEditButton: document.querySelector("#doneEditButton"),
  markReviewedButton: document.querySelector("#markReviewedButton"),
  markNeedsReviewButton: document.querySelector("#markNeedsReviewButton"),
  nextReviewButton: document.querySelector("#nextReviewButton"),
  hideReviewedButton: document.querySelector("#hideReviewedButton"),
  readOnlyDetail: document.querySelector("#readOnlyDetail"),
  readOnlyLabels: document.querySelector("#readOnlyLabels"),
  readOnlyConfidence: document.querySelector("#readOnlyConfidence"),
  readOnlyNotes: document.querySelector("#readOnlyNotes"),
  filterLabels: document.querySelector("#filterLabels"),
  filterFindInput: document.querySelector("#filterFindInput"),
  clearFilterLabelsButton: document.querySelector("#clearFilterLabelsButton"),
  filterAndButton: document.querySelector("#filterAndButton"),
  filterOrButton: document.querySelector("#filterOrButton"),
  includeModeButton: document.querySelector("#includeModeButton"),
  excludeModeButton: document.querySelector("#excludeModeButton"),
  activeFilterBar: document.querySelector("#activeFilterBar"),
  filterPresetNameInput: document.querySelector("#filterPresetNameInput"),
  saveFilterPresetButton: document.querySelector("#saveFilterPresetButton"),
  filterPresetSelect: document.querySelector("#filterPresetSelect"),
  applyFilterPresetButton: document.querySelector("#applyFilterPresetButton"),
  deleteFilterPresetButton: document.querySelector("#deleteFilterPresetButton"),
  reloadAppButton: document.querySelector("#reloadAppButton"),
  quickLabels: document.querySelector("#quickLabels"),
  editableLabels: document.querySelector("#editableLabels"),
  companyNameInput: document.querySelector("#companyNameInput"),
  saveCompanyNameButton: document.querySelector("#saveCompanyNameButton"),
  newLabelInput: document.querySelector("#newLabelInput"),
  addLabelButton: document.querySelector("#addLabelButton"),
  confidenceInput: document.querySelector("#confidenceInput"),
  confidenceValue: document.querySelector("#confidenceValue"),
  notesInput: document.querySelector("#notesInput")
};

init();

async function init() {
  initTheme();
  bindEvents();
  renderQuickLabels();
  const storedSymbols = loadStoredSymbols();
  if (storedSymbols.length) {
    setSymbols(storedSymbols, DEFAULT_DATASET_NAME);
    return;
  }
  await loadSeed();
}

function bindEvents() {
  els.reloadSeedButton.addEventListener("click", loadSeed);
  els.helpButton.addEventListener("click", openHelp);
  els.themeToggleButton.addEventListener("click", toggleTheme);
  els.helpBackdrop.addEventListener("click", closeHelp);
  els.closeHelpButton.addEventListener("click", closeHelp);
  els.exportLabelsButton.addEventListener("click", exportLabelsJson);
  els.importLabelsInput.addEventListener("change", importLabelsJson);
  els.exportFullBackupButton.addEventListener("click", exportFullBackupJson);
  els.importFullBackupInput.addEventListener("change", importFullBackupJson);
  els.exportBasketsButton.addEventListener("click", exportLabelBasketsJson);
  els.exportAllBasketsButton.addEventListener("click", exportAllLabelBasketsJson);
  els.exportBasketQualityButton.addEventListener("click", exportBasketQualityJson);
  els.exportDataPackButton.addEventListener("click", exportDataPackJson);
  els.exportAuditReportButton.addEventListener("click", exportAuditReportJson);
  els.exportCurrentBasketButton.addEventListener("click", exportCurrentBasketJson);
  els.exportSelectedBasketButton.addEventListener("click", exportSelectedBasketJson);
  els.exportUniverseButton.addEventListener("click", exportUniverseJson);
  els.exportCompanyNamesButton.addEventListener("click", exportCompanyNamesCsv);
  els.exportMissingNamesButton.addEventListener("click", exportMissingNamesCsv);
  els.importCompanyNamesInput.addEventListener("change", importCompanyNamesCsv);
  els.resetSelectedButton.addEventListener("click", resetSelectedTicker);
  els.filterNeedsReviewButton.addEventListener("click", () => applyDashboardFilter({ include: ["needs_theme_review"] }));
  els.filterSizeUnknownButton.addEventListener("click", () => applyDashboardFilter({ include: ["size_unknown"] }));
  els.filterNoThemeButton.addEventListener("click", () => applyAuditMode("no_theme"));
  els.filterNoRegionButton.addEventListener("click", () => applyAuditMode("no_region"));
  els.filterNoSizeButton.addEventListener("click", () => applyAuditMode("no_size"));
  els.filterLowConfidenceButton.addEventListener("click", () => applyAuditMode("low_confidence"));
  els.filterTooManyLabelsButton.addEventListener("click", () => applyAuditMode("too_many_labels"));
  els.filterUnreviewedButton.addEventListener("click", () => applyDashboardFilter({ exclude: ["reviewed"] }));
  els.filterMicroCapButton.addEventListener("click", () => applyDashboardFilter({ include: ["size_micro"] }));
  els.filterNameMissingButton.addEventListener("click", () => applyAuditMode("name_missing"));
  els.clearOrphanLabelsButton.addEventListener("click", clearOrphanLabels);
  els.refreshBasketPreviewButton.addEventListener("click", renderBasketPreview);
  els.basketPreviewFindInput.addEventListener("input", renderBasketPreview);
  els.basketTierFilter.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      basketTierFilter = button.dataset.basketTierFilter || "all";
      renderBasketPreview();
    });
  });
  els.labelOrderFindInput.addEventListener("input", renderLabelOrderList);
  els.resetLabelOrderButton.addEventListener("click", resetLabelOrder);
  els.resetFilterSectionsButton.addEventListener("click", resetFilterSections);
  els.sectionAssignmentFindInput.addEventListener("input", renderSectionAssignmentList);
  els.fileInput.addEventListener("change", handleFile);
  els.parsePasteButton.addEventListener("click", () => {
    const raw = els.pasteInput.value.trim();
    if (!raw) return;
    importSymbols(raw, "Pasted symbols");
    els.pasteInput.value = "";
  });
  els.queryInput.addEventListener("input", render);
  els.clearQueryButton.addEventListener("click", () => {
    els.queryInput.value = "";
    includeFilterLabels.clear();
    excludeFilterLabels.clear();
    dashboardMode = null;
    render();
  });
  els.clearFilterLabelsButton.addEventListener("click", () => {
    includeFilterLabels.clear();
    excludeFilterLabels.clear();
    dashboardMode = null;
    syncQueryFromFilters();
    render();
  });
  els.filterAndButton.addEventListener("click", () => setFilterMode("AND"));
  els.filterOrButton.addEventListener("click", () => setFilterMode("OR"));
  els.includeModeButton.addEventListener("click", () => setFilterIntent("include"));
  els.excludeModeButton.addEventListener("click", () => setFilterIntent("exclude"));
  els.filterFindInput.addEventListener("input", renderFilterLabels);
  els.saveFilterPresetButton.addEventListener("click", saveCurrentFilterPreset);
  els.applyFilterPresetButton.addEventListener("click", applySelectedFilterPreset);
  els.deleteFilterPresetButton.addEventListener("click", deleteSelectedFilterPreset);
  els.reloadAppButton.addEventListener("click", () => window.location.reload());
  els.exportTxtButton.addEventListener("click", exportFilteredTxt);
  els.exportCsvButton.addEventListener("click", exportFilteredCsv);
  els.selectAllShownButton.addEventListener("click", selectAllShownRows);
  els.deselectShownButton.addEventListener("click", deselectShownRows);
  els.showSelectedOnlyButton.addEventListener("click", toggleShowSelectedOnly);
  els.clearSelectionButton.addEventListener("click", clearCheckedExportSymbols);
  els.selectAllVisibleCheckbox.addEventListener("change", toggleAllShownRowsFromHeader);
  els.copyTvPasteButton.addEventListener("click", copyBestTradingViewLine);
  els.copySelectedTvButton.addEventListener("click", copySelectedTradingViewLine);
  els.exportSelectedTxtButton.addEventListener("click", exportSelectedTradingViewTxt);
  els.exportSelectedBasketInlineButton.addEventListener("click", exportSelectedBasketJson);
  els.copyFilteredTvButton.addEventListener("click", copyFilteredTradingViewLine);
  els.exportFilteredTxtButton.addEventListener("click", exportFilteredTradingViewTxt);
  els.tableSortSelect.addEventListener("change", setTableSortKey);
  els.tableSortDirectionButton.addEventListener("click", toggleTableSortDirection);
  els.undoButton.addEventListener("click", undoLastChange);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.helpModal.hidden) closeHelp();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      undoLastChange();
    }
  });
  els.addLabelButton.addEventListener("click", addCustomLabel);
  els.saveCompanyNameButton.addEventListener("click", saveSelectedCompanyName);
  els.companyNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") saveSelectedCompanyName();
  });
  els.newLabelInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addCustomLabel();
  });
  els.confidenceInput.addEventListener("input", () => {
    els.confidenceValue.textContent = els.confidenceInput.value;
    updateSelectedMeta({ confidence: Number(els.confidenceInput.value) });
  });
  els.notesInput.addEventListener("input", () => updateSelectedMeta({ notes: els.notesInput.value }));
  els.copySymbolButton.addEventListener("click", async () => {
    if (!selectedSymbol) return;
    await copyTextToClipboard(selectedSymbol);
  });
  els.editDetailButton.addEventListener("click", () => {
    detailEditing = true;
    renderDetail();
  });
  els.doneEditButton.addEventListener("click", () => {
    detailEditing = false;
    renderDetail();
  });
  els.markReviewedButton.addEventListener("click", markSelectedReviewed);
  els.markNeedsReviewButton.addEventListener("click", markSelectedNeedsReview);
  els.nextReviewButton.addEventListener("click", selectNextUnreviewed);
  els.hideReviewedButton.addEventListener("click", () => {
    hideReviewed = !hideReviewed;
    render();
  });
}

function initTheme() {
  const storedTheme = localStorage.getItem(THEME_STORAGE_KEY) || "light";
  document.body.classList.toggle("dark-mode", storedTheme === "dark");
  updateThemeButton();
}

function toggleTheme() {
  const isDark = document.body.classList.toggle("dark-mode");
  localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  updateThemeButton();
}

function updateThemeButton() {
  if (!els.themeToggleButton) return;
  els.themeToggleButton.textContent = document.body.classList.contains("dark-mode") ? "Day Mode" : "Night Mode";
}

async function loadSeed() {
  let raw = document.querySelector("#seedWatchlist").textContent.trim();
  if (location.protocol !== "file:") {
    try {
      const response = await fetch(SEED_URL, { cache: "no-store" });
      if (response.ok) raw = await response.text();
    } catch {
      // The embedded list is also available on disk and offline.
    }
  }
  importSymbols(raw, "Bundled watchlist");
}

function handleFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => importSymbols(String(reader.result || ""), file.name || "TradingView file");
  reader.readAsText(file);
  event.target.value = "";
}

function parseSymbols(raw) {
  return parseSymbolInput(raw).symbols;
}

function parseSymbolInput(raw) {
  const normalized = raw
    .split(/[\s,;]+/)
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);

  const seen = new Set();
  const invalidTokens = [];
  const duplicateInputSymbols = [];
  const symbols = [];
  for (const symbol of normalized) {
    if (!/^[A-Z0-9._-]+:[A-Z0-9._-]+$/.test(symbol)) {
      invalidTokens.push(symbol);
      continue;
    }
    if (seen.has(symbol)) {
      duplicateInputSymbols.push(symbol);
      continue;
    }
    seen.add(symbol);
    const [exchange, ticker] = symbol.split(":");
    symbols.push({ symbol, exchange, ticker });
  }
  return {
    symbols,
    summary: {
      totalTokens: normalized.length,
      validCount: symbols.length,
      invalidCount: invalidTokens.length,
      duplicateInputCount: duplicateInputSymbols.length,
      invalidTokens,
      duplicateInputSymbols
    }
  };
}

function importSymbols(raw, source) {
  const parsed = parseSymbolInput(raw);
  mergeSymbols(parsed.symbols, {
    importSummary: parsed.summary,
    source,
    closeAfterImport: false
  });
  renderImportSummary();
}

function setSymbols(nextSymbols, datasetName = DEFAULT_DATASET_NAME, options = {}) {
  symbols = dedupeSymbols(nextSymbols);
  currentDatasetName = datasetName || DEFAULT_DATASET_NAME;
  seedKnownLabels();
  selectedSymbol = symbols[0]?.symbol || null;
  if (options.saveSymbols !== false) saveStoredSymbols();
  render();
}

function mergeSymbols(nextSymbols, options = {}) {
  const previousSelected = selectedSymbol;
  const merged = new Map(symbols.map((row) => [row.symbol, row]));
  const addedRows = [];
  let duplicateUniverseCount = 0;
  for (const row of dedupeSymbols(nextSymbols)) {
    if (merged.has(row.symbol)) {
      duplicateUniverseCount += 1;
      continue;
    }
    merged.set(row.symbol, row);
    addedRows.push(row);
  }
  if (options.importSummary) {
    lastImportSummary = {
      source: options.source || "Import",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      ...options.importSummary,
      addedCount: addedRows.length,
      duplicateUniverseCount
    };
  }
  symbols = [...merged.values()];
  currentDatasetName = DEFAULT_DATASET_NAME;
  seedKnownLabels();
  selectedSymbol = addedRows[0]?.symbol || (previousSelected && merged.has(previousSelected) ? previousSelected : symbols[0]?.symbol || null);
  saveStoredSymbols();
  render();
  if (options.closeAfterImport !== false) closeHelp();
}

function dedupeSymbols(nextSymbols) {
  const seen = new Map();
  for (const row of nextSymbols || []) {
    if (!row?.symbol || seen.has(row.symbol)) continue;
    seen.set(row.symbol, row);
  }
  return [...seen.values()];
}

function seedKnownLabels() {
  for (const row of symbols) {
    const existing = labelsBySymbol[row.symbol];
    if (existing) continue;
    const seed = SEED_LABELS[row.symbol];
    const record = seed ? buildSeedRecord(seed) : { labels: [], confidence: 3, notes: "" };
    mergeLabelEntries(record, getGeneratedLabelEntries(row, Boolean(seed)));
    labelsBySymbol[row.symbol] = record;
  }
  saveStoredLabels();
}

function buildSeedRecord(seed) {
  return {
    labels: seed.map((entry) => {
      const [name, score = "3"] = entry.split(":");
      return { name, score: Number(score) };
    }),
    confidence: 3,
    notes: ""
  };
}

function getGeneratedLabelEntries(row, hasSeed) {
  const entries = [];
  entries.push(["NYSE", "NASDAQ", "AMEX"].includes(row.exchange) ? "region_us:2" : "region_unknown:2");
  entries.push("size_unknown:2");
  if (!hasSeed) {
    entries.push("needs_theme_review:1");
  }
  return entries;
}

function mergeLabelEntries(record, entries) {
  if (!record.labels) record.labels = [];
  const existing = new Map(record.labels.map((label) => [label.name, label]));
  for (const entry of entries) {
    const [name, score = "3"] = entry.split(":");
    if (!name || existing.has(name)) continue;
    const label = { name, score: Number(score) };
    record.labels.push(label);
    existing.set(name, label);
  }
}

function render() {
  const filtered = getFilteredSymbols();
  pruneCheckedExportSymbols();
  els.undoButton.disabled = !undoStack.length;
  els.datasetName.textContent = currentDatasetName;
  els.totalCount.textContent = symbols.length;
  els.shownCount.textContent = filtered.length;
  els.labeledCount.textContent = symbols.filter((row) => getLabelRecord(row.symbol).labels.length).length;
  els.checkedCount.textContent = checkedExportSymbols.size;
  els.selectedCount.textContent = selectedSymbol ? 1 : 0;
  els.savedStatus.textContent = formatSavedStatus();
  updateSettingsStats();
  renderAuditSummary();
  renderRows(filtered);
  renderFilteredAuditStrip(filtered);
  renderExportSelectionStatus(filtered);
  renderTableSortControls();
  renderLabelCloud();
  renderFilterLabels();
  renderFilterPresets();
  renderActiveFilterBar();
  renderDetail();
}

function getFilteredSymbols() {
  let baseSymbols = hideReviewed ? symbols.filter((row) => !hasLabel(row.symbol, "reviewed")) : symbols;
  if (showSelectedOnly) {
    baseSymbols = baseSymbols.filter((row) => checkedExportSymbols.has(row.symbol));
  }
  if (dashboardMode === "no_theme") {
    baseSymbols = baseSymbols.filter(matchesNoThemeAudit);
  }
  if (dashboardMode === "name_missing") {
    baseSymbols = baseSymbols.filter((row) => getCompanyName(row) === "Name not set");
  }
  if (dashboardMode === "no_region") {
    baseSymbols = baseSymbols.filter(matchesNoRegionAudit);
  }
  if (dashboardMode === "no_size") {
    baseSymbols = baseSymbols.filter(matchesNoSizeAudit);
  }
  if (dashboardMode === "low_confidence") {
    baseSymbols = baseSymbols.filter(matchesLowConfidenceAudit);
  }
  if (dashboardMode === "too_many_labels") {
    baseSymbols = baseSymbols.filter(matchesTooManyLabelsAudit);
  }
  const query = els.queryInput.value.trim();
  const filtered = baseSymbols.filter((row) => matchesBuilderFilters(row) && (!query || matchesQuery(row, query)));
  return sortFilteredSymbols(filtered);
}

function sortFilteredSymbols(rows) {
  const order = new Map(symbols.map((row, index) => [row.symbol, index]));
  const direction = tableSort.direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    let result = 0;
    if (tableSort.key === "ticker") {
      result = a.ticker.localeCompare(b.ticker) || a.exchange.localeCompare(b.exchange);
    } else if (tableSort.key === "name") {
      result = getCompanyName(a).localeCompare(getCompanyName(b)) || a.ticker.localeCompare(b.ticker);
    } else if (tableSort.key === "score") {
      result = getPrimaryScore(getLabelRecord(a.symbol).labels) - getPrimaryScore(getLabelRecord(b.symbol).labels) || a.ticker.localeCompare(b.ticker);
    } else {
      result = (order.get(a.symbol) ?? 0) - (order.get(b.symbol) ?? 0);
    }
    return result * direction;
  });
}

function setTableSortKey() {
  tableSort.key = els.tableSortSelect.value;
  if (tableSort.key === "score" && tableSort.direction === "asc") tableSort.direction = "desc";
  saveStoredTableSort();
  render();
}

function toggleTableSortDirection() {
  tableSort.direction = tableSort.direction === "asc" ? "desc" : "asc";
  saveStoredTableSort();
  render();
}

function renderTableSortControls() {
  els.tableSortSelect.value = tableSort.key;
  const isDesc = tableSort.direction === "desc";
  els.tableSortDirectionButton.textContent = isDesc ? "Desc" : "Asc";
  els.tableSortDirectionButton.classList.toggle("active", isDesc);
  els.tableSortDirectionButton.setAttribute("aria-label", `Sort ${isDesc ? "descending" : "ascending"}`);
}

function matchesBuilderFilters(row) {
  const record = getLabelRecord(row.symbol);
  const labelNames = new Set(record.labels.map((label) => label.name));
  const includes = [...includeFilterLabels];
  const excludes = [...excludeFilterLabels];
  if (excludes.some((label) => labelNames.has(label))) return false;
  if (!includes.length) return true;
  if (filterMode === "OR") return includes.some((label) => labelNames.has(label));
  return includes.every((label) => labelNames.has(label));
}

function matchesQuery(row, query) {
  const record = getLabelRecord(row.symbol);
  const haystack = [
    row.symbol,
    row.exchange,
    row.ticker,
    ...record.labels.map((label) => label.name),
    record.notes || ""
  ]
    .join(" ")
    .toLowerCase();

  const orGroups = query
    .toLowerCase()
    .split(/\s+or\s+/i)
    .map((group) => group.trim())
    .filter(Boolean);

  return orGroups.some((group) => {
    const notTerms = [...group.matchAll(/\bnot\s+([a-z0-9_./:-]+)/g)].map((match) => match[1]);
    if (notTerms.some((term) => haystack.includes(term))) return false;

    const cleaned = group.replace(/\bnot\s+[a-z0-9_./:-]+/g, " ");
    const required = cleaned
      .split(/\s*(?:\+|,|\band\b)\s*/i)
      .map((term) => term.trim())
      .filter(Boolean);

    if (!required.length) return true;
    return required.every((term) => haystack.includes(term));
  });
}

function renderRows(rows) {
  els.rows.innerHTML = "";
  if (!rows.length) {
    els.rows.innerHTML = '<div class="empty-state">No symbols match this query.</div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    const record = getLabelRecord(row.symbol);
    const rowElement = document.createElement("div");
    rowElement.className = `ticker-row${row.symbol === selectedSymbol ? " selected" : ""}`;
    rowElement.tabIndex = 0;
    rowElement.setAttribute("role", "button");
    rowElement.addEventListener("click", () => {
      selectedSymbol = row.symbol;
      detailEditing = false;
      render();
    });
    rowElement.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectedSymbol = row.symbol;
      detailEditing = false;
      render();
    });

    const labels = record.labels.length
      ? sortLabelsForDisplay(record.labels).map(renderLabelChip).join("")
      : '<span class="muted">unlabeled</span>';

    const maxScore = getPrimaryScore(record.labels);
    rowElement.innerHTML = `
      <span class="row-check-wrap"><input class="row-check" type="checkbox" aria-label="Select ${escapeHtml(row.symbol)} for TradingView export" data-export-symbol="${escapeHtml(row.symbol)}"${checkedExportSymbols.has(row.symbol) ? " checked" : ""} /></span>
      <span class="symbol"><strong>${escapeHtml(row.ticker)}</strong><span>${escapeHtml(getCompanyName(row))}</span><small>${escapeHtml(row.exchange)}:${escapeHtml(row.ticker)}</small></span>
      <span class="labels-line">${labels}</span>
      <span><span class="score-badge${maxScore >= 4 ? " high" : ""}">${maxScore || "-"}</span></span>
      <span class="notes-cell">${escapeHtml(record.notes || "")}</span>
    `;
    rowElement.querySelector(".row-check").addEventListener("click", (event) => event.stopPropagation());
    rowElement.querySelector(".row-check").addEventListener("change", (event) => {
      const symbol = event.target.dataset.exportSymbol;
      if (event.target.checked) checkedExportSymbols.add(symbol);
      else checkedExportSymbols.delete(symbol);
      renderExportSelectionStatus(getFilteredSymbols());
    });
    fragment.appendChild(rowElement);
  }
  els.rows.appendChild(fragment);
}

function renderFilteredAuditStrip(rows) {
  if (!els.filteredAuditStrip) return;
  const counts = getAuditCountsForRows(rows);
  const items = [
    ["Shown", rows.length, "neutral"],
    ["Needs review", counts.needsReview, "warn"],
    ["Missing names", counts.nameMissing, "warn"],
    ["No theme", counts.noTheme, "warn"],
    ["No region", counts.noRegion, "warn"],
    ["No size", counts.noSize, "warn"],
    ["Low confidence", counts.lowConfidence, "warn"],
    ["Too many labels", counts.tooManyLabels, "warn"]
  ];
  els.filteredAuditStrip.innerHTML = items
    .map(([label, value, tone]) => `<span class="${tone === "warn" && value ? "audit-warn" : ""}"><b>${value}</b>${escapeHtml(label)}</span>`)
    .join("");
}

function getAuditCountsForRows(rows) {
  return {
    needsReview: rows.filter((row) => hasLabel(row.symbol, "needs_theme_review")).length,
    nameMissing: rows.filter((row) => getCompanyName(row) === "Name not set").length,
    noTheme: rows.filter(matchesNoThemeAudit).length,
    noRegion: rows.filter(matchesNoRegionAudit).length,
    noSize: rows.filter(matchesNoSizeAudit).length,
    lowConfidence: rows.filter(matchesLowConfidenceAudit).length,
    tooManyLabels: rows.filter(matchesTooManyLabelsAudit).length
  };
}

function renderExportSelectionStatus(filteredRows = getFilteredSymbols()) {
  const selectedCount = checkedExportSymbols.size;
  const shownSelectedCount = filteredRows.filter((row) => checkedExportSymbols.has(row.symbol)).length;
  els.checkedExportCount.textContent = `${selectedCount} checked`;
  els.shownSelectedExportCount.textContent = `${shownSelectedCount} checked in view`;
  els.filteredExportCount.textContent = `${filteredRows.length} shown`;
  els.copyExportStatus.textContent = selectedCount
    ? "Copy for TradingView uses the checked rows."
    : "With no rows checked, Copy for TradingView copies the filtered rows.";
  els.copyTvPasteButton.disabled = selectedCount === 0 && filteredRows.length === 0;
  els.copySelectedTvButton.disabled = selectedCount === 0;
  els.exportSelectedTxtButton.disabled = selectedCount === 0;
  els.exportSelectedBasketInlineButton.disabled = selectedCount === 0;
  els.exportSelectedBasketButton.disabled = selectedCount === 0;
  els.copyFilteredTvButton.disabled = filteredRows.length === 0;
  els.exportFilteredTxtButton.disabled = filteredRows.length === 0;
  els.clearSelectionButton.disabled = selectedCount === 0;
  els.selectAllShownButton.disabled = filteredRows.length === 0 || shownSelectedCount === filteredRows.length;
  els.deselectShownButton.disabled = shownSelectedCount === 0;
  els.showSelectedOnlyButton.disabled = selectedCount === 0;
  els.showSelectedOnlyButton.classList.toggle("active", showSelectedOnly);
  els.showSelectedOnlyButton.textContent = showSelectedOnly ? "Show all" : "Show checked";
  els.selectAllVisibleCheckbox.disabled = filteredRows.length === 0;
  els.selectAllVisibleCheckbox.checked = filteredRows.length > 0 && shownSelectedCount === filteredRows.length;
  els.selectAllVisibleCheckbox.indeterminate = shownSelectedCount > 0 && shownSelectedCount < filteredRows.length;
}

function pruneCheckedExportSymbols() {
  if (!checkedExportSymbols.size) return;
  const currentSymbols = new Set(symbols.map((row) => row.symbol));
  for (const symbol of checkedExportSymbols) {
    if (!currentSymbols.has(symbol)) checkedExportSymbols.delete(symbol);
  }
}

function selectAllShownRows() {
  for (const row of getFilteredSymbols()) {
    checkedExportSymbols.add(row.symbol);
  }
  render();
}

function toggleAllShownRowsFromHeader(event) {
  if (event.target.checked) {
    selectAllShownRows();
  } else {
    deselectShownRows();
  }
}

function deselectShownRows() {
  for (const row of getFilteredSymbols()) {
    checkedExportSymbols.delete(row.symbol);
  }
  render();
}

function clearCheckedExportSymbols() {
  checkedExportSymbols.clear();
  showSelectedOnly = false;
  render();
}

function toggleShowSelectedOnly() {
  if (!checkedExportSymbols.size) return;
  showSelectedOnly = !showSelectedOnly;
  render();
}

function getCheckedExportRows() {
  return symbols.filter((row) => checkedExportSymbols.has(row.symbol));
}

async function copyBestTradingViewLine() {
  const checkedRows = getCheckedExportRows();
  if (checkedRows.length) {
    await copyRowsTradingViewLine(checkedRows, "checked");
    return;
  }
  await copyRowsTradingViewLine(getFilteredSymbols(), "filtered");
}

async function copySelectedTradingViewLine() {
  await copyRowsTradingViewLine(getCheckedExportRows(), "checked");
}

async function copyFilteredTradingViewLine() {
  await copyRowsTradingViewLine(getFilteredSymbols(), "filtered");
}

function exportSelectedTradingViewTxt() {
  exportRowsTradingViewTxt(getCheckedExportRows(), "selected");
}

function exportFilteredTradingViewTxt() {
  exportRowsTradingViewTxt(getFilteredSymbols(), "filtered");
}

function exportRowsTradingViewTxt(rows, label) {
  if (!rows.length) return;
  const content = rows.map((row) => row.symbol).join(",");
  download(`${safeName(currentDatasetName)}-${label}-${rows.length}.txt`, content, "text/plain");
  els.copyExportStatus.textContent = `Exported ${rows.length} ${label} symbols for TradingView.`;
}

async function copyRowsTradingViewLine(rows, label) {
  const content = rows.map((row) => row.symbol).join(",");
  if (!content) return;
  try {
    await copyTextToClipboard(content);
    els.copyExportStatus.textContent = `Copied ${rows.length} ${label} symbols for TradingView.`;
  } catch (error) {
    els.copyExportStatus.textContent = "Clipboard unavailable. Use Export TXT to save the symbols.";
  }
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function renderLabelCloud() {
  const entries = getAvailableLabels().filter(([label]) => ["theme", "risk"].includes(getLabelType(label)));
  els.labelCloud.innerHTML = entries.length
    ? `<div class="label-cloud-title">Theme List</div>${entries
        .map(
          ([label, count]) =>
            `<button class="theme-list-item${getFilterChipClass(label)}" type="button" data-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><span>${escapeHtml(formatLabelName(label))}</span><strong>${count}</strong></button>`
        )
        .join("")}`
    : '<span class="muted">No theme labels yet.</span>';

  els.labelCloud.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      toggleFilterLabel(button.dataset.label || "");
      render();
    });
  });
}

function renderFilterLabels() {
  const entries = getAvailableLabels();
  const find = els.filterFindInput.value.trim().toLowerCase();
  const labelsByName = new Map(entries);
  const clusteredLabels = new Set();
  const clusters = getFilterSections().map((cluster) => {
    const labels = cluster.labels
      .filter((label) => labelsByName.has(label))
      .filter((label) => !find || label.includes(find))
      .sort(compareLabelNames)
      .map((label) => {
        clusteredLabels.add(label);
        return [label, labelsByName.get(label)];
      });
    return { name: cluster.name, labels };
  }).filter((cluster) => cluster.labels.length);

  const otherLabels = entries.filter(([label]) => !clusteredLabels.has(label) && (!find || label.includes(find)));
  if (otherLabels.length) {
    clusters.push({ name: "Other", labels: otherLabels });
  }

  els.filterLabels.innerHTML = clusters.length
    ? clusters.map(renderFilterCluster).join("")
    : '<span class="muted">No labels match.</span>';

  els.filterLabels.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      toggleFilterLabel(button.dataset.label || "");
      render();
    });
  });
  els.filterAndButton.classList.toggle("active", filterMode === "AND");
  els.filterOrButton.classList.toggle("active", filterMode === "OR");
  els.includeModeButton.classList.toggle("active", filterIntent === "include");
  els.excludeModeButton.classList.toggle("active", filterIntent === "exclude");
}

function renderFilterCluster(cluster) {
  return `
    <div class="filter-cluster">
      <h4>${escapeHtml(cluster.name)}</h4>
      <div class="filter-chip-grid">
        ${cluster.labels
          .map(
            ([label, count]) =>
              `<button class="chip${getFilterChipClass(label)}" type="button" data-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${escapeHtml(formatLabelName(label))} ${count}</button>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderActiveFilterBar() {
  const includeChips = [...includeFilterLabels].map((label) => renderActiveFilterChip(label, "include"));
  const excludeChips = [...excludeFilterLabels].map((label) => renderActiveFilterChip(label, "exclude"));
  const dashboardChips = [];
  const dashboardLabels = {
    no_theme: "No Theme",
    name_missing: "Name Missing",
    no_region: "No Region",
    no_size: "No Size",
    low_confidence: "Low Confidence",
    too_many_labels: "Too Many Labels"
  };
  if (dashboardMode && dashboardLabels[dashboardMode]) {
    dashboardChips.push(`<button class="chip include" type="button" data-dashboard-clear="true">${escapeHtml(dashboardLabels[dashboardMode])} x</button>`);
  }
  if (!includeChips.length && !excludeChips.length && !dashboardChips.length) {
    els.activeFilterBar.hidden = true;
    els.activeFilterBar.innerHTML = "";
    return;
  }
  els.activeFilterBar.hidden = false;
  els.activeFilterBar.innerHTML = `
    ${includeChips.length ? `<div><strong>Include</strong>${includeChips.join("")}</div>` : ""}
    ${excludeChips.length ? `<div><strong>Exclude</strong>${excludeChips.join("")}</div>` : ""}
    ${dashboardChips.length ? `<div><strong>Dashboard</strong>${dashboardChips.join("")}</div>` : ""}
  `;
  els.activeFilterBar.querySelectorAll("button[data-filter-label]").forEach((button) => {
    button.addEventListener("click", () => {
      removeBuilderFilter(button.dataset.filterLabel, button.dataset.filterType);
      render();
    });
  });
  els.activeFilterBar.querySelectorAll("button[data-dashboard-clear]").forEach((button) => {
    button.addEventListener("click", () => {
      dashboardMode = null;
      render();
    });
  });
}

function renderActiveFilterChip(label, type) {
  return `<button class="chip ${type}" type="button" data-filter-type="${type}" data-filter-label="${escapeHtml(label)}" title="Remove ${escapeHtml(label)}">${type === "exclude" ? "NOT " : ""}${escapeHtml(formatLabelName(label))} x</button>`;
}

function renderFilterPresets() {
  if (!els.filterPresetSelect) return;
  const selectedValue = els.filterPresetSelect.value;
  els.filterPresetSelect.innerHTML = filterPresets.length
    ? filterPresets
        .map((preset) => `<option value="${escapeHtml(preset.id)}">${escapeHtml(preset.name)}</option>`)
        .join("")
    : '<option value="">No saved views</option>';
  if (filterPresets.some((preset) => preset.id === selectedValue)) {
    els.filterPresetSelect.value = selectedValue;
  }
  els.applyFilterPresetButton.disabled = !filterPresets.length;
  els.deleteFilterPresetButton.disabled = !filterPresets.length;
}

function saveCurrentFilterPreset() {
  const name = els.filterPresetNameInput.value.trim() || getDefaultFilterPresetName();
  const id = safeName(name);
  const preset = {
    id,
    name,
    query: els.queryInput.value.trim(),
    filterMode,
    includeLabels: [...includeFilterLabels],
    excludeLabels: [...excludeFilterLabels],
    dashboardMode
  };
  const existingIndex = filterPresets.findIndex((item) => item.id === id);
  if (existingIndex >= 0) filterPresets.splice(existingIndex, 1, preset);
  else filterPresets.push(preset);
  filterPresets.sort((a, b) => a.name.localeCompare(b.name));
  els.filterPresetNameInput.value = "";
  saveStoredFilterPresets();
  renderFilterPresets();
  els.filterPresetSelect.value = id;
}

function getDefaultFilterPresetName() {
  const parts = [
    [...includeFilterLabels].map(formatLabelName).join(filterMode === "AND" ? " + " : " OR "),
    [...excludeFilterLabels].map((label) => `NOT ${formatLabelName(label)}`).join(" "),
    els.queryInput.value.trim()
  ].filter(Boolean);
  return parts[0] || "Saved View";
}

function applySelectedFilterPreset() {
  const preset = filterPresets.find((item) => item.id === els.filterPresetSelect.value);
  if (!preset) return;
  filterMode = preset.filterMode === "OR" ? "OR" : "AND";
  includeFilterLabels = new Set((preset.includeLabels || []).filter(Boolean));
  excludeFilterLabels = new Set((preset.excludeLabels || []).filter(Boolean));
  dashboardMode = preset.dashboardMode || null;
  els.queryInput.value = preset.query || "";
  render();
}

function deleteSelectedFilterPreset() {
  const presetId = els.filterPresetSelect.value;
  filterPresets = filterPresets.filter((preset) => preset.id !== presetId);
  saveStoredFilterPresets();
  renderFilterPresets();
}

function removeBuilderFilter(labelName, type) {
  const target = type === "exclude" ? excludeFilterLabels : includeFilterLabels;
  target.delete(labelName);
  syncQueryFromFilters();
}

function getAvailableLabels() {
  const counts = new Map();
  for (const row of symbols) {
    for (const label of getLabelRecord(row.symbol).labels) {
      counts.set(label.name, (counts.get(label.name) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => compareLabelNames(a[0], b[0]) || b[1] - a[1]);
}

function toggleFilterLabel(labelName) {
  if (!labelName) return;
  const activeSet = filterIntent === "include" ? includeFilterLabels : excludeFilterLabels;
  const otherSet = filterIntent === "include" ? excludeFilterLabels : includeFilterLabels;
  if (activeSet.has(labelName)) {
    activeSet.delete(labelName);
  } else {
    activeSet.add(labelName);
    otherSet.delete(labelName);
  }
  syncQueryFromFilters();
}

function getFilterChipClass(labelName) {
  if (includeFilterLabels.has(labelName)) return " active include";
  if (excludeFilterLabels.has(labelName)) return " active exclude";
  return "";
}

function setFilterMode(nextMode) {
  filterMode = nextMode;
  syncQueryFromFilters();
  render();
}

function setFilterIntent(nextIntent) {
  filterIntent = nextIntent;
  renderFilterLabels();
}

function syncQueryFromFilters() {
  const included = [...includeFilterLabels].join(filterMode === "AND" ? " + " : " OR ");
  const excluded = [...excludeFilterLabels].map((label) => `NOT ${label}`).join(" ");
  els.queryInput.value = [included, excluded].filter(Boolean).join(" ");
}

function renderQuickLabels() {
  els.quickLabels.innerHTML = QUICK_LABELS.map(
    (label) => `<button class="chip" type="button" data-label="${label}" title="${label}">${escapeHtml(formatLabelName(label))}</button>`
  ).join("");
  els.quickLabels.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => toggleQuickLabel(button.dataset.label));
  });
}

function renderDetail() {
  const row = symbols.find((item) => item.symbol === selectedSymbol);
  document.querySelectorAll(".edit-panel").forEach((panel) => {
    panel.hidden = !detailEditing;
  });
  els.readOnlyDetail.hidden = detailEditing;
  els.editDetailButton.hidden = detailEditing || !row;
  els.doneEditButton.hidden = !detailEditing || !row;

  if (!row) {
    els.detailSymbol.textContent = "No selection";
    els.detailExchange.textContent = "Pick a row to inspect labels.";
    els.editableLabels.innerHTML = "";
    els.notesInput.value = "";
    els.readOnlyLabels.innerHTML = '<span class="muted">No selection.</span>';
    els.readOnlyConfidence.textContent = "-";
    els.readOnlyNotes.textContent = "";
    return;
  }

  const record = getLabelRecord(row.symbol);
  els.detailSymbol.textContent = row.symbol;
  els.detailSymbol.textContent = row.ticker;
  els.detailExchange.textContent = `${getCompanyName(row)} / ${row.exchange}:${row.ticker}`;
  els.confidenceInput.value = record.confidence || 3;
  els.confidenceValue.textContent = record.confidence || 3;
  els.notesInput.value = record.notes || "";
  els.companyNameInput.value = getCompanyName(row) === "Name not set" ? "" : getCompanyName(row);
  els.readOnlyConfidence.textContent = record.confidence || 3;
  els.readOnlyNotes.textContent = record.notes || "No notes yet.";
  els.readOnlyLabels.innerHTML = record.labels.length ? renderLabelGroups(record.labels) : '<span class="muted">No labels on this symbol.</span>';
  els.markReviewedButton.classList.toggle("active", hasLabel(row.symbol, "reviewed"));
  els.markNeedsReviewButton.classList.toggle("active", hasLabel(row.symbol, "needs_theme_review"));
  els.hideReviewedButton.classList.toggle("active", hideReviewed);
  els.hideReviewedButton.textContent = hideReviewed ? "Show Reviewed" : "Hide Reviewed";

  const activeLabels = new Set(record.labels.map((label) => label.name));
  els.quickLabels.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", activeLabels.has(button.dataset.label));
  });

  els.editableLabels.innerHTML = record.labels.length
    ? record.labels
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(
          (label) => `
            <div class="label-editor" data-label="${escapeHtml(label.name)}">
              <span class="chip active" title="${escapeHtml(label.name)}">${escapeHtml(formatLabelName(label.name))}</span>
              <input type="number" min="0" max="4" step="1" value="${label.score}" aria-label="${escapeHtml(label.name)} score" />
              <button type="button" aria-label="Remove ${escapeHtml(label.name)}">x</button>
            </div>
          `
        )
        .join("")
    : '<span class="muted">No labels on this symbol.</span>';

  els.editableLabels.querySelectorAll(".label-editor").forEach((editor) => {
    const labelName = editor.dataset.label;
    editor.querySelector("input").addEventListener("input", (event) => {
      setLabelScore(labelName, Number(event.target.value));
    });
    editor.querySelector("button").addEventListener("click", () => removeLabel(labelName));
  });
}

function toggleQuickLabel(labelName) {
  if (!selectedSymbol || !labelName) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  const existing = record.labels.find((label) => label.name === labelName);
  if (existing) {
    record.labels = record.labels.filter((label) => label.name !== labelName);
  } else {
    record.labels.push({ name: labelName, score: 3 });
  }
  labelsBySymbol[selectedSymbol] = record;
  saveStoredLabels();
  render();
}

function addCustomLabel() {
  if (!selectedSymbol) return;
  const labelName = normalizeLabel(els.newLabelInput.value);
  if (!labelName) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  if (!record.labels.some((label) => label.name === labelName)) {
    record.labels.push({ name: labelName, score: 3 });
  }
  labelsBySymbol[selectedSymbol] = record;
  els.newLabelInput.value = "";
  saveStoredLabels();
  render();
}

function setLabelScore(labelName, score) {
  if (!selectedSymbol) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  const label = record.labels.find((item) => item.name === labelName);
  if (label) label.score = clamp(score, 0, 4);
  labelsBySymbol[selectedSymbol] = record;
  saveStoredLabels();
  renderRows(getFilteredSymbols());
  renderLabelCloud();
}

function removeLabel(labelName) {
  if (!selectedSymbol) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  record.labels = record.labels.filter((label) => label.name !== labelName);
  labelsBySymbol[selectedSymbol] = record;
  saveStoredLabels();
  render();
}

function updateSelectedMeta(nextValues) {
  if (!selectedSymbol) return;
  pushUndoSnapshot();
  labelsBySymbol[selectedSymbol] = { ...getLabelRecord(selectedSymbol), ...nextValues };
  saveStoredLabels();
  renderRows(getFilteredSymbols());
}

function markSelectedReviewed() {
  if (!selectedSymbol) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  removeLabelFromRecord(record, "needs_theme_review");
  addOrUpdateLabel(record, "reviewed", 2);
  labelsBySymbol[selectedSymbol] = record;
  saveStoredLabels();
  render();
}

function markSelectedNeedsReview() {
  if (!selectedSymbol) return;
  pushUndoSnapshot();
  const record = getLabelRecord(selectedSymbol);
  removeLabelFromRecord(record, "reviewed");
  addOrUpdateLabel(record, "needs_theme_review", 1);
  labelsBySymbol[selectedSymbol] = record;
  saveStoredLabels();
  render();
}

function selectNextUnreviewed() {
  if (!symbols.length) return;
  const startIndex = Math.max(0, symbols.findIndex((row) => row.symbol === selectedSymbol));
  const ordered = [...symbols.slice(startIndex + 1), ...symbols.slice(0, startIndex + 1)];
  const next = ordered.find((row) => !hasLabel(row.symbol, "reviewed"));
  if (!next) return;
  selectedSymbol = next.symbol;
  detailEditing = false;
  render();
}

function addOrUpdateLabel(record, name, score) {
  if (!record.labels) record.labels = [];
  const existing = record.labels.find((label) => label.name === name);
  if (existing) {
    existing.score = score;
    return;
  }
  record.labels.push({ name, score });
}

function removeLabelFromRecord(record, name) {
  record.labels = (record.labels || []).filter((label) => label.name !== name);
}

function hasLabel(symbol, name) {
  return getLabelRecord(symbol).labels.some((label) => label.name === name);
}

function pushUndoSnapshot() {
  undoStack.push(JSON.stringify(labelsBySymbol));
  if (undoStack.length > 50) undoStack.shift();
  els.undoButton.disabled = false;
}

function undoLastChange() {
  const snapshot = undoStack.pop();
  if (!snapshot) return;
  labelsBySymbol = JSON.parse(snapshot);
  saveStoredLabels();
  render();
}

function getLabelRecord(symbol) {
  return labelsBySymbol[symbol] || { labels: [], confidence: 3, notes: "" };
}

function loadStoredLabels() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function loadStoredSymbols() {
  try {
    const storedSymbols = parseSymbolList(JSON.parse(localStorage.getItem(SYMBOLS_STORAGE_KEY) || "[]"));
    if (storedSymbols.length) return storedSymbols;
    return parseSymbolList(Object.keys(labelsBySymbol || {}));
  } catch {
    return parseSymbolList(Object.keys(labelsBySymbol || {}));
  }
}

function parseSymbolList(value) {
  if (Array.isArray(value)) {
    return parseSymbols(
      value
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item.symbol === "string") return item.symbol;
          return "";
        })
        .join(",")
    );
  }
  if (typeof value === "string") return parseSymbols(value);
  return [];
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function saveStoredSymbols() {
  localStorage.setItem(SYMBOLS_STORAGE_KEY, JSON.stringify(symbols.map((row) => row.symbol)));
}

function loadStoredLabelOrder() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LABEL_ORDER_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredCompanyNames() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COMPANY_NAMES_STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function loadStoredFilterPresets() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FILTER_PRESETS_STORAGE_KEY) || "[]");
    return normalizeFilterPresets(parsed);
  } catch {
    return [];
  }
}

function loadStoredTableSort() {
  try {
    return normalizeTableSort(JSON.parse(localStorage.getItem(TABLE_SORT_STORAGE_KEY) || "{}"));
  } catch {
    return normalizeTableSort({});
  }
}

function normalizeTableSort(value) {
  const validKeys = new Set(["input", "ticker", "name", "score"]);
  const key = validKeys.has(value?.key) ? value.key : "input";
  return {
    key,
    direction: value?.direction === "desc" ? "desc" : "asc"
  };
}

function normalizeFilterPresets(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((preset) => preset && typeof preset === "object")
    .map((preset) => {
      const name = String(preset.name || "Saved View").trim() || "Saved View";
      return {
        id: safeName(preset.id || name),
        name,
        query: String(preset.query || ""),
        filterMode: preset.filterMode === "OR" ? "OR" : "AND",
        includeLabels: Array.isArray(preset.includeLabels) ? preset.includeLabels.filter(Boolean).map((label) => normalizeLabel(String(label))) : [],
        excludeLabels: Array.isArray(preset.excludeLabels) ? preset.excludeLabels.filter(Boolean).map((label) => normalizeLabel(String(label))) : [],
        dashboardMode: preset.dashboardMode || null
      };
    });
}

function saveStoredCompanyNames() {
  localStorage.setItem(COMPANY_NAMES_STORAGE_KEY, JSON.stringify(customCompanyNames));
}

function saveStoredLabelOrder() {
  localStorage.setItem(LABEL_ORDER_STORAGE_KEY, JSON.stringify(labelOrder));
}

function cloneDefaultFilterSections() {
  return LABEL_CLUSTERS.map((cluster) => ({ name: cluster.name, labels: [...cluster.labels] }));
}

function loadStoredFilterSections() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FILTER_SECTIONS_STORAGE_KEY) || "[]");
    if (!Array.isArray(parsed) || !parsed.length) return cloneDefaultFilterSections();
    return normalizeFilterSections(parsed.map((section) => ({ name: section.name, labels: Array.isArray(section.labels) ? section.labels : [] })));
  } catch {
    return cloneDefaultFilterSections();
  }
}

function normalizeFilterSections(sections) {
  const normalized = [];
  for (const section of sections) {
    if (section.name === "Region & Size") {
      normalized.push({
        name: "Region",
        labels: section.labels.filter((label) => label.startsWith("region_"))
      });
      normalized.push({
        name: "Size",
        labels: section.labels.filter((label) => label.startsWith("size_"))
      });
      normalized.push({
        name: "Status",
        labels: section.labels.filter((label) => ["reviewed", "needs_theme_review"].includes(label))
      });
    } else {
      normalized.push(section);
    }
  }
  const byName = new Map();
  for (const section of normalized) {
    if (!section.labels.length && ["Region", "Size", "Status"].includes(section.name)) continue;
    const existing = byName.get(section.name);
    if (existing) {
      existing.labels = [...new Set([...existing.labels, ...section.labels])];
    } else {
      byName.set(section.name, { name: section.name, labels: [...new Set(section.labels)] });
    }
  }
  return [...byName.values()];
}

function saveStoredFilterSections() {
  localStorage.setItem(FILTER_SECTIONS_STORAGE_KEY, JSON.stringify(filterSections));
}

function saveStoredFilterPresets() {
  localStorage.setItem(FILTER_PRESETS_STORAGE_KEY, JSON.stringify(filterPresets));
}

function saveStoredTableSort() {
  localStorage.setItem(TABLE_SORT_STORAGE_KEY, JSON.stringify(tableSort));
}

function getFilterSections() {
  if (!filterSections.length) filterSections = cloneDefaultFilterSections();
  return filterSections;
}

function saveStoredLabels() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(labelsBySymbol));
  lastSavedAt = new Date();
  if (els.savedStatus) els.savedStatus.textContent = formatSavedStatus();
}

function formatSavedStatus() {
  if (!lastSavedAt) return "loaded";
  return lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function openHelp() {
  updateSettingsStats();
  renderImportSummary();
  renderRsHandoffSummary();
  syncLabelOrderWithCurrentLabels();
  renderLabelOrderList();
  syncFilterSectionsWithCurrentLabels();
  renderFilterSectionList();
  renderSectionAssignmentList();
  renderBasketPreview();
  els.helpModal.hidden = false;
}

function closeHelp() {
  els.helpModal.hidden = true;
}

function renderImportSummary() {
  if (!els.importSummary) return;
  if (!lastImportSummary) {
    els.importSummary.innerHTML = '<p>No import in this session yet.</p>';
    return;
  }
  const summary = lastImportSummary;
  const duplicates = summary.duplicateInputCount + summary.duplicateUniverseCount;
  document.querySelector("#importStatus").textContent = `${summary.addedCount} added · ${duplicates} duplicate${duplicates === 1 ? "" : "s"} · ${summary.invalidCount} invalid`;
  const invalidPreview = summary.invalidTokens.length
    ? `<p>Invalid ignored: ${escapeHtml(summary.invalidTokens.slice(0, 5).join(", "))}${summary.invalidTokens.length > 5 ? "..." : ""}</p>`
    : "";
  els.importSummary.innerHTML = `
    <div class="import-summary-head">
      <strong>${escapeHtml(summary.source)}</strong>
      <span>${escapeHtml(summary.time)}</span>
    </div>
    <dl>
      <div><dt>Input</dt><dd>${summary.totalTokens}</dd></div>
      <div><dt>Valid</dt><dd>${summary.validCount}</dd></div>
      <div><dt>Added</dt><dd>${summary.addedCount}</dd></div>
      <div><dt>Already there</dt><dd>${summary.duplicateUniverseCount}</dd></div>
      <div><dt>Duplicates in input</dt><dd>${summary.duplicateInputCount}</dd></div>
      <div><dt>Invalid</dt><dd>${summary.invalidCount}</dd></div>
    </dl>
    ${invalidPreview}
  `;
}

function updateSettingsStats() {
  if (!els.settingsDataset) return;
  const labeled = symbols.filter((row) => getLabelRecord(row.symbol).labels.length).length;
  const needsReview = symbols.filter((row) => getLabelRecord(row.symbol).labels.some((label) => label.name === "needs_theme_review")).length;
  const missingNames = symbols.filter((row) => getCompanyName(row) === "Name not set").length;
  const orphanLabels = getOrphanLabelSymbols().length;
  els.settingsDataset.textContent = currentDatasetName;
  els.settingsTickers.textContent = symbols.length;
  els.settingsLabeled.textContent = labeled;
  els.settingsNeedsReview.textContent = needsReview;
  els.settingsMissingNames.textContent = orphanLabels ? `${missingNames} / ${orphanLabels} orphan` : missingNames;
}

function renderAuditSummary() {
  if (!els.auditSummary) return;
  const counts = getAuditCounts();
  els.auditSummary.innerHTML = [
    ["Needs review", counts.needsReview],
    ["Name missing", counts.nameMissing],
    ["No theme", counts.noTheme],
    ["No region", counts.noRegion],
    ["No size", counts.noSize],
    ["Low confidence", counts.lowConfidence],
    ["Too many labels", counts.tooManyLabels],
    ["Orphan labels", counts.orphanLabels]
  ]
    .map(([label, count]) => `<div><span>${escapeHtml(label)}</span><strong>${count}</strong></div>`)
    .join("");
}

function renderRsHandoffSummary() {
  if (!els.rsHandoffSummary) return;
  const allBaskets = buildLabelBaskets({ mode: "all" });
  const handoffBaskets = buildLabelBaskets({ mode: RS_EXPORT_MODE });
  const exportSummary = getBasketExportSummary(allBaskets);
  const singletonExcluded = allBaskets.filter((basket) => basket.exportTier === "detail_only" && basket.memberCount <= 1).length;
  const badExcluded = allBaskets.filter((basket) => basket.exportTier === "detail_only" && basket.readiness === "bad").length;
  const validation = validateDataPack(buildDataPackPayload());
  const status = validation.valid ? "Valid" : "Needs fix";
  const statusClass = validation.valid ? "handoff-ok" : "handoff-bad";

  els.rsHandoffSummary.innerHTML = `
    <div class="handoff-status ${statusClass}">
      <span>Data-pack</span>
      <strong>${escapeHtml(status)}</strong>
    </div>
    ${renderHandoffMetric("RS ready", exportSummary.rs_ready || 0)}
    ${renderHandoffMetric("Research", exportSummary.research || 0)}
    ${renderHandoffMetric("Detail-only", exportSummary.detail_only || 0)}
    ${renderHandoffMetric("Exported", handoffBaskets.length)}
    ${renderHandoffMetric("Singletons held back", singletonExcluded)}
    ${renderHandoffMetric("Bad held back", badExcluded)}
    <p>${validation.valid ? "Ready to export." : escapeHtml(validation.errors[0] || "Export contract failed.")}</p>
  `;
}

function renderHandoffMetric(label, value) {
  return `<div><span>${escapeHtml(label)}</span><strong>${value}</strong></div>`;
}

function getAuditCounts() {
  return {
    needsReview: symbols.filter((row) => hasLabel(row.symbol, "needs_theme_review")).length,
    nameMissing: symbols.filter((row) => getCompanyName(row) === "Name not set").length,
    noTheme: symbols.filter(matchesNoThemeAudit).length,
    noRegion: symbols.filter(matchesNoRegionAudit).length,
    noSize: symbols.filter(matchesNoSizeAudit).length,
    lowConfidence: symbols.filter(matchesLowConfidenceAudit).length,
    tooManyLabels: symbols.filter(matchesTooManyLabelsAudit).length,
    orphanLabels: getOrphanLabelSymbols().length
  };
}

function getOrphanLabelSymbols() {
  const activeSymbols = new Set(symbols.map((row) => row.symbol));
  return Object.keys(labelsBySymbol || {}).filter((symbol) => !activeSymbols.has(symbol));
}

function clearOrphanLabels(options = {}) {
  const orphanSymbols = getOrphanLabelSymbols();
  if (!orphanSymbols.length) return 0;
  const shouldConfirm = options.confirm !== false;
  if (shouldConfirm && !window.confirm(`Remove ${orphanSymbols.length} orphan label records that are outside the active Symbol Library?`)) return 0;
  pushUndoSnapshot();
  for (const symbol of orphanSymbols) {
    delete labelsBySymbol[symbol];
  }
  saveStoredLabels();
  render();
  return orphanSymbols.length;
}

function matchesNoThemeAudit(row) {
  return !getLabelRecord(row.symbol).labels.some((label) => ["theme", "risk"].includes(getLabelType(label.name)));
}

function matchesNoRegionAudit(row) {
  const region = getFirstLabelByType(getLabelRecord(row.symbol).labels, "region");
  return !region || region === "region_unknown";
}

function matchesNoSizeAudit(row) {
  const size = getFirstLabelByType(getLabelRecord(row.symbol).labels, "size");
  return !size || size === "size_unknown";
}

function matchesLowConfidenceAudit(row) {
  return (getLabelRecord(row.symbol).confidence || 3) <= 2;
}

function matchesTooManyLabelsAudit(row) {
  const labels = getLabelRecord(row.symbol).labels || [];
  const themeRiskCount = labels.filter((label) => ["theme", "risk"].includes(getLabelType(label.name))).length;
  return themeRiskCount >= 7 || labels.length >= 11;
}

function getAuditFlags(row) {
  const flags = [];
  if (hasLabel(row.symbol, "needs_theme_review")) flags.push("needs_theme_review");
  if (getCompanyName(row) === "Name not set") flags.push("name_missing");
  if (matchesNoThemeAudit(row)) flags.push("no_theme");
  if (matchesNoRegionAudit(row)) flags.push("no_region");
  if (matchesNoSizeAudit(row)) flags.push("no_size");
  if (matchesLowConfidenceAudit(row)) flags.push("low_confidence");
  if (matchesTooManyLabelsAudit(row)) flags.push("too_many_labels");
  return flags;
}

function getThemeOrderLabels() {
  const available = new Set();
  for (const row of symbols) {
    for (const label of getLabelRecord(row.symbol).labels) {
      const type = getLabelType(label.name);
      if (type === "theme" || type === "risk") available.add(label.name);
    }
  }
  return [...available];
}

function syncLabelOrderWithCurrentLabels() {
  const available = getThemeOrderLabels();
  const availableSet = new Set(available);
  const orderedExisting = labelOrder.filter((label) => availableSet.has(label));
  const newLabels = available.filter((label) => !orderedExisting.includes(label)).sort((a, b) => formatLabelName(a).localeCompare(formatLabelName(b)));
  labelOrder = [...orderedExisting, ...newLabels];
  saveStoredLabelOrder();
}

function renderLabelOrderList() {
  if (!els.labelOrderList) return;
  syncLabelOrderWithCurrentLabels();
  const find = els.labelOrderFindInput.value.trim().toLowerCase();
  const visibleLabels = labelOrder.filter((label) => !find || label.includes(find) || formatLabelName(label).toLowerCase().includes(find));
  els.labelOrderList.innerHTML = visibleLabels.length
    ? visibleLabels.map((label) => renderLabelOrderRow(label)).join("")
    : '<span class="muted">No theme labels match.</span>';

  els.labelOrderList.querySelectorAll("button[data-action]").forEach((button) => {
    button.addEventListener("click", () => moveLabelOrder(button.dataset.label, button.dataset.action));
  });
}

function renderLabelOrderRow(label) {
  const index = labelOrder.indexOf(label);
  const count = getLabelCount(label);
  return `
    <div class="label-order-row">
      <span class="order-index">${index + 1}</span>
      <span class="chip label-token label-type-${getLabelType(label)}" title="${escapeHtml(label)}"><span>${escapeHtml(formatLabelName(label))}</span><strong>${count}</strong></span>
      <div class="order-actions">
        <button type="button" data-action="up" data-label="${escapeHtml(label)}">Up</button>
        <button type="button" data-action="down" data-label="${escapeHtml(label)}">Down</button>
      </div>
    </div>
  `;
}

function getLabelCount(labelName) {
  return symbols.reduce((count, row) => count + (hasLabel(row.symbol, labelName) ? 1 : 0), 0);
}

function moveLabelOrder(labelName, action) {
  const index = labelOrder.indexOf(labelName);
  if (index < 0) return;
  const nextIndex = action === "up" ? Math.max(0, index - 1) : Math.min(labelOrder.length - 1, index + 1);
  if (nextIndex === index) return;
  const [label] = labelOrder.splice(index, 1);
  labelOrder.splice(nextIndex, 0, label);
  saveStoredLabelOrder();
  renderLabelOrderList();
  render();
}

function resetLabelOrder() {
  labelOrder = [];
  syncLabelOrderWithCurrentLabels();
  renderLabelOrderList();
  render();
}

function syncFilterSectionsWithCurrentLabels() {
  const sections = getFilterSections();
  const available = getAvailableLabels().map(([label]) => label);
  const assigned = new Set(sections.flatMap((section) => section.labels));
  const unassigned = available.filter((label) => !assigned.has(label));
  if (unassigned.length) {
    let other = sections.find((section) => section.name === "Other");
    if (!other) {
      other = { name: "Other", labels: [] };
      sections.push(other);
    }
    other.labels.push(...unassigned);
  }
  for (const section of sections) {
    section.labels = [...new Set(section.labels)].filter((label) => available.includes(label)).sort(compareLabelNames);
  }
  saveStoredFilterSections();
}

function renderFilterSectionList() {
  if (!els.filterSectionList) return;
  syncFilterSectionsWithCurrentLabels();
  els.filterSectionList.innerHTML = getFilterSections().map((section, index) => renderFilterSectionRow(section, index)).join("");
  els.filterSectionList.querySelectorAll("button[data-section-action]").forEach((button) => {
    button.addEventListener("click", () => moveFilterSection(Number(button.dataset.index), button.dataset.sectionAction));
  });
}

function renderFilterSectionRow(section, index) {
  return `
    <div class="label-order-row">
      <span class="order-index">${index + 1}</span>
      <span><strong>${escapeHtml(section.name)}</strong><small>${section.labels.length} labels</small></span>
      <div class="order-actions">
        <button type="button" data-section-action="up" data-index="${index}">Up</button>
        <button type="button" data-section-action="down" data-index="${index}">Down</button>
      </div>
    </div>
  `;
}

function moveFilterSection(index, action) {
  const nextIndex = action === "up" ? Math.max(0, index - 1) : Math.min(filterSections.length - 1, index + 1);
  if (nextIndex === index) return;
  const [section] = filterSections.splice(index, 1);
  filterSections.splice(nextIndex, 0, section);
  saveStoredFilterSections();
  renderFilterSectionList();
  renderSectionAssignmentList();
  renderFilterLabels();
}

function renderSectionAssignmentList() {
  if (!els.sectionAssignmentList) return;
  syncFilterSectionsWithCurrentLabels();
  const find = els.sectionAssignmentFindInput.value.trim().toLowerCase();
  const labels = getAvailableLabels()
    .map(([label]) => label)
    .filter((label) => !find || label.includes(find) || formatLabelName(label).toLowerCase().includes(find));

  els.sectionAssignmentList.innerHTML = labels.length
    ? labels.map((label) => renderSectionAssignmentRow(label)).join("")
    : '<span class="muted">No labels match.</span>';

  els.sectionAssignmentList.querySelectorAll("select[data-label]").forEach((select) => {
    select.addEventListener("change", () => moveLabelToSection(select.dataset.label, select.value));
  });
}

function renderSectionAssignmentRow(label) {
  const currentSection = getSectionForLabel(label);
  const options = getFilterSections()
    .map((section) => `<option value="${escapeHtml(section.name)}"${section.name === currentSection ? " selected" : ""}>${escapeHtml(section.name)}</option>`)
    .join("");
  return `
    <div class="label-order-row section-assignment-row">
      <span class="order-index">${getLabelCount(label)}</span>
      <span class="chip label-token label-type-${getLabelType(label)}" title="${escapeHtml(label)}"><span>${escapeHtml(formatLabelName(label))}</span><strong>${getLabelCount(label)}</strong></span>
      <select data-label="${escapeHtml(label)}">${options}</select>
    </div>
  `;
}

function getSectionForLabel(labelName) {
  return getFilterSections().find((section) => section.labels.includes(labelName))?.name || "Other";
}

function moveLabelToSection(labelName, sectionName) {
  const sections = getFilterSections();
  for (const section of sections) {
    section.labels = section.labels.filter((label) => label !== labelName);
  }
  let target = sections.find((section) => section.name === sectionName);
  if (!target) {
    target = { name: sectionName, labels: [] };
    sections.push(target);
  }
  target.labels.push(labelName);
  target.labels = [...new Set(target.labels)].sort(compareLabelNames);
  saveStoredFilterSections();
  renderFilterSectionList();
  renderSectionAssignmentList();
  renderFilterLabels();
}

function resetFilterSections() {
  filterSections = cloneDefaultFilterSections();
  syncFilterSectionsWithCurrentLabels();
  renderFilterSectionList();
  renderSectionAssignmentList();
  renderFilterLabels();
}

function applyDashboardFilter({ include = [], exclude = [] }) {
  includeFilterLabels = new Set(include);
  excludeFilterLabels = new Set(exclude);
  dashboardMode = null;
  els.queryInput.value = "";
  syncQueryFromFilters();
  closeHelp();
  render();
}

function applyAuditMode(mode) {
  includeFilterLabels.clear();
  excludeFilterLabels.clear();
  dashboardMode = mode;
  els.queryInput.value = "";
  syncQueryFromFilters();
  closeHelp();
  render();
}

function renderBasketPreview() {
  if (!els.basketPreviewList) return;
  const find = els.basketPreviewFindInput.value.trim().toLowerCase();
  const allBaskets = buildLabelBaskets();
  if (!selectedBasketLabel || !allBaskets.some((basket) => basket.label === selectedBasketLabel)) {
    selectedBasketLabel = allBaskets[0]?.label || null;
  }
  const baskets = allBaskets
    .filter((basket) => basketMatchesExportMode(basket, basketTierFilter))
    .filter((basket) => !find || basket.label.includes(find) || basket.displayName.toLowerCase().includes(find));
  if (baskets.length && !baskets.some((basket) => basket.label === selectedBasketLabel)) {
    selectedBasketLabel = baskets[0].label;
  }
  els.basketTierFilter.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", (button.dataset.basketTierFilter || "all") === basketTierFilter);
  });
  renderLabelDetail(baskets.find((basket) => basket.label === selectedBasketLabel) || baskets[0] || null);
  els.basketPreviewList.innerHTML = baskets.length ? baskets.map(renderBasketPreviewCard).join("") : '<span class="muted">No baskets match.</span>';
  els.basketPreviewList.querySelectorAll("button[data-basket-inspect]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedBasketLabel = button.dataset.basketInspect || null;
      renderBasketPreview();
    });
  });
  els.basketPreviewList.querySelectorAll("button[data-basket-label]").forEach((button) => {
    button.addEventListener("click", () => applyBasketFilter(button.dataset.basketLabel || ""));
  });
}

function renderLabelDetail(basket) {
  if (!els.labelDetailPanel) return;
  if (!basket) {
    els.labelDetailPanel.innerHTML = '<span class="muted">No label basket selected.</span>';
    return;
  }
  const quality = basket.quality;
  const topMembers = basket.members.slice(0, 12);
  els.labelDetailPanel.innerHTML = `
    <div class="label-detail-head">
      <div>
        <p class="eyebrow">Label Detail</p>
        <h4>${escapeHtml(basket.displayName)}</h4>
        <p>${escapeHtml(basket.section)} / ${escapeHtml(basket.type)} / ${escapeHtml(formatExportTier(basket.exportTier))} / ${basket.memberCount} members</p>
      </div>
      <div class="quality-badge quality-${escapeHtml(quality.grade.toLowerCase())}">
        <span>Quality</span>
        <strong>${quality.score}</strong>
        <small>${escapeHtml(quality.grade)}</small>
      </div>
    </div>
    <div class="label-detail-metrics">
      <div><span>Reviewed</span><strong>${quality.reviewedPct}%</strong></div>
      <div><span>Unknown Size</span><strong>${quality.sizeUnknownCount}</strong></div>
      <div><span>Missing Names</span><strong>${quality.nameMissingCount}</strong></div>
      <div><span>Low Conf.</span><strong>${quality.lowConfidenceCount}</strong></div>
      <div><span>Micro Cap</span><strong>${quality.microCapCount}</strong></div>
    </div>
    <div class="label-detail-mix">
      <p><strong>Region:</strong> ${escapeHtml(quality.regionMix || "n/a")}</p>
      <p><strong>Size:</strong> ${escapeHtml(quality.sizeMix || "n/a")}</p>
      ${quality.warnings.length ? `<p class="basket-warning">${escapeHtml(quality.warnings.join(" / "))}</p>` : ""}
    </div>
    <div class="label-detail-actions">
      <button type="button" data-label-detail-open="${escapeHtml(basket.label)}">Open Basket</button>
      <button type="button" data-label-detail-export="${escapeHtml(basket.label)}">Export Label JSON</button>
    </div>
    <div class="label-member-table">
      ${topMembers.map(renderLabelDetailMember).join("")}
    </div>
  `;
  els.labelDetailPanel.querySelector("button[data-label-detail-open]")?.addEventListener("click", () => applyBasketFilter(basket.label));
  els.labelDetailPanel.querySelector("button[data-label-detail-export]")?.addEventListener("click", () => exportLabelBasketJson(basket.label));
}

function renderLabelDetailMember(member) {
  return `
    <div class="label-member-row">
      <strong>${escapeHtml(member.ticker)}</strong>
      <span>${escapeHtml(member.name)}</span>
      <small>${escapeHtml(formatLabelName(member.region || "unknown"))} / ${escapeHtml(formatLabelName(member.size || "unknown"))}</small>
      <b>${member.score}</b>
    </div>
  `;
}

function renderBasketPreviewCard(basket) {
  const topMembers = basket.members.slice(0, 6).map((member) => member.ticker).join(", ");
  const quality = basket.quality;
  return `
    <article class="basket-card${selectedBasketLabel === basket.label ? " active" : ""}">
      <div class="basket-card-head">
        <div>
          <h4>${escapeHtml(basket.displayName)}</h4>
          <p>${escapeHtml(basket.section)} / ${escapeHtml(basket.type)} / ${escapeHtml(formatExportTier(basket.exportTier))}</p>
        </div>
        <strong>${basket.memberCount}</strong>
      </div>
      <dl>
        <div><dt>Quality</dt><dd>${quality.score}</dd></div>
        <div><dt>Reviewed</dt><dd>${quality.reviewedCount}</dd></div>
        <div><dt>Micro cap</dt><dd>${quality.microCapCount}</dd></div>
      </dl>
      <p class="basket-members">${escapeHtml(topMembers || "No members")}</p>
      <p class="basket-members"><strong>Region:</strong> ${escapeHtml(quality.regionMix || "n/a")}</p>
      <p class="basket-members"><strong>Size:</strong> ${escapeHtml(quality.sizeMix || "n/a")}</p>
      ${quality.warnings.length ? `<p class="basket-warning">${escapeHtml(quality.warnings.join(" / "))}</p>` : ""}
      <p class="basket-tier">${basket.includedInRsHandoff ? "RS handoff" : "Detail only"}</p>
      <div class="basket-card-actions">
        <button type="button" data-basket-inspect="${escapeHtml(basket.label)}">Inspect</button>
        <button type="button" data-basket-label="${escapeHtml(basket.label)}">Open</button>
      </div>
    </article>
  `;
}

function formatExportTier(tier) {
  const labels = {
    rs_ready: "RS Ready",
    research: "Research",
    detail_only: "Detail Only"
  };
  return labels[tier] || "Unclassified";
}

function summarizeBasketField(members, field) {
  const counts = new Map();
  for (const member of members) {
    const value = member[field] || "unknown";
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || formatLabelName(a[0]).localeCompare(formatLabelName(b[0])))
    .slice(0, 3)
    .map(([value, count]) => `${formatLabelName(value)} ${count}`)
    .join(", ");
}

function applyBasketFilter(labelName) {
  if (!labelName) return;
  includeFilterLabels = new Set([labelName]);
  excludeFilterLabels.clear();
  dashboardMode = null;
  filterMode = "AND";
  els.queryInput.value = "";
  syncQueryFromFilters();
  closeHelp();
  render();
}

function exportLabelsJson() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    datasetName: currentDatasetName,
    symbols: symbols.map((row) => row.symbol),
    labelsBySymbol,
    labelOrder,
    filterSections,
    filterPresets,
    customCompanyNames,
    tableSort
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-labels.json`, JSON.stringify(payload, null, 2), "application/json");
}

function buildFullBackupPayload() {
  const exportedSymbols = symbols.map((row) => row.symbol);
  return {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-full-backup",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    sourceApp: {
      name: "Watchlist Labeler",
      version: 1
    },
    counts: {
      symbols: exportedSymbols.length,
      labeledSymbols: symbols.filter((row) => getLabelRecord(row.symbol).labels.length).length,
      customCompanyNames: Object.keys(customCompanyNames).length,
      labelOrder: labelOrder.length,
      filterSections: filterSections.length,
      filterPresets: filterPresets.length
    },
    symbols: exportedSymbols,
    labelsBySymbol,
    labelOrder,
    filterSections,
    filterPresets,
    customCompanyNames,
    tableSort,
    theme: document.body.classList.contains("dark-mode") ? "dark" : "light"
  };
}

function exportFullBackupJson() {
  const payload = buildFullBackupPayload();
  const validation = validateFullBackupPayload(payload);
  if (!validation.valid) {
    alert(`Could not export full backup:\n${validation.errors.join("\n")}`);
    return;
  }
  download(`watchlist-labeler-${safeName(currentDatasetName)}-full-backup.json`, JSON.stringify(payload, null, 2), "application/json");
}

function applyFullBackupPayload(payload) {
  const importedSymbols = parseSymbolList(payload.symbols);
  if (importedSymbols.length) {
    symbols = importedSymbols;
    selectedSymbol = symbols[0]?.symbol || null;
  }
  currentDatasetName = payload.datasetName || DEFAULT_DATASET_NAME;
  labelsBySymbol = cloneJson(payload.labelsBySymbol || {});
  labelOrder = Array.isArray(payload.labelOrder) ? [...payload.labelOrder] : [];
  filterSections = Array.isArray(payload.filterSections) ? cloneJson(payload.filterSections) : cloneDefaultFilterSections();
  filterPresets = normalizeFilterPresets(payload.filterPresets || []);
  customCompanyNames = payload.customCompanyNames && typeof payload.customCompanyNames === "object" ? cloneJson(payload.customCompanyNames) : {};
  tableSort = normalizeTableSort(payload.tableSort || {});
  if (payload.theme) {
    document.body.classList.toggle("dark-mode", payload.theme === "dark");
    localStorage.setItem(THEME_STORAGE_KEY, payload.theme === "dark" ? "dark" : "light");
    updateThemeButton();
  }
  seedKnownLabels();
  syncLabelOrderWithCurrentLabels();
  syncFilterSectionsWithCurrentLabels();
  saveStoredLabels();
  saveStoredSymbols();
  saveStoredLabelOrder();
  saveStoredFilterSections();
  saveStoredFilterPresets();
  saveStoredCompanyNames();
  saveStoredTableSort();
}

function importFullBackupJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(String(reader.result || "{}"));
      const validation = validateFullBackupPayload(payload, { allowLegacyLabelsFile: true });
      if (!validation.valid) throw new Error(validation.errors.join("\n"));
      pushUndoSnapshot();
      applyFullBackupPayload(payload);
      render();
      closeHelp();
    } catch (error) {
      alert("Could not import full backup");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function validateFullBackupPayload(payload, options = {}) {
  const errors = [];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, errors: ["Backup must be a JSON object."] };
  }
  const isFullBackup = payload.kind === "watchlist-labeler-full-backup";
  if (!isFullBackup) {
    if (options.allowLegacyLabelsFile && payload.labelsBySymbol && typeof payload.labelsBySymbol === "object") {
      return { valid: true, errors };
    }
    errors.push("kind must be watchlist-labeler-full-backup.");
    return { valid: false, errors };
  }

  if (!payload.schemaVersion) errors.push("Missing schemaVersion.");
  if (!payload.datasetId) errors.push("Missing datasetId.");
  if (!payload.datasetName) errors.push("Missing datasetName.");
  if (!Array.isArray(payload.symbols)) errors.push("symbols must be an array.");
  if (!payload.labelsBySymbol || typeof payload.labelsBySymbol !== "object" || Array.isArray(payload.labelsBySymbol)) errors.push("labelsBySymbol must be an object.");
  if (!Array.isArray(payload.labelOrder)) errors.push("labelOrder must be an array.");
  if (!Array.isArray(payload.filterSections)) errors.push("filterSections must be an array.");
  if (payload.filterPresets !== undefined && !Array.isArray(payload.filterPresets)) errors.push("filterPresets must be an array.");
  if (payload.tableSort !== undefined && (!payload.tableSort || typeof payload.tableSort !== "object" || Array.isArray(payload.tableSort))) errors.push("tableSort must be an object.");
  if (!payload.customCompanyNames || typeof payload.customCompanyNames !== "object" || Array.isArray(payload.customCompanyNames)) errors.push("customCompanyNames must be an object.");
  if (payload.counts && Array.isArray(payload.symbols) && payload.counts.symbols !== payload.symbols.length) errors.push("counts.symbols does not match symbols length.");

  const parsedSymbols = Array.isArray(payload.symbols) ? parseSymbolList(payload.symbols) : [];
  if (Array.isArray(payload.symbols) && parsedSymbols.length !== payload.symbols.length) errors.push("symbols contains invalid or duplicate TradingView symbols.");

  return { valid: !errors.length, errors };
}

function exportLabelBasketsJson() {
  const baskets = buildLabelBaskets({ mode: RS_EXPORT_MODE });
  const allBaskets = buildLabelBaskets({ mode: "all" });
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-label-baskets",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    exportMode: RS_EXPORT_MODE,
    weighting: "equal_weight",
    rules: buildBasketRules(),
    sourceBasketCount: allBaskets.length,
    excludedBasketCount: allBaskets.length - baskets.length,
    basketCount: baskets.length,
    baskets
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-rs-label-baskets.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportAllLabelBasketsJson() {
  const baskets = buildLabelBaskets({ mode: "all" });
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-label-baskets",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    exportMode: "all",
    weighting: "equal_weight",
    rules: buildBasketRules(),
    basketCount: baskets.length,
    baskets
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-all-label-baskets.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportLabelBasketJson(labelName) {
  const basket = buildLabelBasket(labelName);
  if (!basket.members.length) return;
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-label-basket",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    weighting: "equal_weight",
    rules: buildBasketRules(),
    basket
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-${safeName(labelName)}.label-basket.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportBasketQualityJson() {
  const baskets = buildLabelBaskets({ mode: "all" });
  const quality = baskets.map((basket) => ({
    basketId: basket.basketId,
    label: basket.label,
    displayName: basket.displayName,
    section: basket.section,
    type: basket.type,
    memberCount: basket.memberCount,
    exportTier: basket.exportTier,
    includedInRsHandoff: basket.includedInRsHandoff,
    readiness: basket.readiness,
    quality: basket.quality
  }));
  const exportSummary = getBasketExportSummary(baskets);
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-basket-quality",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    rules: buildBasketRules(),
    exportSummary,
    basketCount: quality.length,
    quality
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-basket-quality.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportDataPackJson() {
  const payload = buildDataPackPayload();
  const validation = validateDataPack(payload);
  if (!validation.valid) {
    alert(`Could not export data-pack.json:\n${validation.errors.join("\n")}`);
    return;
  }
  download(`watchlist-labeler-${getDatasetId()}-data-pack.json`, JSON.stringify(payload, null, 2), "application/json");
}

function exportAuditReportJson() {
  const payload = buildAuditReportPayload();
  download(`watchlist-labeler-${getDatasetId()}-audit-report.json`, JSON.stringify(payload, null, 2), "application/json");
}

function buildAuditReportPayload() {
  const allBaskets = buildLabelBaskets({ mode: "all" });
  const handoffBaskets = buildLabelBaskets({ mode: RS_EXPORT_MODE });
  const dataPack = buildDataPackPayload();
  const dataPackValidation = validateDataPack(dataPack);
  const dataPackWarnings = dataPackValidation.warnings || [];
  const exportSummary = getBasketExportSummary(allBaskets);
  const auditCounts = getAuditCounts();
  const labelCount = getAvailableLabels().length;
  const weakBaskets = allBaskets
    .filter((basket) => basket.readiness !== "ready" || basket.quality.warnings.length)
    .sort((a, b) => a.quality.score - b.quality.score || a.memberCount - b.memberCount || a.label.localeCompare(b.label))
    .slice(0, 30)
    .map((basket) => ({
      basketId: basket.basketId,
      label: basket.label,
      displayName: basket.displayName,
      section: basket.section,
      type: basket.type,
      memberCount: basket.memberCount,
      exportTier: basket.exportTier,
      includedInRsHandoff: basket.includedInRsHandoff,
      readiness: basket.readiness,
      score: basket.quality.score,
      warnings: basket.quality.warnings
    }));

  return {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-audit-report",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    sourceApp: {
      name: "Watchlist Labeler",
      version: 1
    },
    counts: {
      symbols: symbols.length,
      labeledSymbols: symbols.filter((row) => getLabelRecord(row.symbol).labels.length).length,
      labels: labelCount,
      customCompanyNames: Object.keys(customCompanyNames).length,
      filterSections: filterSections.length,
      filterPresets: filterPresets.length
    },
    auditCounts,
    rsHandoff: {
      validDataPack: dataPackValidation.valid,
      errors: dataPackValidation.errors,
      warningCount: dataPackWarnings.length,
      warnings: dataPackWarnings.slice(0, 50),
      sourceBasketCount: allBaskets.length,
      exportedBasketCount: handoffBaskets.length,
      excludedBasketCount: allBaskets.length - handoffBaskets.length,
      exportSummary
    },
    dataPackManifest: dataPack.manifest,
    dataPackRevision: dataPack.revision,
    problemSamples: {
      needsReview: summarizeAuditRows((row) => hasLabel(row.symbol, "needs_theme_review")),
      nameMissing: summarizeAuditRows((row) => getCompanyName(row) === "Name not set"),
      noTheme: summarizeAuditRows(matchesNoThemeAudit),
      noRegion: summarizeAuditRows(matchesNoRegionAudit),
      noSize: summarizeAuditRows(matchesNoSizeAudit),
      lowConfidence: summarizeAuditRows(matchesLowConfidenceAudit),
      tooManyLabels: summarizeAuditRows(matchesTooManyLabelsAudit),
      orphanLabels: getOrphanLabelSymbols().slice(0, 50)
    },
    weakBaskets,
    tableSort,
    rules: buildBasketRules()
  };
}

function summarizeAuditRows(predicate, limit = 30) {
  return symbols
    .filter(predicate)
    .slice(0, limit)
    .map((row) => {
      const record = getLabelRecord(row.symbol);
      return {
        symbol: row.symbol,
        ticker: row.ticker,
        exchange: row.exchange,
        name: getCompanyName(row),
        primaryScore: getPrimaryScore(record.labels),
        confidence: record.confidence || 3,
        auditFlags: getAuditFlags(row),
        labels: sortLabelsForDisplay(record.labels).map((label) => ({ name: label.name, score: label.score }))
      };
    });
}

function buildDataPackPayload() {
  const exportedAt = new Date().toISOString();
  const allBaskets = buildLabelBaskets({ mode: "all" });
  const baskets = buildLabelBaskets({ mode: RS_EXPORT_MODE });
  const taxonomy = buildTaxonomy(allBaskets);
  const universeTickers = buildUniverseTickers();
  const sourceSymbols = symbols.map((row) => row.symbol);
  const universe = {
    tickerCount: universeTickers.length,
    tickers: universeTickers
  };
  const labelBaskets = {
    basketCount: baskets.length,
    baskets
  };
  const quality = baskets.map((basket) => ({
    basketId: basket.basketId,
    label: basket.label,
    displayName: basket.displayName,
    section: basket.section,
    type: basket.type,
    memberCount: basket.memberCount,
    exportTier: basket.exportTier,
    includedInRsHandoff: basket.includedInRsHandoff,
    readiness: basket.readiness,
    quality: basket.quality
  }));
  const basketQuality = {
    basketCount: quality.length,
    quality
  };
  const exportSummary = getBasketExportSummary(allBaskets);
  const revision = buildDataPackRevision({ sourceSymbols, universe, labelBaskets, basketQuality, taxonomy });
  return {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-data-pack",
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    exportedAt,
    sourceApp: {
      name: "Watchlist Labeler",
      version: 1
    },
    rules: buildBasketRules(),
    manifest: {
      universe: "embedded",
      labelBaskets: "embedded",
      basketQuality: "embedded",
      taxonomy: "embedded",
      exportMode: RS_EXPORT_MODE,
      sourceBasketCount: allBaskets.length,
      exportedBasketCount: baskets.length,
      excludedBasketCount: allBaskets.length - baskets.length,
      exportSummary
    },
    revision,
    sourceSymbols,
    universe,
    labelBaskets,
    basketQuality,
    taxonomy
  };
}

function buildDataPackRevision(parts) {
  return {
    algorithm: "stable-json-fnv1a32",
    sourceSymbolsHash: stableHash(parts.sourceSymbols),
    universeHash: stableHash(parts.universe),
    labelBasketsHash: stableHash(parts.labelBaskets),
    basketQualityHash: stableHash(parts.basketQuality),
    taxonomyHash: stableHash(parts.taxonomy),
    dataHash: stableHash({
      sourceSymbols: parts.sourceSymbols,
      universe: parts.universe,
      labelBaskets: parts.labelBaskets,
      basketQuality: parts.basketQuality,
      taxonomy: parts.taxonomy
    })
  };
}

function stableHash(value) {
  const text = stableStringify(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function buildTaxonomy(baskets = buildLabelBaskets()) {
  const basketByLabel = new Map(baskets.map((basket) => [basket.label, basket]));
  const labels = getAvailableLabels().map(([label, count]) => {
    const basket = basketByLabel.get(label);
    return {
      name: label,
      displayName: formatLabelName(label),
      type: getLabelType(label),
      section: getSectionForLabel(label),
      count,
      basketId: basket?.basketId || null,
      exportTier: basket?.exportTier || null,
      includedInRsHandoff: basket?.includedInRsHandoff || false,
      readiness: basket?.readiness || null,
      basketQuality: basket?.quality || null
    };
  });
  return {
    labelOrder,
    filterSections,
    labels
  };
}

function buildUniverseTickers() {
  return symbols.map((row) => {
    const record = getLabelRecord(row.symbol);
    const labelsForRow = record.labels || [];
    return {
      symbol: row.symbol,
      exchange: row.exchange,
      ticker: row.ticker,
      name: getCompanyName(row),
      nameSource: getCompanyNameSource(row),
      primaryScore: getPrimaryScore(labelsForRow),
      confidence: record.confidence || 3,
      reviewed: labelsForRow.some((label) => label.name === "reviewed"),
      region: getFirstLabelByType(labelsForRow, "region"),
      size: getFirstLabelByType(labelsForRow, "size"),
      auditFlags: getAuditFlags(row),
      labels: sortLabelsForDisplay(labelsForRow).map((label) => ({
        name: label.name,
        displayName: formatLabelName(label.name),
        type: getLabelType(label.name),
        section: getSectionForLabel(label.name),
        score: label.score
      })),
      notes: record.notes || ""
    };
  });
}

function validateDataPack(payload) {
  const errors = [];
  if (payload.kind !== "watchlist-labeler-data-pack") errors.push("Invalid kind.");
  if (!payload.schemaVersion) errors.push("Missing schemaVersion.");
  if (!payload.datasetId) errors.push("Missing datasetId.");
  if (!payload.universe?.tickers?.length) errors.push("Universe has no tickers.");
  if (!payload.labelBaskets?.baskets?.length) errors.push("No label baskets exported.");
  if (!payload.taxonomy?.labels?.length) errors.push("Taxonomy has no labels.");
  if (payload.universe?.tickerCount !== payload.universe?.tickers?.length) errors.push("Universe tickerCount does not match tickers length.");
  if (payload.labelBaskets?.basketCount !== payload.labelBaskets?.baskets?.length) errors.push("Basket count does not match baskets length.");
  if (!Array.isArray(payload.sourceSymbols) || payload.sourceSymbols.length !== payload.universe?.tickers?.length) errors.push("sourceSymbols does not match universe length.");

  const basketIds = new Set();
  for (const basket of payload.labelBaskets?.baskets || []) {
    if (!basket.basketId) errors.push(`Missing basketId for ${basket.label || "unknown basket"}.`);
    if (basketIds.has(basket.basketId)) errors.push(`Duplicate basketId ${basket.basketId}.`);
    basketIds.add(basket.basketId);
    if (!["ready", "usable", "needs_review", "bad"].includes(basket.readiness)) errors.push(`Invalid readiness for ${basket.basketId}.`);
    if (!Array.isArray(basket.members)) errors.push(`Missing members for ${basket.basketId}.`);
    for (const member of basket.members || []) {
      if (!member.symbol || !member.exchange || !member.ticker) errors.push(`Invalid member identity in ${basket.basketId}.`);
      if (!member.nameSource) errors.push(`Missing nameSource for ${member.symbol || "unknown member"}.`);
    }
  }

  return { valid: !errors.length, errors };
}

function buildBasketRules() {
  return {
    includedLabelTypes: ["theme", "risk"],
    minScore: 3,
    minMembersForResearch: RS_RESEARCH_MIN_MEMBERS,
    minMembersForRsReady: RS_READY_MIN_MEMBERS,
    excludedStatusLabels: ["needs_theme_review"],
    excludedExportTiers: ["detail_only"],
    defaultExportMode: RS_EXPORT_MODE,
    weightingMode: "equal_weight"
  };
}

function buildLabelBaskets({ mode = "all" } = {}) {
  const labels = getThemeOrderLabels()
    .filter((label) => !["needs_theme_review", "reviewed"].includes(label))
    .sort(compareLabelNames);
  return labels
    .map((label) => buildLabelBasket(label))
    .filter((basket) => basket.members.length)
    .filter((basket) => basketMatchesExportMode(basket, mode));
}

function buildLabelBasket(labelName) {
  const members = symbols
    .map((row) => buildBasketMember(row, labelName))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.ticker.localeCompare(b.ticker));
  const quality = buildBasketQuality(members);
  const exportTier = getBasketExportTier(quality);
  return {
    basketId: getBasketId(labelName),
    label: labelName,
    displayName: formatLabelName(labelName),
    section: getSectionForLabel(labelName),
    type: getLabelType(labelName),
    weighting: "equal_weight",
    minScore: 3,
    memberCount: members.length,
    exportTier,
    includedInRsHandoff: exportTier !== "detail_only",
    readiness: getBasketReadiness(quality),
    quality,
    members
  };
}

function buildBasketMember(row, labelName) {
  const record = getLabelRecord(row.symbol);
  if (record.labels.some((label) => label.name === "needs_theme_review")) return null;
  const label = record.labels.find((item) => item.name === labelName);
  if (!label || label.score < 3) return null;
  return {
    symbol: row.symbol,
    ticker: row.ticker,
    exchange: row.exchange,
    name: getCompanyName(row),
    nameSource: getCompanyNameSource(row),
    score: label.score,
    confidence: record.confidence || 3,
    weight: 1,
    reviewed: record.labels.some((item) => item.name === "reviewed"),
    region: getFirstLabelByType(record.labels, "region"),
    size: getFirstLabelByType(record.labels, "size"),
    auditFlags: getAuditFlags(row),
    notes: record.notes || ""
  };
}

function buildBasketQuality(members) {
  const memberCount = members.length;
  const reviewedCount = members.filter((member) => member.reviewed).length;
  const sizeUnknownCount = members.filter((member) => member.size === "size_unknown" || !member.size).length;
  const nameMissingCount = members.filter((member) => member.name === "Name not set").length;
  const microCapCount = members.filter((member) => member.size === "size_micro").length;
  const lowConfidenceCount = members.filter((member) => member.confidence <= 2).length;
  const reviewedPct = Math.round((reviewedCount / Math.max(1, memberCount)) * 100);
  const warnings = [];
  let score = 100;

  if (memberCount <= 1) {
    score -= 62;
    warnings.push("single-member basket");
  } else if (memberCount < 5) {
    score -= 32;
    warnings.push("few members");
  } else if (memberCount < 10) {
    score -= 14;
    warnings.push("thin basket");
  }

  const sizeUnknownRatio = sizeUnknownCount / Math.max(1, memberCount);
  const nameMissingRatio = nameMissingCount / Math.max(1, memberCount);
  const microCapRatio = microCapCount / Math.max(1, memberCount);
  const lowConfidenceRatio = lowConfidenceCount / Math.max(1, memberCount);

  score -= Math.round((1 - reviewedPct / 100) * 24);
  score -= Math.round(sizeUnknownRatio * 20);
  score -= Math.round(nameMissingRatio * 12);
  score -= Math.round(lowConfidenceRatio * 14);
  if (microCapRatio > 0.35) score -= Math.round((microCapRatio - 0.35) * 35);

  if (reviewedPct < 50) warnings.push("low review coverage");
  if (sizeUnknownRatio > 0.35) warnings.push("many size unknown");
  if (nameMissingRatio > 0.2) warnings.push("missing company names");
  if (microCapRatio > 0.35) warnings.push("micro-cap heavy");
  if (lowConfidenceRatio > 0.2) warnings.push("low confidence");

  const clampedScore = clamp(score, 0, 100);
  return {
    score: clampedScore,
    grade: getQualityGrade(clampedScore),
    memberCount,
    reviewedCount,
    reviewedPct,
    sizeUnknownCount,
    nameMissingCount,
    microCapCount,
    lowConfidenceCount,
    regionMix: summarizeBasketField(members, "region"),
    sizeMix: summarizeBasketField(members, "size"),
    warnings
  };
}

function getQualityGrade(score) {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "E";
}

function getBasketReadiness(quality) {
  if (quality.memberCount <= 1) return "bad";
  if (quality.score >= 85 && quality.reviewedPct >= 75 && !quality.warnings.length) return "ready";
  if (quality.score >= 70 && quality.reviewedPct >= 50) return "usable";
  if (quality.score >= 45) return "needs_review";
  return "bad";
}

function getBasketExportTier(quality) {
  if (getBasketReadiness(quality) === "bad") return "detail_only";
  const hardWarnings = new Set(["single-member basket", "few members", "missing company names", "many size unknown"]);
  const hasHardWarning = quality.warnings.some((warning) => hardWarnings.has(warning));
  if (quality.memberCount >= RS_READY_MIN_MEMBERS && quality.score >= 55 && !hasHardWarning) return "rs_ready";
  if (quality.memberCount >= RS_RESEARCH_MIN_MEMBERS) return "research";
  return "detail_only";
}

function basketMatchesExportMode(basket, mode) {
  if (mode === "all") return true;
  if (mode === "rs_ready") return basket.exportTier === "rs_ready";
  if (mode === "research") return ["rs_ready", "research"].includes(basket.exportTier);
  if (mode === RS_EXPORT_MODE) return basket.includedInRsHandoff;
  return true;
}

function getBasketExportSummary(baskets) {
  const summary = {
    total: baskets.length,
    rs_ready: 0,
    research: 0,
    detail_only: 0,
    includedInRsHandoff: 0,
    excludedFromRsHandoff: 0
  };
  for (const basket of baskets) {
    summary[basket.exportTier] = (summary[basket.exportTier] || 0) + 1;
    if (basket.includedInRsHandoff) summary.includedInRsHandoff += 1;
    else summary.excludedFromRsHandoff += 1;
  }
  return summary;
}

function getDatasetId() {
  return safeName(currentDatasetName);
}

function getBasketId(labelName) {
  return `${getDatasetId()}.${normalizeLabel(labelName)}`;
}

function getFirstLabelByType(labels, type) {
  return labels.find((label) => getLabelType(label.name) === type)?.name || null;
}

function importLabelsJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(String(reader.result || "{}"));
      const importedLabels = payload.labelsBySymbol || payload;
      if (!importedLabels || typeof importedLabels !== "object") throw new Error("Invalid labels file");
      pushUndoSnapshot();
      const importedSymbols = parseSymbolList(payload.symbols);
      if (importedSymbols.length) {
        symbols = dedupeSymbols([...symbols, ...importedSymbols]);
        currentDatasetName = DEFAULT_DATASET_NAME;
        selectedSymbol = selectedSymbol || symbols[0]?.symbol || null;
      }
      labelsBySymbol = importedLabels;
      if (Array.isArray(payload.labelOrder)) labelOrder = payload.labelOrder;
      if (Array.isArray(payload.filterSections)) filterSections = payload.filterSections;
      if (Array.isArray(payload.filterPresets)) filterPresets = normalizeFilterPresets(payload.filterPresets);
      if (payload.customCompanyNames && typeof payload.customCompanyNames === "object") customCompanyNames = payload.customCompanyNames;
      if (payload.tableSort) tableSort = normalizeTableSort(payload.tableSort);
      seedKnownLabels();
      syncLabelOrderWithCurrentLabels();
      syncFilterSectionsWithCurrentLabels();
      saveStoredLabels();
      saveStoredSymbols();
      saveStoredLabelOrder();
      saveStoredFilterSections();
      saveStoredFilterPresets();
      saveStoredCompanyNames();
      saveStoredTableSort();
      render();
      closeHelp();
    } catch (error) {
      alert("Could not import labels.json");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function resetSelectedTicker() {
  const row = symbols.find((item) => item.symbol === selectedSymbol);
  if (!row) return;
  pushUndoSnapshot();
  const seed = SEED_LABELS[row.symbol];
  const record = seed ? buildSeedRecord(seed) : { labels: [], confidence: 3, notes: "" };
  mergeLabelEntries(record, getGeneratedLabelEntries(row, Boolean(seed)));
  labelsBySymbol[row.symbol] = record;
  saveStoredLabels();
  detailEditing = false;
  render();
  closeHelp();
}

function saveSelectedCompanyName() {
  const row = symbols.find((item) => item.symbol === selectedSymbol);
  if (!row) return;
  const value = els.companyNameInput.value.trim();
  if (value) {
    customCompanyNames[row.symbol] = value;
  } else {
    delete customCompanyNames[row.symbol];
  }
  saveStoredCompanyNames();
  render();
}

function exportCompanyNamesCsv() {
  const rows = symbols.map((row) => [
    row.symbol,
    row.exchange,
    row.ticker,
    getCompanyName(row),
    getCompanyNameSource(row)
  ]);
  const csv = [
    ["symbol", "exchange", "ticker", "name", "source"],
    ...rows
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
  download(`watchlist-labeler-${safeName(currentDatasetName)}-company-names.csv`, csv, "text/csv");
}

function exportMissingNamesCsv() {
  const rows = symbols
    .filter((row) => getCompanyName(row) === "Name not set")
    .map((row) => [row.symbol, row.exchange, row.ticker, ""]);
  const csv = [
    ["symbol", "exchange", "ticker", "name"],
    ...rows
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
  download(`watchlist-labeler-${safeName(currentDatasetName)}-missing-company-names.csv`, csv, "text/csv");
}

function importCompanyNamesCsv(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const rows = parseCsv(String(reader.result || ""));
      if (rows.length < 2) throw new Error("No data rows");
      const header = rows[0].map((cell) => cell.replace(/^\uFEFF/, "").trim().toLowerCase());
      const symbolIndex = header.indexOf("symbol");
      const tickerIndex = header.indexOf("ticker");
      const nameIndex = header.indexOf("name");
      if (nameIndex === -1 || (symbolIndex === -1 && tickerIndex === -1)) throw new Error("Missing symbol/ticker or name column");

      rows.slice(1).forEach((cells) => {
        const name = (cells[nameIndex] || "").trim();
        if (!name) return;
        const symbol = symbolIndex >= 0 ? (cells[symbolIndex] || "").trim().toUpperCase() : "";
        const ticker = tickerIndex >= 0 ? (cells[tickerIndex] || "").trim().toUpperCase() : "";
        if (symbol) {
          customCompanyNames[symbol] = name;
        } else if (ticker) {
          customCompanyNames[ticker] = name;
        }
      });

      saveStoredCompanyNames();
      render();
      closeHelp();
    } catch (error) {
      alert("Could not import company names CSV");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function exportFilteredTxt() {
  const content = getFilteredSymbols().map((row) => row.symbol).join(",");
  download(`${safeName(currentDatasetName)}-${safeName(els.queryInput.value || "all")}.txt`, content, "text/plain");
}

function exportFilteredCsv() {
  const rows = getFilteredSymbols().map((row) => {
    const record = getLabelRecord(row.symbol);
    const labels = record.labels || [];
    return [
      row.symbol,
      row.exchange,
      row.ticker,
      getCompanyName(row),
      getCompanyNameSource(row),
      labels.filter((label) => getLabelType(label.name) === "theme").map((label) => label.name).join(";"),
      labels.filter((label) => getLabelType(label.name) === "risk").map((label) => label.name).join(";"),
      getFirstLabelByType(labels, "region") || "",
      getFirstLabelByType(labels, "size") || "",
      labels.filter((label) => getLabelType(label.name) === "status").map((label) => label.name).join(";"),
      record.labels.map((label) => label.name).join(";"),
      record.labels.map((label) => `${label.name}=${label.score}`).join(";"),
      record.confidence || 3,
      labels.some((label) => label.name === "reviewed") ? "TRUE" : "FALSE",
      getAuditFlags(row).join(";"),
      record.notes || ""
    ];
  });
  const csv = [
    ["symbol", "exchange", "ticker", "name", "name_source", "theme_labels", "risk_labels", "region", "size", "status_labels", "all_labels", "scores", "confidence", "reviewed", "audit_flags", "notes"],
    ...rows
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\n");
  download(`${safeName(currentDatasetName)}-${safeName(els.queryInput.value || "all")}.csv`, csv, "text/csv");
}

function buildCurrentBasketPayload(rows, options = {}) {
  const basketSource = options.basketSource || "filter";
  const query = options.query ?? els.queryInput.value.trim();
  const members = rows.map((row) => {
    const record = getLabelRecord(row.symbol);
    const labels = record.labels || [];
    return {
      symbol: row.symbol,
      ticker: row.ticker,
      exchange: row.exchange,
      name: getCompanyName(row),
      nameSource: getCompanyNameSource(row),
      weight: 1,
      primaryScore: getPrimaryScore(labels),
      confidence: record.confidence || 3,
      reviewed: labels.some((label) => label.name === "reviewed"),
      region: getFirstLabelByType(labels, "region"),
      size: getFirstLabelByType(labels, "size"),
      auditFlags: getAuditFlags(row),
      labels: labels.map((label) => ({ name: label.name, displayName: formatLabelName(label.name), type: getLabelType(label.name), score: label.score })),
      notes: record.notes || ""
    };
  });
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-current-basket",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    basketSource,
    query,
    filterMode,
    includeLabels: [...includeFilterLabels],
    excludeLabels: [...excludeFilterLabels],
    dashboardMode,
    weighting: "equal_weight",
    memberCount: members.length,
    members
  };
  return payload;
}

function exportCurrentBasketJson() {
  const query = els.queryInput.value.trim();
  const rows = getFilteredSymbols();
  const payload = buildCurrentBasketPayload(rows, { basketSource: "filter", query });
  download(`watchlist-labeler-${safeName(currentDatasetName)}-${safeName(query || "current-basket")}.basket.json`, JSON.stringify(payload, null, 2), "application/json");
  els.copyExportStatus.textContent = `Exported ${rows.length} filtered tickers as basket JSON.`;
}

function exportSelectedBasketJson() {
  const rows = getCheckedExportRows();
  if (!rows.length) return;
  const payload = buildCurrentBasketPayload(rows, { basketSource: "checked", query: els.queryInput.value.trim() });
  download(`watchlist-labeler-${safeName(currentDatasetName)}-selected-${rows.length}.basket.json`, JSON.stringify(payload, null, 2), "application/json");
  els.copyExportStatus.textContent = `Exported ${rows.length} selected tickers as basket JSON.`;
}

function exportUniverseJson() {
  const taxonomy = buildTaxonomy();
  const tickers = buildUniverseTickers();
  const payload = {
    version: 1,
    schemaVersion: "1.0.0",
    kind: "watchlist-labeler-universe",
    exportedAt: new Date().toISOString(),
    datasetId: getDatasetId(),
    datasetName: currentDatasetName,
    tickerCount: tickers.length,
    labelCount: taxonomy.labels.length,
    labelOrder: taxonomy.labelOrder,
    filterSections: taxonomy.filterSections,
    labels: taxonomy.labels,
    tickers
  };
  download(`watchlist-labeler-${safeName(currentDatasetName)}-universe.json`, JSON.stringify(payload, null, 2), "application/json");
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function normalizeLabel(value) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function safeName(value) {
  return String(value || "export").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "export";
}

function sortLabelsForDisplay(labels) {
  const typeOrder = { theme: 0, risk: 1, region: 2, size: 3, status: 4 };
  return labels
    .slice()
    .sort((a, b) => typeOrder[getLabelType(a.name)] - typeOrder[getLabelType(b.name)] || compareLabelNames(a.name, b.name) || b.score - a.score);
}

function compareLabelNames(a, b) {
  const aIndex = labelOrder.indexOf(a);
  const bIndex = labelOrder.indexOf(b);
  if (aIndex !== -1 || bIndex !== -1) {
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  }
  return formatLabelName(a).localeCompare(formatLabelName(b));
}

function getLabelType(labelName) {
  if (labelName.startsWith("region_")) return "region";
  if (["europe", "taiwan"].includes(labelName)) return "region";
  if (labelName.startsWith("size_")) return "size";
  if (["reviewed", "needs_theme_review"].includes(labelName)) return "status";
  if (["china", "china_adr", "otc", "speculative", "private_tech_proxy", "venture_exposure", "crypto_proxy"].includes(labelName)) return "risk";
  return "theme";
}

function getPrimaryScore(labels) {
  const primary = labels.filter((label) => ["theme", "risk"].includes(getLabelType(label.name)));
  return Math.max(0, ...primary.map((label) => label.score));
}

function renderLabelChip(label) {
  const type = getLabelType(label.name);
  return `<span class="chip label-token label-type-${type}" title="${escapeHtml(label.name)}"><span>${escapeHtml(formatLabelName(label.name))}</span><strong>${label.score}</strong></span>`;
}

function renderLabelGroups(labels) {
  const groups = [
    ["theme", "Themes"],
    ["risk", "Risk"],
    ["region", "Region"],
    ["size", "Size"],
    ["status", "Status"]
  ];
  return groups
    .map(([type, title]) => {
      const typedLabels = sortLabelsForDisplay(labels).filter((label) => getLabelType(label.name) === type);
      if (!typedLabels.length) return "";
      return `<div class="label-group label-group-${type}"><h4>${title}</h4><div class="labels-line">${typedLabels.map(renderLabelChip).join("")}</div></div>`;
    })
    .join("");
}

function formatLabelName(label) {
  if (LABEL_DISPLAY_NAMES[label]) return LABEL_DISPLAY_NAMES[label];
  return String(label)
    .split("_")
    .filter(Boolean)
    .map((part) => {
      if (part.length <= 3) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

function getCompanyName(row) {
  return customCompanyNames[row.symbol] || customCompanyNames[row.ticker] || COMPANY_NAMES[row.ticker] || "Name not set";
}

function getCompanyNameSource(row) {
  if (customCompanyNames[row.symbol]) return "custom_symbol";
  if (customCompanyNames[row.ticker]) return "custom_ticker";
  if (COMPANY_NAMES[row.ticker]) return "seed";
  return "missing";
}

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((value) => value.trim()));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
