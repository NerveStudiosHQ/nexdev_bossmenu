-- Auto-imported by server/main.lua on resource start.
-- Kept here for manual reference / disaster recovery.

CREATE TABLE IF NOT EXISTS `boss_menu_locations` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `job_name` VARCHAR(60) NOT NULL,
    `x` DOUBLE NOT NULL,
    `y` DOUBLE NOT NULL,
    `z` DOUBLE NOT NULL,
    `label` VARCHAR(80) DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_boss_menu_locations_job` (`job_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
