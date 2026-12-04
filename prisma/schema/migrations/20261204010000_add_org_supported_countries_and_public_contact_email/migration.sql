-- AlterTable
ALTER TABLE `organizations`
  ADD COLUMN `publicContactEmail` VARCHAR(191) NULL,
  ADD COLUMN `supportedCountries` JSON NULL;
