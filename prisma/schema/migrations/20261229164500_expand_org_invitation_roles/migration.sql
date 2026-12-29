-- AlterTable
ALTER TABLE `organization_invitations` MODIFY `role` ENUM('OrgAdmin', 'LeadTeacher', 'Teacher', 'TeachingAssistant', 'parent') NOT NULL;
