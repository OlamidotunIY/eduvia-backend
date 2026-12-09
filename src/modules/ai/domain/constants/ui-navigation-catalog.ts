import { OrganizationPermission } from '../../../org/domain';

export interface UiNavigationView {
  viewId: string;
  label: string;
  routeTemplate: string;
  requiredPermission: OrganizationPermission | null;
  entityParams: string[];
}

export const UI_NAVIGATION_CATALOG: readonly UiNavigationView[] = [
  {
    viewId: 'dashboard.overview',
    label: 'Organization Dashboard',
    routeTemplate: '/organizations/:organizationId/dashboard',
    requiredPermission: null,
    entityParams: ['organizationId'],
  },
  {
    viewId: 'classrooms.list',
    label: 'Classrooms',
    routeTemplate: '/organizations/:organizationId/classrooms',
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    entityParams: ['organizationId'],
  },
  {
    viewId: 'classrooms.detail',
    label: 'Classroom Detail',
    routeTemplate: '/organizations/:organizationId/classrooms/:classroomId',
    requiredPermission: OrganizationPermission.CLASSROOMS_READ,
    entityParams: ['organizationId', 'classroomId'],
  },
  {
    viewId: 'lessons.detail',
    label: 'Lesson Detail',
    routeTemplate:
      '/organizations/:organizationId/classrooms/:classroomId/lessons/:lessonId',
    requiredPermission: OrganizationPermission.LESSONS_READ,
    entityParams: ['organizationId', 'classroomId', 'lessonId'],
  },
  {
    viewId: 'board.workspace',
    label: 'Learning Board',
    routeTemplate: '/organizations/:organizationId/lessons/:lessonId/board',
    requiredPermission: OrganizationPermission.BOARDS_READ,
    entityParams: ['organizationId', 'lessonId'],
  },
  {
    viewId: 'assessments.builder',
    label: 'Assessments',
    routeTemplate: '/organizations/:organizationId/assessments',
    requiredPermission: OrganizationPermission.ASSESSMENTS_READ,
    entityParams: ['organizationId'],
  },
  {
    viewId: 'reports.editor',
    label: 'Lesson Report',
    routeTemplate: '/organizations/:organizationId/reports/:reportId',
    requiredPermission: OrganizationPermission.REPORTS_READ,
    entityParams: ['organizationId', 'reportId'],
  },
  {
    viewId: 'messaging.inbox',
    label: 'Messages',
    routeTemplate: '/organizations/:organizationId/messages/:conversationId',
    requiredPermission: OrganizationPermission.CONVERSATIONS_READ,
    entityParams: ['organizationId', 'conversationId'],
  },
];

export function filterUiNavigationCatalog(
  livePermissions: readonly string[],
): UiNavigationView[] {
  const permSet = new Set(livePermissions);
  return UI_NAVIGATION_CATALOG.filter(
    (view) =>
      view.requiredPermission === null || permSet.has(view.requiredPermission),
  );
}

export function resolveUiDeepLink(
  viewId: string,
  orgId: string,
  params: Record<string, string> = {},
): string | null {
  const view = UI_NAVIGATION_CATALOG.find((item) => item.viewId === viewId);
  if (!view) {
    return null;
  }
  const merged: Record<string, string> = { ...params, organizationId: orgId };
  let resolved = view.routeTemplate;
  for (const key of view.entityParams) {
    const val = merged[key];
    if (!val || !/^[a-zA-Z0-9_-]{1,128}$/.test(val)) {
      return null;
    }
    resolved = resolved.replace(`:${key}`, encodeURIComponent(val));
  }
  return resolved;
}
