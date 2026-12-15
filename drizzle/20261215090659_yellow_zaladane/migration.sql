ALTER TABLE `custom_categories` ADD `audience` text DEFAULT 'adult' NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `mode` text DEFAULT 'adult' NOT NULL;