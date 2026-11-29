-- Drop unused levelRange column from platform_subjects
ALTER TABLE `platform_subjects`
  DROP COLUMN `levelRange`;
