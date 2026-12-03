ALTER TABLE `assessment_attempts` ADD `competency_scores` json;--> statement-breakpoint
ALTER TABLE `assessments` ADD `assessment_kind` varchar(30) DEFAULT 'COMPETENCY' NOT NULL;--> statement-breakpoint
ALTER TABLE `assessments` ADD `target_role_id` varchar(36);--> statement-breakpoint
ALTER TABLE `assessments` ADD `assigned_employee_id` varchar(36);--> statement-breakpoint
ALTER TABLE `assessments` ADD `version` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `assessments` ADD `competency_coverage` json;--> statement-breakpoint
ALTER TABLE `questions` ADD `max_marks` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `questions` ADD `secondary_competencies` json;--> statement-breakpoint
CREATE INDEX `assessments_target_role_idx` ON `assessments` (`target_role_id`);--> statement-breakpoint
CREATE INDEX `assessments_assigned_emp_idx` ON `assessments` (`assigned_employee_id`);