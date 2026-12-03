import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const directory = join(root, "messages");
const locales = ["en", "sw", "fr", "ar", "pt", "es"];

function flatten(value, prefix = "", out = {}) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (prefix) {
    out[prefix] = value;
  }
  return out;
}

function placeholders(value) {
  if (typeof value !== "string") return [];
  return [...value.matchAll(/\{([A-Za-z0-Z][A-Za-z0-9_]*)\}/g)]
    .map((match) => match[1])
    .sort();
}

const dictionaries = {};
const invalidJson = [];
for (const locale of locales) {
  try {
    dictionaries[locale] = JSON.parse(readFileSync(join(directory, `${locale}.json`), "utf8"));
  } catch (error) {
    invalidJson.push(`${locale}: ${error instanceof Error ? error.message : "Invalid JSON"}`);
  }
}

const baseKeys = new Set(Object.keys(dictionaries.en ? flatten(dictionaries.en) : {}));
const report = {
  generatedAt: new Date().toISOString(),
  locales: {},
};
let failed = false;

if (invalidJson.length) failed = true;

for (const locale of locales) {
  if (!dictionaries[locale]) continue;
  const flat = flatten(dictionaries[locale]);
  const keys = new Set(Object.keys(flat));
  const missing = [...baseKeys].filter((key) => !keys.has(key));
  const extra = [...keys].filter((key) => !baseKeys.has(key));
  const empty = [...keys].filter((key) => typeof flat[key] !== "string" || !flat[key].trim());
  const fallbackMatches = locale === "en"
    ? []
    : [...keys].filter((key) => baseKeys.has(key) && flat[key] === flatten(dictionaries.en)[key]);
  const placeholderIssues = [];

  for (const key of keys) {
    const source = placeholders(flatten(dictionaries.en)[key]);
    const target = placeholders(flat[key]);
    if (source.join(",") !== target.join(",")) {
      placeholderIssues.push(key);
    }
  }

  const sourceCount = baseKeys.size;
  const translatedCount =
    sourceCount - missing.length - empty.length - (locale === "en" ? 0 : fallbackMatches.length);
  const coverage = sourceCount === 0 ? 0 : Math.round((translatedCount / sourceCount) * 100);
  report.locales[locale] = {
    coverage,
    sourceKeys: sourceCount,
    presentKeys: keys.size,
    missing,
    extra,
    empty,
    untranslatedFallbackMatches: fallbackMatches,
    placeholderIssues,
  };
  if (missing.length || empty.length || placeholderIssues.length) failed = true;
}

report.invalidJson = invalidJson;

const reportPath = join(root, "i18n-validation-report.json");
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log("Translation coverage report:");
for (const [locale, localeReport] of Object.entries(report.locales)) {
  console.log(
    `${locale}: ${localeReport.coverage}% (${localeReport.presentKeys}/${localeReport.sourceKeys} keys)`
  );
  if (localeReport.missing.length) console.log(`  missing: ${localeReport.missing.length}`);
  if (localeReport.empty.length) console.log(`  empty: ${localeReport.empty.length}`);
  if (localeReport.untranslatedFallbackMatches.length) {
    console.log(`  unchanged fallback values: ${localeReport.untranslatedFallbackMatches.length}`);
  }
  if (localeReport.placeholderIssues.length) {
    console.log(`  placeholder mismatches: ${localeReport.placeholderIssues.length}`);
  }
}
if (invalidJson.length) console.log(`invalid JSON: ${invalidJson.join("; ")}`);
console.log(`Report: ${reportPath}`);

if (failed) process.exitCode = 1;
