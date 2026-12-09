-- Allow deeper curriculum hierarchies (e.g. keystage -> discipline -> course -> strand -> topic -> learning_objective)
ALTER TABLE `curriculum_nodes`
  MODIFY COLUMN `name` VARCHAR(300) NOT NULL,
  MODIFY COLUMN `path` VARCHAR(512) NOT NULL;
