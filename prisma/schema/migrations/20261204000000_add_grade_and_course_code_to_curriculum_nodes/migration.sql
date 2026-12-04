-- Identify grade and course as real columns instead of free text.
ALTER TABLE `curriculum_nodes`
  ADD COLUMN `educationStage` VARCHAR(191) NULL,
  ADD COLUMN `gradeNumber` INTEGER NULL,
  ADD COLUMN `courseCode` VARCHAR(191) NULL,
  MODIFY `nodeType` ENUM('keystage', 'grade', 'discipline', 'course', 'subject', 'strand', 'topic', 'learning_objective') NOT NULL;

CREATE INDEX `curriculum_nodes_curriculumId_courseCode_idx` ON `curriculum_nodes`(`curriculumId`, `courseCode`);
CREATE INDEX `curriculum_nodes_curriculumId_gradeNumber_idx` ON `curriculum_nodes`(`curriculumId`, `gradeNumber`);
