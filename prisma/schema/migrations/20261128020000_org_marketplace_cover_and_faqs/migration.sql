-- Add 16:9 marketplace showcase cover image and academy-specific FAQs to organizations
ALTER TABLE `organizations`
  MODIFY COLUMN `description` TEXT NULL,
  ADD COLUMN `coverImageUrl` LONGTEXT NULL,
  ADD COLUMN `marketplaceFaqs` JSON NULL;
