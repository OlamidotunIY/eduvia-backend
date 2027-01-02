-- Add universal year-spine metadata on curriculum_nodes
ALTER TABLE `curriculum_nodes`
  ADD COLUMN `localGradeLabel` VARCHAR(80) NULL AFTER `gradeLevel`,
  ADD COLUMN `stream` VARCHAR(40) NULL AFTER `localGradeLabel`;

-- Add platform-backed jurisdiction scoping on organizations
ALTER TABLE `organizations`
  ADD COLUMN `supportedJurisdictions` JSON NULL AFTER `supportedCountries`;

-- Add lesson guide linkage and curriculum-scoping indexes on questions
ALTER TABLE `questions`
  ADD COLUMN `lessonGuideId` VARCHAR(191) NULL AFTER `curriculumNodeId`,
  ADD INDEX `questions_curriculumNodeId_isPublished_idx` (`curriculumNodeId`, `isPublished`),
  ADD INDEX `questions_lessonGuideId_idx` (`lessonGuideId`);
