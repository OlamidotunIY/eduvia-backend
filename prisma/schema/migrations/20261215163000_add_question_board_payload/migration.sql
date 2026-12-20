-- Add optional board_payload JSON column to questions table for structured
-- step-by-step solutions, parameterized right-triangle diagrams, and solution graphs.
ALTER TABLE `questions` ADD COLUMN `board_payload` JSON NULL;
