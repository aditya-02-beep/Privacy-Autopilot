type ColumnProfile = {
  index: number;
  name: string;
  privacyRisk: number;
  utilityContribution: number;
};



export type ProtectionResult = {
  privacyBefore: number;
  privacyAfter: number;
  utilityBefore: number;
  utilityAfter: number;
  minimumUtility: number;
  removedFeatures: string[];
  verified: boolean;
  protectedCsv: string;
  protectionNote: string;
};
const directIdentifierPattern =
  /(^|[_\s-])(student[_\s-]?id|id|identifier|name|full[_\s-]?name|email|e[_\s-]?mail|phone|mobile|address|street|passport|ssn|aadhaar|account|ip)([_\s-]|$)/i;

const exactLocationPattern =
  /(^|[_\s-])(location|latitude|longitude|gps|postal|zip|postcode)([_\s-]|$)/i;

const targetPattern = /(final[_\s-]?score|target|label|outcome)/i;

export function protectCsv(
  csv: string,
  minimumUtility: number,
): ProtectionResult {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length < 3) {
    throw new Error("CSV needs a header and at least two data rows.");
  }

  const headers = parse(lines[0]);
  const rows = lines
    .slice(1)
    .map(parse)
    .filter((row) => row.length > 0);

  if (headers.length < 2) {
    throw new Error("CSV needs at least two columns.");
  }

  if (rows.some((row) => row.length !== headers.length)) {
    throw new Error(
      "Every CSV row must contain the same number of columns as the header.",
    );
  }

  const profiles = buildProfiles(headers, rows);
  const allIndices = headers.map((_, index) => index);

  const privacyBeforeRaw = rawPrivacyScore(profiles, allIndices);
  const privacyBefore = displayPrivacyScore(privacyBeforeRaw);
  const utilityBefore = utilityScore(profiles, allIndices);

  const candidates = profiles
    .filter((profile) => profile.privacyRisk >= 0.55)
    .sort(
      (a, b) =>
        b.privacyRisk -
        b.utilityContribution -
        (a.privacyRisk - a.utilityContribution),
    );

  const removed: number[] = [];

  for (const candidate of candidates) {
    const active = allIndices.filter((index) => !removed.includes(index));

    const proposed = active.filter((index) => index !== candidate.index);

    const proposedUtility = utilityScore(profiles, proposed);

    const proposedPrivacyRaw = rawPrivacyScore(profiles, proposed);

    const currentPrivacyRaw = rawPrivacyScore(profiles, active);

    if (
      proposedUtility >= minimumUtility &&
      proposedPrivacyRaw < currentPrivacyRaw
    ) {
      removed.push(candidate.index);
    }
  }

  const kept = allIndices.filter((index) => !removed.includes(index));

  const privacyAfterRaw = rawPrivacyScore(profiles, kept);
  const privacyAfter = displayPrivacyScore(privacyAfterRaw);

  const utilityAfter = utilityScore(profiles, kept);

  const removedFeatures = removed.map((index) => headers[index]);

  const verified =
    utilityAfter >= minimumUtility && privacyAfterRaw < privacyBeforeRaw;

  const protectedCsv = [
    kept.map((index) => escape(headers[index])).join(","),
    ...rows.map((row) => kept.map((index) => escape(row[index])).join(",")),
  ].join("\n");

  let protectionNote: string;

  if (removedFeatures.length > 0) {
    protectionNote = `Removed ${removedFeatures.length} material high-risk feature${
      removedFeatures.length === 1 ? "" : "s"
    } and re-verified the protected dataset.`;
  } else if (candidates.length === 0) {
    protectionNote =
      "No material direct identifiers were detected, so no feature was removed.";
  } else {
    protectionNote =
      "High-risk features were found, but removing them would violate the required utility threshold.";
  }

  return {
    privacyBefore,
    privacyAfter,
    utilityBefore,
    utilityAfter,
    minimumUtility,
    removedFeatures,
    verified,
    protectedCsv,
    protectionNote,
  };
}

