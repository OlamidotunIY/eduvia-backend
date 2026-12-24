-- AlterTable
ALTER TABLE `organizations`
    ADD COLUMN `defaultLessonDurationMins` INTEGER NOT NULL DEFAULT 60,
    ADD COLUMN `lessonBufferMins` INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN `aiLessonNoteDrafting` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `autoRecordLiveLessons` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `instantStudentBooking` BOOLEAN NOT NULL DEFAULT false;
