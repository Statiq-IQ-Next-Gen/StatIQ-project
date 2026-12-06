export interface CatalogueEntry {
  title: string;
  href: string;
}

export interface ESankhyikiProvider {
  discoverDatasets(): Promise<CatalogueEntry[]>;
  getDatasetMetadata(href: string): Promise<{ title: string; sourceUrl: string }>;
  getMacroIndicators: typeof import("./macro-indicators").getMacroIndicators;
  getEconomicCensus(): Promise<{ available: boolean; warning: string }>;
}
