import type { Issue } from './types.js';

export type Decision = 'register' | 'review' | 'duplicate';

export function decide(issues: Issue[]): Decision {
  if (issues.some((issue) => issue.code === 'DUPLICATE_INVOICE')) {
    return 'duplicate';
  }
  return issues.length === 0 ? 'register' : 'review';
}

export function blocksApproval(issues: Issue[]): boolean {
  return issues.some((issue) => issue.severity === 'error');
}
