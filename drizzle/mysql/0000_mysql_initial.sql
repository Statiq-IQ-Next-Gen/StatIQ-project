CREATE TABLE `activities` (
	`id` varchar(36) NOT NULL,
	`job_role_id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	CONSTRAINT `activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `activity_competencies` (
	`activity_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`required_level` int NOT NULL,
	CONSTRAINT `activity_competency_pk` UNIQUE(`activity_id`,`competency_id`)
);
--> statement-breakpoint
CREATE TABLE `ai_interactions` (
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36),
	`interaction_type` varchar(50) NOT NULL,
	`prompt` text,
	`retrieved_chunk_ids` json,
	`response` text,
	`model` varchar(100),
	`latency_ms` int,
	`tokens_used` int,
	`flagged_for_injection` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_interactions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessment_answers` (
	`id` varchar(36) NOT NULL,
	`attempt_id` varchar(36) NOT NULL,
	`question_id` varchar(36) NOT NULL,
	`selected_option_id` varchar(10),
	`is_correct` boolean,
	`answered_at` timestamp NOT NULL DEFAULT (now()),
	`time_taken_seconds` int,
	CONSTRAINT `assessment_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessment_attempts` (
	`id` varchar(36) NOT NULL,
	`assessment_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'IN_PROGRESS',
	`score_percent` int,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`submitted_at` timestamp,
	`expires_at` timestamp,
	`violation_count` int NOT NULL DEFAULT 0,
	`submission_reason` varchar(50) DEFAULT 'NORMAL',
	`current_answers` json,
	`question_sequence` json,
	CONSTRAINT `assessment_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessment_integrity_events` (
	`id` varchar(36) NOT NULL,
	`attempt_id` varchar(36) NOT NULL,
	`assessment_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`event_type` varchar(50) NOT NULL,
	`violation_count` int NOT NULL DEFAULT 0,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assessment_integrity_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessment_questions` (
	`id` varchar(36) NOT NULL,
	`assessment_id` varchar(36) NOT NULL,
	`question_id` varchar(36) NOT NULL,
	`order_index` int NOT NULL DEFAULT 0,
	CONSTRAINT `assessment_questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessments` (
	`id` varchar(36) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text,
	`competency_id` varchar(36),
	`is_adaptive` boolean NOT NULL DEFAULT false,
	`time_limit_minutes` int,
	`passing_score` int DEFAULT 60,
	`created_by_employee_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assessments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assignment_activity_logs` (
	`id` varchar(36) NOT NULL,
	`assignment_id` varchar(36) NOT NULL,
	`action` varchar(100) NOT NULL,
	`details` text NOT NULL,
	`actor_id` varchar(36) NOT NULL,
	`actor_name` varchar(100) NOT NULL,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assignment_activity_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assignment_allocations` (
	`id` varchar(36) NOT NULL,
	`assignment_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`cohort_id` varchar(36),
	`allocated_at` timestamp NOT NULL DEFAULT (now()),
	`allocated_by` varchar(36) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'ASSIGNED',
	CONSTRAINT `assignment_allocations_id` PRIMARY KEY(`id`),
	CONSTRAINT `assignment_allocation_unique` UNIQUE(`assignment_id`,`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `assignment_submissions` (
	`id` varchar(36) NOT NULL,
	`assignment_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`comments` text,
	`submitted_at` timestamp NOT NULL DEFAULT (now()),
	`is_late` boolean NOT NULL DEFAULT false,
	`days_late` int NOT NULL DEFAULT 0,
	`status` varchar(30) NOT NULL DEFAULT 'SUBMITTED',
	`files` json,
	`evaluated_at` timestamp,
	`evaluated_by` varchar(36),
	`evaluator_name` varchar(100),
	`rubric_scores` json,
	`raw_score` decimal(5,2),
	`penalty_applied` decimal(5,2),
	`final_score` decimal(5,2),
	`percentage` decimal(5,2),
	`passed` boolean,
	`feedback` text,
	`strengths` json,
	`improvements` json,
	`evaluation_status` varchar(20) DEFAULT 'DRAFT',
	CONSTRAINT `assignment_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assignments` (
	`id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`code` varchar(64) NOT NULL,
	`description` text,
	`instructions` text NOT NULL,
	`type` varchar(50) NOT NULL,
	`course_id` varchar(36),
	`competency_id` varchar(36) NOT NULL,
	`difficulty` varchar(20) NOT NULL DEFAULT 'medium',
	`estimated_minutes` int NOT NULL DEFAULT 60,
	`max_marks` int NOT NULL DEFAULT 100,
	`passing_marks` int NOT NULL DEFAULT 50,
	`start_date` timestamp NOT NULL,
	`deadline` timestamp NOT NULL,
	`late_submission_allowed` boolean NOT NULL DEFAULT true,
	`late_penalty_percent` int NOT NULL DEFAULT 5,
	`max_attempts` int NOT NULL DEFAULT 2,
	`resubmission_allowed` boolean NOT NULL DEFAULT true,
	`status` varchar(30) NOT NULL DEFAULT 'DRAFT',
	`trainer_id` varchar(36) NOT NULL,
	`cohort_id` varchar(36),
	`rubric` json,
	`resources` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `assignments_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `attendance_correction_requests` (
	`id` varchar(36) NOT NULL,
	`session_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`existing_status` varchar(30) NOT NULL,
	`requested_status` varchar(30) NOT NULL,
	`reason` text NOT NULL,
	`supporting_remarks` text,
	`requested_by` varchar(36) NOT NULL,
	`requested_by_name` varchar(100) NOT NULL,
	`requested_by_role` varchar(30) NOT NULL DEFAULT 'LEARNER',
	`request_date` timestamp NOT NULL DEFAULT (now()),
	`status` varchar(30) NOT NULL DEFAULT 'PENDING_REVIEW',
	`reviewed_by` varchar(36),
	`reviewed_by_name` varchar(100),
	`reviewed_at` timestamp,
	`reviewer_notes` text,
	CONSTRAINT `attendance_correction_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `attendance_policies` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`present_credit` decimal(3,2) NOT NULL DEFAULT '1.00',
	`absent_credit` decimal(3,2) NOT NULL DEFAULT '0.00',
	`late_credit` decimal(3,2) NOT NULL DEFAULT '1.00',
	`half_day_credit` decimal(3,2) NOT NULL DEFAULT '0.50',
	`excused_counts_in_denominator` boolean NOT NULL DEFAULT false,
	`excellent_threshold` int NOT NULL DEFAULT 90,
	`good_threshold` int NOT NULL DEFAULT 75,
	`needs_attention_threshold` int NOT NULL DEFAULT 60,
	`critical_threshold` int NOT NULL DEFAULT 60,
	`is_default` boolean NOT NULL DEFAULT true,
	CONSTRAINT `attendance_policies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `attendance_status_history` (
	`id` varchar(36) NOT NULL,
	`attendance_id` varchar(36) NOT NULL,
	`session_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`previous_status` varchar(30) NOT NULL,
	`new_status` varchar(30) NOT NULL,
	`changed_by` varchar(36) NOT NULL,
	`actor_name` varchar(100) NOT NULL,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	`reason` text,
	CONSTRAINT `attendance_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `career_goals` (
	`id` varchar(36) NOT NULL,
	`learner_profile_id` varchar(36) NOT NULL,
	`target_role` varchar(255),
	`goal_description` text,
	`priority` varchar(50),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `career_goals_id` PRIMARY KEY(`id`),
	CONSTRAINT `career_goals_learner_profile_id_unique` UNIQUE(`learner_profile_id`)
);
--> statement-breakpoint
CREATE TABLE `certificate_approval_history` (
	`id` varchar(36) NOT NULL,
	`certificate_id` varchar(36) NOT NULL,
	`previous_status` varchar(50) NOT NULL,
	`new_status` varchar(50) NOT NULL,
	`changed_by` varchar(36) NOT NULL,
	`actor_name` varchar(150) NOT NULL,
	`actor_role` varchar(50) NOT NULL,
	`reason` text,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificate_approval_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificate_eligibility_rules` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`programme_id` varchar(36),
	`course_id` varchar(36),
	`cohort_id` varchar(36),
	`min_attendance_percent` int NOT NULL DEFAULT 75,
	`min_assessment_score` int NOT NULL DEFAULT 70,
	`require_all_assignments_completed` boolean NOT NULL DEFAULT true,
	`min_practical_score` int DEFAULT 60,
	`require_intervention_resolved` boolean NOT NULL DEFAULT true,
	`require_trainer_approval` boolean NOT NULL DEFAULT true,
	`validity_months` int DEFAULT 24,
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificate_eligibility_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificate_templates` (
	`id` varchar(50) NOT NULL,
	`name` varchar(100) NOT NULL,
	`type` varchar(50) NOT NULL,
	`layout` varchar(50) NOT NULL DEFAULT 'STANDARD',
	`primary_color` varchar(20) NOT NULL DEFAULT '#006A4E',
	`secondary_color` varchar(20) NOT NULL DEFAULT '#D4AF37',
	`signature_title` varchar(100) NOT NULL DEFAULT 'Director General, NSSTA',
	`is_default` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificate_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificate_verification_logs` (
	`id` varchar(36) NOT NULL,
	`verification_reference` varchar(64) NOT NULL,
	`certificate_id` varchar(36),
	`ip_address` varchar(50),
	`user_agent` varchar(255),
	`result` varchar(50) NOT NULL,
	`verified_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificate_verification_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `certificates` (
	`id` varchar(36) NOT NULL,
	`certificate_number` varchar(50) NOT NULL,
	`verification_reference` varchar(64) NOT NULL,
	`type` varchar(50) NOT NULL,
	`title` varchar(255) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`learner_name` varchar(150) NOT NULL,
	`learner_designation` varchar(150),
	`department_id` varchar(36),
	`department_name` varchar(150),
	`course_id` varchar(36),
	`course_title` varchar(255),
	`programme_id` varchar(36),
	`programme_title` varchar(255),
	`cohort_id` varchar(36),
	`cohort_name` varchar(150),
	`training_duration` varchar(50),
	`completion_date` varchar(50) NOT NULL,
	`issuing_organization` varchar(200) NOT NULL DEFAULT 'Ministry of Statistics and Programme Implementation (MoSPI) / NSSTA',
	`trainer_id` varchar(36) NOT NULL,
	`trainer_name` varchar(150) NOT NULL,
	`approver_id` varchar(36),
	`approver_name` varchar(150),
	`issue_date` timestamp,
	`expiry_date` timestamp,
	`status` varchar(50) NOT NULL DEFAULT 'DRAFT',
	`status_reason` text,
	`template_id` varchar(50) NOT NULL DEFAULT 'tmpl-mospi-standard',
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `certificates_id` PRIMARY KEY(`id`),
	CONSTRAINT `cert_num_uniq` UNIQUE(`certificate_number`),
	CONSTRAINT `cert_verif_ref_uniq` UNIQUE(`verification_reference`)
);
--> statement-breakpoint
CREATE TABLE `cohort_activity_logs` (
	`id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`action` varchar(100) NOT NULL,
	`details` text NOT NULL,
	`actor_id` varchar(36) NOT NULL,
	`actor_name` varchar(100) NOT NULL,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cohort_activity_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cohort_assessments` (
	`id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`assessment_id` varchar(36) NOT NULL,
	`window_start` timestamp,
	`window_end` timestamp,
	`attempt_limit` int NOT NULL DEFAULT 2,
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	`assigned_by` varchar(36) NOT NULL,
	CONSTRAINT `cohort_assessments_id` PRIMARY KEY(`id`),
	CONSTRAINT `cohort_assessment_unique` UNIQUE(`cohort_id`,`assessment_id`)
);
--> statement-breakpoint
CREATE TABLE `cohort_attendance` (
	`id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`schedule_id` varchar(36),
	`session_title` varchar(255) NOT NULL,
	`session_date` timestamp NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'PRESENT',
	`recorded_by` varchar(36) NOT NULL,
	`recorded_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cohort_attendance_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cohort_courses` (
	`id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`course_id` varchar(36) NOT NULL,
	`is_mandatory` boolean NOT NULL DEFAULT true,
	`deadline` timestamp,
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	`assigned_by` varchar(36) NOT NULL,
	CONSTRAINT `cohort_courses_id` PRIMARY KEY(`id`),
	CONSTRAINT `cohort_course_unique` UNIQUE(`cohort_id`,`course_id`)
);
--> statement-breakpoint
CREATE TABLE `cohort_members` (
	`id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`enrolled_at` timestamp NOT NULL DEFAULT (now()),
	`enrolled_by` varchar(36) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'ACTIVE',
	`completion_percent` int NOT NULL DEFAULT 0,
	`readiness_score` decimal(5,2) NOT NULL DEFAULT '0',
	`attendance_percent` int NOT NULL DEFAULT 0,
	`completed_at` timestamp,
	CONSTRAINT `cohort_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `cohort_member_unique` UNIQUE(`cohort_id`,`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `cohorts` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`code` varchar(64) NOT NULL,
	`description` text,
	`training_programme` varchar(255),
	`category` varchar(100),
	`department_id` varchar(36),
	`target_role_id` varchar(36),
	`level` varchar(50) NOT NULL DEFAULT 'FOUNDATIONAL',
	`mode` varchar(50) NOT NULL DEFAULT 'HYBRID',
	`venue` varchar(255) NOT NULL DEFAULT 'NSSTA Campus / Virtual',
	`capacity` int NOT NULL DEFAULT 30,
	`start_date` timestamp NOT NULL,
	`end_date` timestamp NOT NULL,
	`enrollment_deadline` timestamp,
	`duration_weeks` int NOT NULL DEFAULT 4,
	`primary_trainer_id` varchar(36) NOT NULL,
	`supporting_trainer_ids` json,
	`attendance_threshold` int NOT NULL DEFAULT 75,
	`min_pass_score` int NOT NULL DEFAULT 70,
	`status` varchar(50) NOT NULL DEFAULT 'DRAFT',
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cohorts_id` PRIMARY KEY(`id`),
	CONSTRAINT `cohorts_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `competencies` (
	`id` varchar(36) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`domain` varchar(50) NOT NULL,
	`description` text,
	`measurement_method` varchar(255),
	`default_target_level` int NOT NULL DEFAULT 70,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`ask_type` varchar(20) NOT NULL DEFAULT 'KNOWLEDGE',
	CONSTRAINT `competencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `competencies_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `competency_categories` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`domain` varchar(50) NOT NULL,
	`description` text,
	CONSTRAINT `competency_categories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `competency_score_history` (
	`id` varchar(36) NOT NULL,
	`employee_competency_id` varchar(36) NOT NULL,
	`old_score` int NOT NULL,
	`new_score` int NOT NULL,
	`evidence_type` varchar(50) NOT NULL,
	`evidence_ref_id` varchar(36),
	`assessment_weight` decimal(4,3),
	`algorithm_version` varchar(20) NOT NULL DEFAULT 'v1',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `competency_score_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `course_competencies` (
	`id` varchar(36) NOT NULL,
	`course_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`coverage_weight` decimal(4,3) NOT NULL DEFAULT '1.000',
	CONSTRAINT `course_competencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `course_competency_unique` UNIQUE(`course_id`,`competency_id`)
);
--> statement-breakpoint
CREATE TABLE `courses` (
	`id` varchar(36) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text,
	`provider` varchar(32) NOT NULL DEFAULT 'INTERNAL',
	`external_id` varchar(255),
	`duration_hours` decimal(6,2),
	`difficulty` varchar(20) DEFAULT 'BEGINNER',
	`language` varchar(20) DEFAULT 'en',
	`prerequisites` json,
	`source_url` text,
	`delivery_mode` varchar(30) DEFAULT 'SELF_PACED',
	`quality_score` decimal(4,3) DEFAULT '0.700',
	`is_available` boolean NOT NULL DEFAULT true,
	`source` varchar(100),
	`source_external_id` varchar(255),
	`retrieved_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	`learning_bucket` varchar(20) DEFAULT 'DIGITAL_70',
	CONSTRAINT `courses_id` PRIMARY KEY(`id`),
	CONSTRAINT `courses_provider_external_unique` UNIQUE(`provider`,`external_id`)
);
--> statement-breakpoint
CREATE TABLE `data_source_registry` (
	`id` varchar(36) NOT NULL,
	`source` varchar(100) NOT NULL,
	`official_url` text NOT NULL,
	`purpose` text,
	`access` varchar(100),
	`integration_mode` varchar(20) NOT NULL DEFAULT 'mock',
	`notes` text,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `data_source_registry_id` PRIMARY KEY(`id`),
	CONSTRAINT `data_source_registry_source_unique` UNIQUE(`source`)
);
--> statement-breakpoint
CREATE TABLE `data_sync_logs` (
	`id` varchar(64) NOT NULL,
	`source` varchar(64) NOT NULL,
	`started_at` timestamp,
	`finished_at` timestamp,
	`records_found` int,
	`records_inserted` int,
	`records_updated` int,
	`records_failed` int,
	`status` varchar(64),
	`error` text,
	CONSTRAINT `data_sync_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `datagovin_records` (
	`id` varchar(36) NOT NULL,
	`resource_id` varchar(100) NOT NULL,
	`payload` json NOT NULL,
	`fetched_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `datagovin_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `datagovin_resources` (
	`id` varchar(36) NOT NULL,
	`resource_id` varchar(100) NOT NULL,
	`title` varchar(500) NOT NULL,
	`sector` varchar(255),
	`org_name` varchar(255),
	`record_count` int,
	`fields` json,
	`last_synced_at` timestamp,
	CONSTRAINT `datagovin_resources_id` PRIMARY KEY(`id`),
	CONSTRAINT `datagovin_resources_resource_id_unique` UNIQUE(`resource_id`)
);
--> statement-breakpoint
CREATE TABLE `dataset_records` (
	`id` varchar(64) NOT NULL,
	`dataset_id` varchar(64) NOT NULL,
	`source` varchar(64) NOT NULL,
	`source_url` text,
	`external_id` varchar(255),
	`retrieved_at` timestamp,
	`published_at` timestamp,
	`payload` json,
	CONSTRAINT `dataset_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `datasets` (
	`id` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`source` varchar(64) NOT NULL,
	`source_url` text,
	`category` varchar(128),
	`description` text,
	`frequency` varchar(64),
	`reference_period` varchar(128),
	`last_updated` timestamp,
	`record_count` int,
	`access_type` varchar(64),
	`theme` varchar(128),
	`year` varchar(64),
	`external_id` varchar(255),
	CONSTRAINT `datasets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`code` varchar(50),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `departments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `document_chunks` (
	`id` varchar(36) NOT NULL,
	`document_id` varchar(36) NOT NULL,
	`chunk_index` int NOT NULL,
	`content` text NOT NULL,
	`page_number` int,
	`section` varchar(255),
	`token_count` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `document_chunks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `document_embeddings` (
	`id` varchar(36) NOT NULL,
	`chunk_id` varchar(36) NOT NULL,
	`embedding` json,
	`embedding_model` varchar(100) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `document_embeddings_id` PRIMARY KEY(`id`),
	CONSTRAINT `document_embeddings_chunk_id_unique` UNIQUE(`chunk_id`)
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`uploaded_by_employee_id` varchar(36),
	`title` varchar(500) NOT NULL,
	`file_type` varchar(20) NOT NULL,
	`file_hash` varchar(64) NOT NULL,
	`mime_type` varchar(100),
	`size_bytes` int,
	`storage_key` text NOT NULL,
	`access_scope` varchar(30) NOT NULL DEFAULT 'ORGANIZATION',
	`competency_id` varchar(36),
	`status` varchar(20) NOT NULL DEFAULT 'UPLOADED',
	`processing_error` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_verifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token` varchar(128) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`verified_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `email_verifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_verifications_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `employee_competencies` (
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`current_score` int NOT NULL DEFAULT 0,
	`target_level` int,
	`confidence_score` decimal(4,3) DEFAULT '0.500',
	`trend` varchar(20) DEFAULT 'STABLE',
	`last_assessed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_competencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_competency_unique` UNIQUE(`employee_id`,`competency_id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`department_id` varchar(36),
	`job_role_id` varchar(36),
	`full_name` varchar(255) NOT NULL,
	`designation` varchar(255),
	`current_assignment` text,
	`education` json,
	`work_experience_years` varchar(20),
	`previous_trainings` json,
	`career_goal` text,
	`preferred_language` varchar(20) DEFAULT 'en',
	`is_synthetic` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employees_id` PRIMARY KEY(`id`),
	CONSTRAINT `employees_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `enrollments` (
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`course_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'ENROLLED',
	`enrolled_at` timestamp NOT NULL DEFAULT (now()),
	`completed_at` timestamp,
	`source` varchar(100),
	CONSTRAINT `enrollments_id` PRIMARY KEY(`id`),
	CONSTRAINT `enrollment_unique` UNIQUE(`employee_id`,`course_id`)
);
--> statement-breakpoint
CREATE TABLE `esankhyiki_datasets` (
	`id` varchar(36) NOT NULL,
	`external_id` varchar(255) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text,
	`category` varchar(255),
	`frequency` varchar(100),
	`unit` varchar(100),
	`publisher` varchar(255) DEFAULT 'MoSPI',
	`source_url` text,
	`api_available` boolean NOT NULL DEFAULT false,
	`last_synced_at` timestamp,
	CONSTRAINT `esankhyiki_datasets_id` PRIMARY KEY(`id`),
	CONSTRAINT `esankhyiki_datasets_external_id_unique` UNIQUE(`external_id`)
);
--> statement-breakpoint
CREATE TABLE `esankhyiki_indicators` (
	`id` varchar(36) NOT NULL,
	`dataset_id` varchar(36) NOT NULL,
	`indicator_name` varchar(255) NOT NULL,
	`period` varchar(50),
	`geography` varchar(100),
	`value` decimal(14,4),
	`unit` varchar(50),
	`metadata` json,
	`source` varchar(100) DEFAULT 'eSankhyiki',
	`fetched_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `esankhyiki_indicators_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integration_sync_logs` (
	`id` varchar(36) NOT NULL,
	`source` varchar(100) NOT NULL,
	`resource` varchar(255),
	`status` varchar(20) NOT NULL DEFAULT 'PENDING',
	`records_fetched` int DEFAULT 0,
	`records_upserted` int DEFAULT 0,
	`error_message` text,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`finished_at` timestamp,
	CONSTRAINT `integration_sync_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intervention_activities` (
	`id` varchar(36) NOT NULL,
	`intervention_id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`type` varchar(50) NOT NULL,
	`target_id` varchar(36),
	`target_title` varchar(255),
	`instructions` text,
	`order_index` int NOT NULL DEFAULT 0,
	`duration_minutes` int NOT NULL DEFAULT 60,
	`deadline` timestamp,
	`is_mandatory` boolean NOT NULL DEFAULT true,
	`expected_score` int,
	`passing_score` int,
	`external_url` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intervention_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intervention_activity_progress` (
	`id` varchar(36) NOT NULL,
	`intervention_id` varchar(36) NOT NULL,
	`activity_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'NOT_STARTED',
	`score` decimal(5,2),
	`completed_at` timestamp,
	`notes` text,
	`evidence_url` text,
	`last_updated` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intervention_activity_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `itv_activity_progress_unique` UNIQUE(`activity_id`,`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `intervention_status_history` (
	`id` varchar(36) NOT NULL,
	`intervention_id` varchar(36) NOT NULL,
	`previous_status` varchar(50) NOT NULL,
	`new_status` varchar(50) NOT NULL,
	`changed_by` varchar(36) NOT NULL,
	`actor_name` varchar(100) NOT NULL,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	`reason` varchar(255),
	`comments` text,
	CONSTRAINT `intervention_status_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `intervention_verifications` (
	`id` varchar(36) NOT NULL,
	`intervention_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`trainer_id` varchar(36) NOT NULL,
	`trainer_name` varchar(100) NOT NULL,
	`baseline_score` decimal(5,2) NOT NULL,
	`post_score` decimal(5,2) NOT NULL,
	`competency_gain` decimal(5,2) NOT NULL,
	`initial_gap` decimal(5,2) NOT NULL,
	`remaining_gap` decimal(5,2) NOT NULL,
	`gap_reduction_percent` decimal(5,2) NOT NULL,
	`outcome` varchar(50) NOT NULL,
	`evaluator_comments` text NOT NULL,
	`evidence_summary` text,
	`verified_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `intervention_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `job_roles` (
	`id` varchar(36) NOT NULL,
	`organization_id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`level` varchar(50),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `job_roles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learner_profiles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`full_name` varchar(255),
	`phone` varchar(50),
	`employee_id` varchar(100),
	`organization` varchar(255),
	`ministry` varchar(255),
	`department` varchar(255),
	`division` varchar(255),
	`designation` varchar(255),
	`job_role` varchar(255),
	`years_experience` int,
	`state` varchar(100),
	`highest_qualification` varchar(255),
	`specialization` varchar(255),
	`current_responsibilities` text,
	`profile_completed` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learner_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `learner_profiles_user_id_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `learner_skills` (
	`id` varchar(36) NOT NULL,
	`learner_profile_id` varchar(36) NOT NULL,
	`skill_name` varchar(255) NOT NULL,
	`skill_category` varchar(100),
	`self_rating` varchar(50),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learner_skills_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learning_preferences` (
	`id` varchar(36) NOT NULL,
	`learner_profile_id` varchar(36) NOT NULL,
	`language` varchar(50),
	`content_type` varchar(100),
	`difficulty` varchar(50),
	`weekly_hours` int,
	`learning_format` varchar(100),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_preferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `learning_preferences_learner_profile_id_unique` UNIQUE(`learner_profile_id`)
);
--> statement-breakpoint
CREATE TABLE `learning_progress` (
	`id` varchar(36) NOT NULL,
	`enrollment_id` varchar(36) NOT NULL,
	`completion_percent` int NOT NULL DEFAULT 0,
	`learning_hours` decimal(6,2) DEFAULT '0',
	`last_accessed_at` timestamp,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `learning_progress_enrollment_unique` UNIQUE(`enrollment_id`)
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`email` varchar(255),
	`ip_address` varchar(45),
	`user_agent` text,
	`success` boolean NOT NULL,
	`failure_reason` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `login_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mospi_dataset_syncs` (
	`id` varchar(36) NOT NULL,
	`dataset_id` varchar(36) NOT NULL,
	`started_at` timestamp NOT NULL DEFAULT (now()),
	`completed_at` timestamp,
	`status` varchar(20) NOT NULL DEFAULT 'PENDING',
	`records_fetched` int DEFAULT 0,
	`error_message` text,
	CONSTRAINT `mospi_dataset_syncs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mospi_datasets` (
	`id` varchar(36) NOT NULL,
	`code` varchar(255) NOT NULL,
	`name` varchar(500) NOT NULL,
	`description` text,
	`source` varchar(255) NOT NULL DEFAULT 'MoSPI e-Sankhyiki',
	`last_synced_at` timestamp,
	`status` varchar(50) DEFAULT 'ACTIVE',
	CONSTRAINT `mospi_datasets_id` PRIMARY KEY(`id`),
	CONSTRAINT `mospi_datasets_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `mospi_statistical_records` (
	`id` varchar(36) NOT NULL,
	`dataset_id` varchar(36) NOT NULL,
	`indicator_code` varchar(255),
	`indicator_name` varchar(500),
	`period` varchar(100),
	`geography` varchar(255),
	`category` varchar(255),
	`value` decimal(16,4),
	`unit` varchar(100),
	`raw_data` json,
	`source` varchar(255) DEFAULT 'MoSPI e-Sankhyiki',
	`fetched_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mospi_statistical_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mospi_wpi_records` (
	`id` varchar(36) NOT NULL,
	`year` int NOT NULL,
	`month` int NOT NULL,
	`major_group` varchar(128),
	`group_name` varchar(128),
	`subgroup` varchar(128),
	`item` varchar(128),
	`value` decimal(12,4),
	`unit` varchar(50),
	`source` varchar(100) NOT NULL DEFAULT 'MoSPI WPI API',
	`fetched_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mospi_wpi_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `wpi_unique_record` UNIQUE(`year`,`month`,`major_group`,`group_name`,`subgroup`,`item`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`type` varchar(50) NOT NULL DEFAULT 'INFO',
	`title` varchar(255) NOT NULL,
	`body` text NOT NULL,
	`is_read` boolean NOT NULL DEFAULT false,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` varchar(36) NOT NULL,
	`name` varchar(255) NOT NULL,
	`code` varchar(50) NOT NULL,
	`parent_org_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token` varchar(128) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`ip_address` varchar(45),
	`user_agent` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_reset_tokens_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `programme_competencies` (
	`id` varchar(36) NOT NULL,
	`programme_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`coverage_weight` decimal(4,3) NOT NULL DEFAULT '1.000',
	CONSTRAINT `programme_competencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `programme_competency_unique` UNIQUE(`programme_id`,`competency_id`)
);
--> statement-breakpoint
CREATE TABLE `questions` (
	`id` varchar(36) NOT NULL,
	`question_type` varchar(20) NOT NULL DEFAULT 'MCQ',
	`prompt` text NOT NULL,
	`options` json NOT NULL,
	`correct_option_id` varchar(10) NOT NULL,
	`explanation` text NOT NULL,
	`difficulty` varchar(20) NOT NULL DEFAULT 'INTERMEDIATE',
	`competency_id` varchar(36) NOT NULL,
	`source` varchar(20) NOT NULL DEFAULT 'MANUAL',
	`source_document_id` varchar(36),
	`source_chunk_id` varchar(36),
	`quality_score` decimal(4,3),
	`review_status` varchar(20) NOT NULL DEFAULT 'PENDING_REVIEW',
	`reviewed_by_employee_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recommendations` (
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`course_id` varchar(36),
	`programme_id` varchar(36),
	`competency_id` varchar(36) NOT NULL,
	`score` decimal(6,4) NOT NULL,
	`score_breakdown` json,
	`explanation` text NOT NULL,
	`algorithm_version` varchar(20) NOT NULL DEFAULT 'v1',
	`generated_at` timestamp NOT NULL DEFAULT (now()),
	`is_dismissed` boolean NOT NULL DEFAULT false,
	CONSTRAINT `recommendations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `role_competencies` (
	`id` varchar(36) NOT NULL,
	`job_role_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`required_level` int NOT NULL,
	`weight` decimal(4,3) NOT NULL DEFAULT '1.000',
	`is_critical` int NOT NULL DEFAULT 0,
	CONSTRAINT `role_competencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_competency_unique` UNIQUE(`job_role_id`,`competency_id`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` varchar(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`description` text,
	`permissions` json,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `session_attendance` (
	`id` varchar(36) NOT NULL,
	`session_id` varchar(36) NOT NULL,
	`cohort_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'NOT_MARKED',
	`check_in_time` timestamp,
	`check_out_time` timestamp,
	`trainer_remarks` text,
	`marked_by` varchar(36) NOT NULL,
	`is_finalized` boolean NOT NULL DEFAULT false,
	`recorded_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `session_attendance_id` PRIMARY KEY(`id`),
	CONSTRAINT `session_att_session_emp_uniq` UNIQUE(`session_id`,`employee_id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token` text NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`last_used_at` timestamp NOT NULL DEFAULT (now()),
	`ip_address` varchar(45),
	`user_agent` text,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trainer_announcements` (
	`id` varchar(36) NOT NULL,
	`trainer_id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`target_type` varchar(30) NOT NULL DEFAULT 'ALL',
	`target_department` varchar(100),
	`target_employee_id` varchar(36),
	`priority` varchar(20) NOT NULL DEFAULT 'NORMAL',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trainer_announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_interventions` (
	`id` varchar(36) NOT NULL,
	`title` varchar(255),
	`description` text,
	`objective` text,
	`expected_outcome` text,
	`category` varchar(50) DEFAULT 'SKILL_GAP_REMEDIATION',
	`priority` varchar(20) NOT NULL DEFAULT 'MEDIUM',
	`trainer_id` varchar(36) NOT NULL,
	`trainer_name` varchar(100),
	`employee_id` varchar(36) NOT NULL,
	`competency_id` varchar(36) NOT NULL,
	`course_id` varchar(36),
	`assessment_id` varchar(36),
	`assignment_id` varchar(36),
	`cohort_id` varchar(36),
	`department_id` varchar(36),
	`status` varchar(30) NOT NULL DEFAULT 'ASSIGNED',
	`start_date` timestamp,
	`deadline` timestamp,
	`target_completion_date` timestamp,
	`instructions` text,
	`initial_score` int,
	`required_score` int,
	`initial_gap` int,
	`target_score` int,
	`final_score` int,
	`remaining_gap` int,
	`competency_gain` int,
	`gap_reduction_percent` int,
	`verification_outcome` varchar(50),
	`verification_notes` text,
	`verified_at` timestamp,
	`verified_by` varchar(36),
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	`completed_at` timestamp,
	`closed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `training_interventions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_programmes` (
	`id` varchar(36) NOT NULL,
	`source` varchar(20) NOT NULL,
	`external_id` varchar(255),
	`title` varchar(500) NOT NULL,
	`description` text,
	`training_type` varchar(100),
	`target_designation` varchar(255),
	`target_department` varchar(255),
	`duration_days` int,
	`delivery_mode` varchar(20) DEFAULT 'IN_PERSON',
	`venue` varchar(255),
	`start_date` timestamp,
	`end_date` timestamp,
	`priority` int DEFAULT 3,
	`source_url` text,
	`source_document` text,
	`status` varchar(30) DEFAULT 'DRAFT',
	`retrieved_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	`created_by_trainer_id` varchar(36),
	`approved_by_admin_id` varchar(36),
	`approval_notes` text,
	`decided_at` timestamp,
	CONSTRAINT `training_programmes_id` PRIMARY KEY(`id`),
	CONSTRAINT `training_programmes_source_external_unique` UNIQUE(`source`,`external_id`)
);
--> statement-breakpoint
CREATE TABLE `training_schedules` (
	`id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`event_type` varchar(50) NOT NULL DEFAULT 'WORKSHOP',
	`start_date` timestamp NOT NULL,
	`end_date` timestamp NOT NULL,
	`course_id` varchar(36),
	`assessment_id` varchar(36),
	`target_department` varchar(100),
	`trainer_id` varchar(36),
	`venue` varchar(255) DEFAULT 'NSSTA Campus / Virtual',
	`status` varchar(30) NOT NULL DEFAULT 'SCHEDULED',
	`max_participants` int DEFAULT 30,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `training_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_sessions` (
	`id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`cohort_id` varchar(36) NOT NULL,
	`course_id` varchar(36),
	`trainer_id` varchar(36) NOT NULL,
	`session_date` timestamp NOT NULL,
	`start_time` varchar(20) NOT NULL DEFAULT '09:30',
	`end_time` varchar(20) NOT NULL DEFAULT '12:30',
	`venue` varchar(255) NOT NULL DEFAULT 'NSSTA Greater Noida / Hall A',
	`training_mode` varchar(50) NOT NULL DEFAULT 'CLASSROOM',
	`max_participants` int DEFAULT 40,
	`register_status` varchar(30) NOT NULL DEFAULT 'DRAFT',
	`schedule_id` varchar(36),
	`submitted_at` timestamp,
	`submitted_by` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `training_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `translation_cache` (
	`id` varchar(36) NOT NULL,
	`source_text_hash` varchar(64) NOT NULL,
	`source_language` varchar(16) NOT NULL,
	`target_language` varchar(16) NOT NULL,
	`source_type` varchar(32) NOT NULL,
	`translated_text` text NOT NULL,
	`provider` varchar(32) NOT NULL,
	`provider_version` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `translation_cache_id` PRIMARY KEY(`id`),
	CONSTRAINT `translation_cache_unique_idx` UNIQUE(`source_text_hash`,`source_language`,`target_language`,`source_type`,`provider_version`)
);
--> statement-breakpoint
CREATE TABLE `tutor_conversations` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL DEFAULT 'New Conversation',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tutor_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tutor_messages` (
	`id` varchar(36) NOT NULL,
	`conversation_id` varchar(36) NOT NULL,
	`role` varchar(20) NOT NULL,
	`content` text NOT NULL,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `tutor_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_access_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`role` varchar(40),
	`action` varchar(80) NOT NULL,
	`dataset_id` varchar(255),
	`file_id` varchar(500),
	`status` varchar(40) NOT NULL,
	`category` varchar(40),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitdata_access_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_activity_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`role` varchar(40),
	`action` varchar(80) NOT NULL,
	`dataset_id` varchar(255),
	`file_id` varchar(500),
	`status` varchar(40),
	`details` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitdata_activity_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_assignments` (
	`id` varchar(36) NOT NULL,
	`trainer_user_id` varchar(64) NOT NULL,
	`learner_user_id` varchar(64),
	`source_dataset_id` varchar(255) NOT NULL,
	`title` varchar(500),
	`tasks` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitdata_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_datasets` (
	`id` varchar(36) NOT NULL,
	`external_id` varchar(255) NOT NULL,
	`name` varchar(500) NOT NULL,
	`survey_round` varchar(100),
	`description` text,
	`source_url` text,
	`last_synced_at` timestamp,
	`title` varchar(500),
	`reference_id` varchar(255),
	`collection` varchar(255),
	`year` varchar(64),
	`source` varchar(100) DEFAULT 'MoSPI Microdata Portal',
	`access_status` varchar(100),
	`metadata` json,
	CONSTRAINT `unitdata_datasets_id` PRIMARY KEY(`id`),
	CONSTRAINT `unitdata_datasets_external_id_unique` UNIQUE(`external_id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_download_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`dataset_id` varchar(255) NOT NULL,
	`file_id` varchar(500) NOT NULL,
	`file_name` varchar(500),
	`status` varchar(40) NOT NULL,
	`category` varchar(40),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitdata_download_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_files` (
	`id` varchar(36) NOT NULL,
	`dataset_id` varchar(36) NOT NULL,
	`file_name` varchar(500) NOT NULL,
	`format` varchar(20),
	`size_bytes` int,
	`download_url` text,
	`checksum` varchar(64),
	`source_file_id` varchar(500),
	`access_status` varchar(100),
	`metadata` json,
	`last_synced_at` timestamp,
	CONSTRAINT `unitdata_files_id` PRIMARY KEY(`id`),
	CONSTRAINT `unitdata_files_dataset_name_unique` UNIQUE(`dataset_id`,`file_name`)
);
--> statement-breakpoint
CREATE TABLE `unitdata_search_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(64),
	`query` varchar(255),
	`page` int NOT NULL DEFAULT 1,
	`result_count` int NOT NULL DEFAULT 0,
	`mode` varchar(40),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `unitdata_search_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_profiles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`first_name` varchar(255),
	`last_name` varchar(255),
	`phone_number` varchar(32),
	`date_of_birth` timestamp,
	`address_line1` varchar(255),
	`address_line2` varchar(255),
	`city` varchar(128),
	`state` varchar(128),
	`country` varchar(128),
	`postal_code` varchar(32),
	`language_preference` varchar(16),
	`timezone` varchar(64),
	`bio` text,
	CONSTRAINT `user_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_roles` (
	`user_id` varchar(36) NOT NULL,
	`role_id` varchar(36) NOT NULL,
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_roles_user_id_role_id_pk` PRIMARY KEY(`user_id`,`role_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` text NOT NULL,
	`role` varchar(32) NOT NULL DEFAULT 'LEARNER',
	`organization_id` varchar(36),
	`is_active` boolean NOT NULL DEFAULT true,
	`username` varchar(64),
	`status` varchar(32) NOT NULL DEFAULT 'ACTIVE',
	`email_verified` boolean NOT NULL DEFAULT false,
	`mfa_enabled` boolean NOT NULL DEFAULT false,
	`avatar_url` text,
	`metadata` json,
	`preferred_language` varchar(16) DEFAULT 'en',
	`last_login_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE INDEX `activities_role_idx` ON `activities` (`job_role_id`);--> statement-breakpoint
CREATE INDEX `activity_competencies_activity_idx` ON `activity_competencies` (`activity_id`);--> statement-breakpoint
CREATE INDEX `ai_interactions_employee_idx` ON `ai_interactions` (`employee_id`);--> statement-breakpoint
CREATE INDEX `ai_interactions_type_idx` ON `ai_interactions` (`interaction_type`);--> statement-breakpoint
CREATE INDEX `answers_attempt_idx` ON `assessment_answers` (`attempt_id`);--> statement-breakpoint
CREATE INDEX `attempts_assessment_idx` ON `assessment_attempts` (`assessment_id`);--> statement-breakpoint
CREATE INDEX `attempts_employee_idx` ON `assessment_attempts` (`employee_id`);--> statement-breakpoint
CREATE INDEX `integrity_events_attempt_idx` ON `assessment_integrity_events` (`attempt_id`);--> statement-breakpoint
CREATE INDEX `integrity_events_employee_idx` ON `assessment_integrity_events` (`employee_id`);--> statement-breakpoint
CREATE INDEX `integrity_events_assessment_idx` ON `assessment_integrity_events` (`assessment_id`);--> statement-breakpoint
CREATE INDEX `assessment_questions_assessment_idx` ON `assessment_questions` (`assessment_id`);--> statement-breakpoint
CREATE INDEX `assessments_competency_idx` ON `assessments` (`competency_id`);--> statement-breakpoint
CREATE INDEX `assignment_activity_assignment_idx` ON `assignment_activity_logs` (`assignment_id`);--> statement-breakpoint
CREATE INDEX `assignment_allocations_assignment_idx` ON `assignment_allocations` (`assignment_id`);--> statement-breakpoint
CREATE INDEX `assignment_allocations_employee_idx` ON `assignment_allocations` (`employee_id`);--> statement-breakpoint
CREATE INDEX `assignment_submissions_assignment_idx` ON `assignment_submissions` (`assignment_id`);--> statement-breakpoint
CREATE INDEX `assignment_submissions_employee_idx` ON `assignment_submissions` (`employee_id`);--> statement-breakpoint
CREATE INDEX `assignment_submissions_status_idx` ON `assignment_submissions` (`status`);--> statement-breakpoint
CREATE INDEX `assignments_status_idx` ON `assignments` (`status`);--> statement-breakpoint
CREATE INDEX `assignments_competency_idx` ON `assignments` (`competency_id`);--> statement-breakpoint
CREATE INDEX `assignments_trainer_idx` ON `assignments` (`trainer_id`);--> statement-breakpoint
CREATE INDEX `assignments_cohort_idx` ON `assignments` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `att_corr_session_idx` ON `attendance_correction_requests` (`session_id`);--> statement-breakpoint
CREATE INDEX `att_corr_employee_idx` ON `attendance_correction_requests` (`employee_id`);--> statement-breakpoint
CREATE INDEX `att_corr_status_idx` ON `attendance_correction_requests` (`status`);--> statement-breakpoint
CREATE INDEX `att_hist_attendance_idx` ON `attendance_status_history` (`attendance_id`);--> statement-breakpoint
CREATE INDEX `att_hist_session_idx` ON `attendance_status_history` (`session_id`);--> statement-breakpoint
CREATE INDEX `att_hist_employee_idx` ON `attendance_status_history` (`employee_id`);--> statement-breakpoint
CREATE INDEX `cert_appr_cert_idx` ON `certificate_approval_history` (`certificate_id`);--> statement-breakpoint
CREATE INDEX `cert_appr_actor_idx` ON `certificate_approval_history` (`changed_by`);--> statement-breakpoint
CREATE INDEX `cert_verif_ref_idx` ON `certificate_verification_logs` (`verification_reference`);--> statement-breakpoint
CREATE INDEX `cert_verif_cert_idx` ON `certificate_verification_logs` (`certificate_id`);--> statement-breakpoint
CREATE INDEX `cert_employee_idx` ON `certificates` (`employee_id`);--> statement-breakpoint
CREATE INDEX `cert_cohort_idx` ON `certificates` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cert_course_idx` ON `certificates` (`course_id`);--> statement-breakpoint
CREATE INDEX `cert_status_idx` ON `certificates` (`status`);--> statement-breakpoint
CREATE INDEX `cohort_activity_cohort_idx` ON `cohort_activity_logs` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cohort_assessments_cohort_idx` ON `cohort_assessments` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cohort_attendance_cohort_idx` ON `cohort_attendance` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cohort_attendance_emp_idx` ON `cohort_attendance` (`employee_id`);--> statement-breakpoint
CREATE INDEX `cohort_courses_cohort_idx` ON `cohort_courses` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cohort_members_cohort_idx` ON `cohort_members` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `cohort_members_emp_idx` ON `cohort_members` (`employee_id`);--> statement-breakpoint
CREATE INDEX `cohorts_status_idx` ON `cohorts` (`status`);--> statement-breakpoint
CREATE INDEX `cohorts_dept_idx` ON `cohorts` (`department_id`);--> statement-breakpoint
CREATE INDEX `cohorts_trainer_idx` ON `cohorts` (`primary_trainer_id`);--> statement-breakpoint
CREATE INDEX `competencies_category_idx` ON `competencies` (`category_id`);--> statement-breakpoint
CREATE INDEX `competencies_domain_idx` ON `competencies` (`domain`);--> statement-breakpoint
CREATE INDEX `score_history_ec_idx` ON `competency_score_history` (`employee_competency_id`);--> statement-breakpoint
CREATE INDEX `course_competencies_competency_idx` ON `course_competencies` (`competency_id`);--> statement-breakpoint
CREATE INDEX `course_competencies_course_idx` ON `course_competencies` (`course_id`);--> statement-breakpoint
CREATE INDEX `courses_provider_idx` ON `courses` (`provider`);--> statement-breakpoint
CREATE INDEX `datagovin_records_resource_idx` ON `datagovin_records` (`resource_id`);--> statement-breakpoint
CREATE INDEX `datagovin_resources_sector_idx` ON `datagovin_resources` (`sector`);--> statement-breakpoint
CREATE INDEX `departments_org_idx` ON `departments` (`organization_id`);--> statement-breakpoint
CREATE INDEX `document_chunks_document_idx` ON `document_chunks` (`document_id`);--> statement-breakpoint
CREATE INDEX `document_embeddings_chunk_idx` ON `document_embeddings` (`chunk_id`);--> statement-breakpoint
CREATE INDEX `documents_org_idx` ON `documents` (`organization_id`);--> statement-breakpoint
CREATE INDEX `documents_status_idx` ON `documents` (`status`);--> statement-breakpoint
CREATE INDEX `email_verifications_token_idx` ON `email_verifications` (`token`);--> statement-breakpoint
CREATE INDEX `email_verifications_user_idx` ON `email_verifications` (`user_id`);--> statement-breakpoint
CREATE INDEX `employee_competencies_competency_idx` ON `employee_competencies` (`competency_id`);--> statement-breakpoint
CREATE INDEX `employee_competencies_employee_idx` ON `employee_competencies` (`employee_id`);--> statement-breakpoint
CREATE INDEX `employees_dept_idx` ON `employees` (`department_id`);--> statement-breakpoint
CREATE INDEX `employees_org_idx` ON `employees` (`organization_id`);--> statement-breakpoint
CREATE INDEX `employees_role_idx` ON `employees` (`job_role_id`);--> statement-breakpoint
CREATE INDEX `enrollments_employee_idx` ON `enrollments` (`employee_id`);--> statement-breakpoint
CREATE INDEX `esankhyiki_datasets_category_idx` ON `esankhyiki_datasets` (`category`);--> statement-breakpoint
CREATE INDEX `esankhyiki_indicators_dataset_idx` ON `esankhyiki_indicators` (`dataset_id`);--> statement-breakpoint
CREATE INDEX `sync_logs_source_idx` ON `integration_sync_logs` (`source`);--> statement-breakpoint
CREATE INDEX `sync_logs_status_idx` ON `integration_sync_logs` (`status`);--> statement-breakpoint
CREATE INDEX `intervention_activities_itv_idx` ON `intervention_activities` (`intervention_id`);--> statement-breakpoint
CREATE INDEX `intervention_activities_type_idx` ON `intervention_activities` (`type`);--> statement-breakpoint
CREATE INDEX `itv_progress_itv_idx` ON `intervention_activity_progress` (`intervention_id`);--> statement-breakpoint
CREATE INDEX `itv_progress_emp_idx` ON `intervention_activity_progress` (`employee_id`);--> statement-breakpoint
CREATE INDEX `itv_status_history_itv_idx` ON `intervention_status_history` (`intervention_id`);--> statement-breakpoint
CREATE INDEX `itv_verifications_itv_idx` ON `intervention_verifications` (`intervention_id`);--> statement-breakpoint
CREATE INDEX `itv_verifications_emp_idx` ON `intervention_verifications` (`employee_id`);--> statement-breakpoint
CREATE INDEX `job_roles_org_idx` ON `job_roles` (`organization_id`);--> statement-breakpoint
CREATE INDEX `learner_profiles_user_idx` ON `learner_profiles` (`user_id`);--> statement-breakpoint
CREATE INDEX `learner_skills_profile_idx` ON `learner_skills` (`learner_profile_id`);--> statement-breakpoint
CREATE INDEX `login_attempts_email_idx` ON `login_attempts` (`email`);--> statement-breakpoint
CREATE INDEX `login_attempts_user_idx` ON `login_attempts` (`user_id`);--> statement-breakpoint
CREATE INDEX `mospi_syncs_dataset_idx` ON `mospi_dataset_syncs` (`dataset_id`);--> statement-breakpoint
CREATE INDEX `mospi_records_dataset_idx` ON `mospi_statistical_records` (`dataset_id`);--> statement-breakpoint
CREATE INDEX `mospi_records_indicator_idx` ON `mospi_statistical_records` (`indicator_code`);--> statement-breakpoint
CREATE INDEX `wpi_period_idx` ON `mospi_wpi_records` (`year`,`month`);--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`);--> statement-breakpoint
CREATE INDEX `notifications_read_idx` ON `notifications` (`is_read`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_token_idx` ON `password_reset_tokens` (`token`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_user_idx` ON `password_reset_tokens` (`user_id`);--> statement-breakpoint
CREATE INDEX `questions_competency_idx` ON `questions` (`competency_id`);--> statement-breakpoint
CREATE INDEX `questions_review_idx` ON `questions` (`review_status`);--> statement-breakpoint
CREATE INDEX `recommendations_employee_idx` ON `recommendations` (`employee_id`);--> statement-breakpoint
CREATE INDEX `recommendations_score_idx` ON `recommendations` (`score`);--> statement-breakpoint
CREATE INDEX `role_competencies_role_idx` ON `role_competencies` (`job_role_id`);--> statement-breakpoint
CREATE INDEX `session_att_session_idx` ON `session_attendance` (`session_id`);--> statement-breakpoint
CREATE INDEX `session_att_cohort_idx` ON `session_attendance` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `session_att_emp_idx` ON `session_attendance` (`employee_id`);--> statement-breakpoint
CREATE INDEX `session_att_status_idx` ON `session_attendance` (`status`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `announcements_trainer_idx` ON `trainer_announcements` (`trainer_id`);--> statement-breakpoint
CREATE INDEX `announcements_target_idx` ON `trainer_announcements` (`target_type`);--> statement-breakpoint
CREATE INDEX `interventions_emp_idx` ON `training_interventions` (`employee_id`);--> statement-breakpoint
CREATE INDEX `interventions_trainer_idx` ON `training_interventions` (`trainer_id`);--> statement-breakpoint
CREATE INDEX `interventions_status_idx` ON `training_interventions` (`status`);--> statement-breakpoint
CREATE INDEX `interventions_comp_idx` ON `training_interventions` (`competency_id`);--> statement-breakpoint
CREATE INDEX `interventions_priority_idx` ON `training_interventions` (`priority`);--> statement-breakpoint
CREATE INDEX `training_programmes_source_idx` ON `training_programmes` (`source`);--> statement-breakpoint
CREATE INDEX `schedules_trainer_idx` ON `training_schedules` (`trainer_id`);--> statement-breakpoint
CREATE INDEX `schedules_start_idx` ON `training_schedules` (`start_date`);--> statement-breakpoint
CREATE INDEX `schedules_type_idx` ON `training_schedules` (`event_type`);--> statement-breakpoint
CREATE INDEX `training_sessions_cohort_idx` ON `training_sessions` (`cohort_id`);--> statement-breakpoint
CREATE INDEX `training_sessions_date_idx` ON `training_sessions` (`session_date`);--> statement-breakpoint
CREATE INDEX `training_sessions_trainer_idx` ON `training_sessions` (`trainer_id`);--> statement-breakpoint
CREATE INDEX `training_sessions_status_idx` ON `training_sessions` (`register_status`);--> statement-breakpoint
CREATE INDEX `translation_cache_hash_idx` ON `translation_cache` (`source_text_hash`);--> statement-breakpoint
CREATE INDEX `tutor_conversations_user_idx` ON `tutor_conversations` (`user_id`);--> statement-breakpoint
CREATE INDEX `tutor_messages_conv_idx` ON `tutor_messages` (`conversation_id`);--> statement-breakpoint
CREATE INDEX `unitdata_files_dataset_idx` ON `unitdata_files` (`dataset_id`);--> statement-breakpoint
CREATE INDEX `user_roles_user_idx` ON `user_roles` (`user_id`);--> statement-breakpoint
CREATE INDEX `users_org_idx` ON `users` (`organization_id`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);