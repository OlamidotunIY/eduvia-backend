-- CreateTable
CREATE TABLE `user_settings` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `phoneNumber` VARCHAR(191) NULL,
    `locale` VARCHAR(191) NOT NULL DEFAULT 'en-US',
    `appearance` JSON NULL,
    `notifications` JSON NULL,
    `learningBoard` JSON NULL,
    `audioVideo` JSON NULL,
    `teaching` JSON NULL,
    `family` JSON NULL,
    `paymentMethods` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_settings_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
