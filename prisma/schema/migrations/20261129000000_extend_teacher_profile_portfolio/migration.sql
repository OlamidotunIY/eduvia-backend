-- Extend teacher_profiles with portable public educator portfolio fields
ALTER TABLE `teacher_profiles`
  MODIFY COLUMN `bio` TEXT NULL,
  ADD COLUMN `headline` VARCHAR(255) NULL,
  ADD COLUMN `accomplishments` JSON NULL;
