-- Extend PlatformSubject with category/ordering/slug metadata and build full hierarchical taxonomy
ALTER TABLE `platform_subjects`
  ADD COLUMN `slug` VARCHAR(191) NULL,
  ADD COLUMN `category` VARCHAR(191) NOT NULL DEFAULT 'General',
  ADD COLUMN `levelRange` VARCHAR(191) NULL,
  ADD COLUMN `displayOrder` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `featured` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

CREATE UNIQUE INDEX `platform_subjects_slug_key` ON `platform_subjects`(`slug`);
CREATE INDEX `platform_subjects_category_displayOrder_idx` ON `platform_subjects`(`category`, `displayOrder`);
CREATE INDEX `platform_subjects_featured_isActive_displayOrder_idx` ON `platform_subjects`(`featured`, `isActive`, `displayOrder`);

CREATE TABLE `platform_subject_topics` (
  `id` VARCHAR(191) NOT NULL,
  `platformSubjectId` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `displayOrder` INTEGER NOT NULL DEFAULT 0,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `platform_subject_topics_platformSubjectId_code_key`(`platformSubjectId`, `code`),
  INDEX `platform_subject_topics_platformSubjectId_displayOrder_idx`(`platformSubjectId`, `displayOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `platform_subject_subtopics` (
  `id` VARCHAR(191) NOT NULL,
  `topicId` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `levelBand` VARCHAR(191) NULL,
  `displayOrder` INTEGER NOT NULL DEFAULT 0,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `platform_subject_subtopics_topicId_code_key`(`topicId`, `code`),
  INDEX `platform_subject_subtopics_topicId_displayOrder_idx`(`topicId`, `displayOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `platform_subject_objectives` (
  `id` VARCHAR(191) NOT NULL,
  `subtopicId` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `statement` TEXT NOT NULL,
  `bloomLevel` VARCHAR(191) NULL,
  `displayOrder` INTEGER NOT NULL DEFAULT 0,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  UNIQUE INDEX `platform_subject_objectives_subtopicId_code_key`(`subtopicId`, `code`),
  INDEX `platform_subject_objectives_subtopicId_displayOrder_idx`(`subtopicId`, `displayOrder`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `curriculum_nodes`
  ADD COLUMN `platformTopicId` VARCHAR(191) NULL,
  ADD COLUMN `platformSubtopicId` VARCHAR(191) NULL,
  ADD COLUMN `platformObjectiveId` VARCHAR(191) NULL;

CREATE INDEX `curriculum_nodes_platformTopicId_idx` ON `curriculum_nodes`(`platformTopicId`);
CREATE INDEX `curriculum_nodes_platformSubtopicId_idx` ON `curriculum_nodes`(`platformSubtopicId`);
CREATE INDEX `curriculum_nodes_platformObjectiveId_idx` ON `curriculum_nodes`(`platformObjectiveId`);

ALTER TABLE `platform_subject_topics`
  ADD CONSTRAINT `platform_subject_topics_platformSubjectId_fkey`
  FOREIGN KEY (`platformSubjectId`) REFERENCES `platform_subjects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `platform_subject_subtopics`
  ADD CONSTRAINT `platform_subject_subtopics_topicId_fkey`
  FOREIGN KEY (`topicId`) REFERENCES `platform_subject_topics`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `platform_subject_objectives`
  ADD CONSTRAINT `platform_subject_objectives_subtopicId_fkey`
  FOREIGN KEY (`subtopicId`) REFERENCES `platform_subject_subtopics`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `curriculum_nodes`
  ADD CONSTRAINT `curriculum_nodes_platformTopicId_fkey`
  FOREIGN KEY (`platformTopicId`) REFERENCES `platform_subject_topics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `curriculum_nodes`
  ADD CONSTRAINT `curriculum_nodes_platformSubtopicId_fkey`
  FOREIGN KEY (`platformSubtopicId`) REFERENCES `platform_subject_subtopics`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `curriculum_nodes`
  ADD CONSTRAINT `curriculum_nodes_platformObjectiveId_fkey`
  FOREIGN KEY (`platformObjectiveId`) REFERENCES `platform_subject_objectives`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