function buildProfiles(headers: string[], rows: string[][]): ColumnProfile[] {
  const targetIndex = headers.findIndex((header) => targetPattern.test(header));

  const target = targetIndex >= 0 ? numericValues(rows, targetIndex) : [];

  return headers.map((name, index) => {
    const values = rows.map((row) => row[index].trim());

    const nonEmpty = values.filter(Boolean);

    const uniqueRatio =
      new Set(nonEmpty.map((value) => value.toLowerCase())).size /
      Math.max(1, nonEmpty.length);

    const numeric = numericValues(rows, index);

    const isNumeric = numeric.length >= rows.length * 0.8;

    const directIdentifier =
      directIdentifierPattern.test(name) ||
      values.some(
        (value) =>
          /^\S+@\S+\.\S+$/.test(value) || /^\+?[\d\s().-]{8,}$/.test(value),
      );

    const exactLocation = exactLocationPattern.test(name);

    const privacyRisk = directIdentifier
      ? 0.95
      : exactLocation
        ? 0.72
        : !isNumeric && uniqueRatio > 0.85
          ? 0.45
          : uniqueRatio > 0.95
            ? 0.28
            : 0.05;

    let utilityContribution = 0.012;

    if (directIdentifier) {
      utilityContribution = 0.004;
    } else if (targetIndex === index) {
      utilityContribution = 0.1;
    } else if (
      isNumeric &&
      target.length === numeric.length &&
      target.length > 2
    ) {
      utilityContribution =
        0.02 + Math.abs(correlation(numeric, target)) * 0.045;
    } else if (!isNumeric) {
      utilityContribution = uniqueRatio < 0.5 ? 0.025 : 0.012;
    }

    return {
      index,
      name,
      privacyRisk: Number(privacyRisk.toFixed(4)),
      utilityContribution: Number(utilityContribution.toFixed(4)),
    };
  });
}

/*
 * Raw score is used internally for comparisons.
 * This prevents the 0.99 display cap from hiding
 * real improvements when many high-risk columns exist.
 */
function rawPrivacyScore(profiles: ColumnProfile[], active: number[]) {
  return round(
    0.1 +
      profiles
        .filter((profile) => active.includes(profile.index))
        .reduce((sum, profile) => sum + profile.privacyRisk * 0.22, 0),
  );
}

/*
 * Keep the user-facing score normalized.
 */
function displayPrivacyScore(value: number) {
  return round(Math.min(0.99, value));
}

function utilityScore(profiles: ColumnProfile[], active: number[]) {
  return round(
    Math.min(
      0.98,
      0.35 +
        profiles
          .filter((profile) => active.includes(profile.index))
          .reduce((sum, profile) => sum + profile.utilityContribution, 0),
    ),
  );
}

function numericValues(rows: string[][], index: number) {
  const values = rows.map((row) => Number(row[index]));
  return values.every(Number.isFinite) ? values : [];
}

function correlation(a: number[], b: number[]) {
  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;

  const aMean = mean(a);
  const bMean = mean(b);

  let numerator = 0;
  let aVariance = 0;
  let bVariance = 0;

  for (let index = 0; index < a.length; index++) {
    const x = a[index] - aMean;
    const y = b[index] - bMean;

    numerator += x * y;
    aVariance += x * x;
    bVariance += y * y;
  }

  return aVariance && bVariance
    ? numerator / Math.sqrt(aVariance * bVariance)
    : 0;
}

function round(value: number) {
  return Number(value.toFixed(4));
}

function parse(line: string) {
  const out: string[] = [];

  let value = "";
  let quoted = false;

  for (let index = 0; index < line.length; index++) {
    const character = line[index];

    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      out.push(value);
      value = "";
    } else {
      value += character;
    }
  }

  out.push(value);

  return out.map((cell) => cell.trim());
}

function escape(value: string) {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
