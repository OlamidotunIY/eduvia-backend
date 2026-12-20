-- AlterTable: Add stable device identifier & display name columns to sessions
ALTER TABLE `sessions`
  ADD COLUMN `device_id` VARCHAR(191) NULL,
  ADD COLUMN `device_name` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `sessions_userId_device_id_idx` ON `sessions`(`userId`, `device_id`);
