import type { Issue } from '../types';

export function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return null;
  }
  return (
    <ul className="issues">
      {issues.map((issue, index) => (
        <li
          key={`${issue.code}-${index}`}
          className={`issue issue-${issue.severity}`}
        >
          <span className="issue-tag">
            {issue.severity === 'error' ? 'Fix' : 'Check'}
          </span>
          <span>{issue.message}</span>
        </li>
      ))}
    </ul>
  );
}
