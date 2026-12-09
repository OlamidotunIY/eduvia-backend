-- AlterTable
ALTER TABLE `messages`
  ADD COLUMN `attachments` JSON NULL,
  ADD COLUMN `reactions` JSON NULL;
