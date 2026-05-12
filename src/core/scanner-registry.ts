import type { Scanner } from "./scanner.js";
import type { FindingCategory } from "./types.js";

export type ScannerSelection = {
  include: string[];
  exclude: string[];
};

export type ScannerRegistry = {
  all: () => Scanner[];
  select: (selection: ScannerSelection) => Scanner[];
};

function matchesFilter(scanner: Scanner, filters: Set<string>): boolean {
  return filters.has(scanner.id) || filters.has(scanner.category);
}

export function createScannerRegistry(scanners: Scanner[]): ScannerRegistry {
  return {
    all: () => [...scanners],
    select: ({ include, exclude }) => {
      const includeFilters = new Set(include);
      const excludeFilters = new Set(exclude);

      return scanners.filter((scanner) => {
        const isIncluded = includeFilters.size === 0 || matchesFilter(scanner, includeFilters);
        const isExcluded = matchesFilter(scanner, excludeFilters);
        return isIncluded && !isExcluded;
      });
    },
  };
}

export type ScannerCategory = FindingCategory;
