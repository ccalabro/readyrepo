export interface VerificationRow {
  number: string;
  claim: string;
  location: string;
  commandOrFile: string;
  result: string;
}

export function parseVerificationRows(markdown: string): VerificationRow[];
export function isSafeVerificationCommand(command: string): boolean;
export function matchesCommandEvidence(
  actual: string,
  expected: string,
): boolean;
export function matchesFileEvidence(actual: string, expected: string): boolean;
export function repositoryKeyForLocation(location: string): string;
