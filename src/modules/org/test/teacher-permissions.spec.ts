import {
  ORGANIZATION_PERMISSION_CATALOG,
  ORGANIZATION_ROLE_DEFAULTS,
  OrganizationPermission,
  OrganizationRoleKey,
} from '../domain';
import { hasOrgWideAcademicManagement } from '@modules/shared';

describe('Teacher Permissions & Org-Wide Academic Management', () => {
  it('catalogs all canonical organization permissions and assigns newly added permissions cleanly', () => {
    const allPermissions = Object.values(OrganizationPermission);
    const catalogIds = ORGANIZATION_PERMISSION_CATALOG.map((item) => item.id);
    expect(allPermissions).toHaveLength(49);
    expect(new Set(catalogIds)).toEqual(new Set(allPermissions));

    const ownerRole = ORGANIZATION_ROLE_DEFAULTS.find(
      (role) => role.key === OrganizationRoleKey.ORG_OWNER,
    )!;
    const adminRole = ORGANIZATION_ROLE_DEFAULTS.find(
      (role) => role.key === OrganizationRoleKey.ORG_ADMIN,
    )!;
    expect(ownerRole.permissions).toEqual(allPermissions);
    expect(adminRole.permissions).toContain(
      OrganizationPermission.ORGANIZATION_SCHEDULING_MANAGE,
    );
    expect(adminRole.permissions).toContain(
      OrganizationPermission.ORGANIZATION_POLICY_READ,
    );
    expect(adminRole.permissions).toContain(OrganizationPermission.PARENTS_MANAGE);
    expect(adminRole.permissions).not.toContain(
      OrganizationPermission.BILLING_MANAGE,
    );
  });

  it('grants teachers classroom/lesson/assessment/report/AI permissions without org-wide management', () => {
    const teacherRole = ORGANIZATION_ROLE_DEFAULTS.find(
      (role) => role.key === OrganizationRoleKey.TEACHER,
    );
    expect(teacherRole).toBeDefined();

    const expected = [
      OrganizationPermission.SUBJECTS_READ,
      OrganizationPermission.CURRICULUM_READ,
      OrganizationPermission.QUESTIONS_CREATE,
      OrganizationPermission.ASSESSMENTS_MARK,
      OrganizationPermission.ASSESSMENTS_FINALIZE,
      OrganizationPermission.REPORTS_CREATE,
      OrganizationPermission.REPORTS_UPDATE,
      OrganizationPermission.REPORTS_SUBMIT,
      OrganizationPermission.REPORTS_APPROVE_AI,
      OrganizationPermission.CONVERSATIONS_MANAGE,
      OrganizationPermission.AI_ASSISTANT_USE,
      OrganizationPermission.AI_DELEGATION_MANAGE,
    ];

    for (const permission of expected) {
      expect(teacherRole!.permissions).toContain(permission);
    }

    expect(teacherRole!.permissions).not.toContain(
      OrganizationPermission.ORGANIZATION_UPDATE,
    );
    expect(teacherRole!.permissions).not.toContain(
      OrganizationPermission.MEMBERS_MANAGE,
    );
    expect(teacherRole!.permissions).not.toContain(
      OrganizationPermission.CURRICULUM_MANAGE,
    );
  });

  it('distinguishes regular teacher from org-wide academic management roles', () => {
    const teacherRole = ORGANIZATION_ROLE_DEFAULTS.find(
      (role) => role.key === OrganizationRoleKey.TEACHER,
    )!;

    expect(
      hasOrgWideAcademicManagement({
        membershipId: 'm-1',
        roleId: 'r-1',
        roleName: 'Teacher',
        permissions: teacherRole.permissions,
        isActive: true,
      }),
    ).toBe(false);

    expect(
      hasOrgWideAcademicManagement({
        membershipId: 'm-2',
        roleId: 'r-2',
        roleName: 'Lead Teacher',
        permissions: [OrganizationPermission.CURRICULUM_MANAGE],
        isActive: true,
      }),
    ).toBe(true);

    expect(
      hasOrgWideAcademicManagement({
        membershipId: 'm-3',
        roleId: 'r-3',
        roleName: 'Owner',
        permissions: [OrganizationPermission.ORGANIZATION_UPDATE],
        isActive: true,
      }),
    ).toBe(true);
  });
});
