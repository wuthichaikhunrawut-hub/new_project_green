import { Route } from '@angular/router';
import { routes } from './app.routes';

function findRoute(path: string, list: Route[] = routes): Route | undefined {
  for (const r of list) {
    if (r.path === path) return r;
    const child = r.children ? findRoute(path, r.children) : undefined;
    if (child) return child;
  }
  return undefined;
}

function rolesOf(path: string): string[] {
  const route = findRoute(path);
  expect(route, `route ${path}`).toBeDefined();
  return [...((route!.data?.['roles'] as string[]) ?? [])].sort();
}

describe('route roles', () => {
  // docs/ch3/todo.md T-02 — FR-26..28: only the roles the carbon-log write API allows.
  it.each(['carbon/logs', 'ai-scan'])('%s is for EMPLOYEE and ORG_ADMIN', (path) => {
    expect(rolesOf(path)).toEqual(['EMPLOYEE', 'ORG_ADMIN']);
  });

  // T-12 — FR-30..32: ORG_ADMIN sees the executive pages too (ExecutiveResource already allows it).
  it.each([
    'executive/dashboard',
    'executive/goal-setting',
    'executive/audit-summary',
  ])('%s is for EXECUTIVE, SYSTEM_ADMIN and ORG_ADMIN', (path) => {
    expect(rolesOf(path)).toEqual(['EXECUTIVE', 'ORG_ADMIN', 'SYSTEM_ADMIN']);
  });

  // EMPLOYEE may view /assessment (read-only + evidence upload), while org/billing routes stay admin/executive only.
  it('assessment allows EMPLOYEE (read-only + evidence), ORG_ADMIN and SYSTEM_ADMIN', () => {
    expect(rolesOf('assessment')).toEqual(['EMPLOYEE', 'ORG_ADMIN', 'SYSTEM_ADMIN']);
  });

  it.each(['assessment/category/:id', 'org/profile', 'subscription', 'subscription/billing'])(
    '%s excludes EMPLOYEE',
    (path) => {
      expect(rolesOf(path)).not.toContain('EMPLOYEE');
    },
  );

  it('green-office/evidence excludes EXECUTIVE', () => {
    expect(rolesOf('green-office/evidence')).toEqual(['EMPLOYEE', 'ORG_ADMIN', 'SYSTEM_ADMIN']);
  });
});
