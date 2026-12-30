-- AlterTable
ALTER TABLE `classrooms`
    ADD COLUMN `countryCode` VARCHAR(191) NULL,
    ADD COLUMN `jurisdictionCode` VARCHAR(191) NULL,
    ADD COLUMN `curriculumId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `lessons`
    ADD COLUMN `strandNodeIds` JSON NULL;

-- AlterTable
ALTER TABLE `curriculum_profiles`
    ADD COLUMN `gradingModel` ENUM('graded', 'levelled', 'ungraded') NOT NULL DEFAULT 'graded';

-- AlterTable
ALTER TABLE `organization_invitations`
    MODIFY `role` ENUM('OrgAdmin', 'AcademicCoordinator', 'LeadTeacher', 'Teacher', 'TeachingAssistant', 'parent') NOT NULL;

-- AlterTable
ALTER TABLE `organization_memberships`
    MODIFY `role` ENUM('OrgOwner', 'OrgAdmin', 'AcademicCoordinator', 'LeadTeacher', 'Teacher', 'TeachingAssistant') NOT NULL;

-- AlterTable
ALTER TABLE `parent_profiles`
    ADD COLUMN `countryCode` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `conversations`
    MODIFY `type` ENUM('student_teacher', 'parent_admin', 'classroom_group', 'teacher_teacher', 'teacher_admin', 'parent_student', 'parent_group') NOT NULL;

-- CreateTable
CREATE TABLE `strand_lesson_guides` (
    `id` VARCHAR(191) NOT NULL,
    `curriculumNodeId` VARCHAR(191) NOT NULL,
    `orgId` VARCHAR(191) NULL,
    `title` VARCHAR(240) NOT NULL,
    `summary` TEXT NULL,
    `objectives` JSON NULL,
    `keyConcepts` JSON NULL,
    `workedExamples` JSON NULL,
    `teachingSteps` JSON NULL,
    `isPlatformDefault` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `strand_lesson_guides_curriculumNodeId_orgId_idx`(`curriculumNodeId`, `orgId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `parent_organization_links` (
    `id` VARCHAR(191) NOT NULL,
    `parentProfileId` VARCHAR(191) NOT NULL,
    `orgId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'active',
    `source` VARCHAR(191) NOT NULL DEFAULT 'invite',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `parent_organization_links_orgId_status_idx`(`orgId`, `status`),
    UNIQUE INDEX `parent_organization_links_parentProfileId_orgId_key`(`parentProfileId`, `orgId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `custom_offers` (
    `id` VARCHAR(191) NOT NULL,
    `org_id` VARCHAR(191) NOT NULL,
    `conversation_id` VARCHAR(191) NULL,
    `message_id` VARCHAR(191) NULL,
    `created_by_user_id` VARCHAR(191) NOT NULL,
    `parent_user_id` VARCHAR(191) NOT NULL,
    `classroom_id` VARCHAR(191) NOT NULL,
    `student_ids` JSON NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `description` TEXT NULL,
    `price_amount` INTEGER NOT NULL,
    `currency` VARCHAR(8) NOT NULL DEFAULT 'CAD',
    `billing_interval` VARCHAR(24) NOT NULL,
    `lessons_per_week` INTEGER NOT NULL DEFAULT 1,
    `is_waived` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('pending', 'accepted', 'declined', 'expired', 'cancelled') NOT NULL DEFAULT 'pending',
    `expires_at` DATETIME(3) NULL,
    `responded_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `custom_offers_org_id_status_idx`(`org_id`, `status`),
    INDEX `custom_offers_parent_user_id_status_idx`(`parent_user_id`, `status`),
    INDEX `custom_offers_conversation_id_idx`(`conversation_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `strand_lesson_guides` ADD CONSTRAINT `strand_lesson_guides_curriculumNodeId_fkey` FOREIGN KEY (`curriculumNodeId`) REFERENCES `curriculum_nodes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `parent_organization_links` ADD CONSTRAINT `parent_organization_links_parentProfileId_fkey` FOREIGN KEY (`parentProfileId`) REFERENCES `parent_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
