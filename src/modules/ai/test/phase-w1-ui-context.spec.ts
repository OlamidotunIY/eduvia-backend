import { OrganizationPermission } from '../../org/domain';
import {
  filterUiNavigationCatalog,
  resolveUiDeepLink,
} from '../domain/constants/ui-navigation-catalog';

describe('Phase W1 — UI Navigation Catalog & Deep-Link Resolution', () => {
  it('filters views strictly by live teacher permissions', () => {
    const basicViews = filterUiNavigationCatalog([
      OrganizationPermission.BOARDS_READ,
    ]);
    const ids = basicViews.map((v) => v.viewId);
    expect(ids).toContain('dashboard.overview');
    expect(ids).toContain('board.workspace');
    expect(ids).not.toContain('reports.editor');
    expect(ids).not.toContain('assessments.builder');
  });

  it('resolves safe deep links and rejects path traversal or missing params', () => {
    expect(
      resolveUiDeepLink('board.workspace', 'org-1', { lessonId: 'les-42' }),
    ).toBe('/organizations/org-1/lessons/les-42/board');

    expect(resolveUiDeepLink('board.workspace', 'org-1', {})).toBeNull();
    expect(
      resolveUiDeepLink('board.workspace', 'org-1', {
        lessonId: '../admin/secret',
      }),
    ).toBeNull();
  });
});
