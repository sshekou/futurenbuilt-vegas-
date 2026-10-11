CREATE TABLE `website_audit_budgets` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `website_audit_budgets_expiry` ON `website_audit_budgets` (`expires_at`);--> statement-breakpoint
CREATE TABLE `website_audit_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`result_json` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `website_audit_cache_expiry` ON `website_audit_cache` (`expires_at`);--> statement-breakpoint
CREATE TABLE `website_audit_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_hash` text NOT NULL,
	`target` text NOT NULL,
	`status` text NOT NULL,
	`state_json` text NOT NULL,
	`result_json` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`lease_until` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `website_audit_jobs_expiry` ON `website_audit_jobs` (`expires_at`);--> statement-breakpoint
CREATE INDEX `website_audit_jobs_owner` ON `website_audit_jobs` (`owner_hash`,`created_at`);--> statement-breakpoint
CREATE INDEX `website_audit_jobs_lease` ON `website_audit_jobs` (`lease_until`);