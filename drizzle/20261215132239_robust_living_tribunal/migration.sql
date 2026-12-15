ALTER TABLE `track_submissions` ADD `provider` text;--> statement-breakpoint
ALTER TABLE `track_submissions` ADD `provider_track_id` text;--> statement-breakpoint
ALTER TABLE `track_submissions` ADD `artwork_url` text;--> statement-breakpoint
ALTER TABLE `track_submissions` ADD `preview_seconds` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_track_submissions` (
	`id` text PRIMARY KEY,
	`participant_id` text NOT NULL,
	`category_id` text NOT NULL,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	`provider` text,
	`provider_track_id` text,
	`artwork_url` text,
	`preview_seconds` integer DEFAULT 30 NOT NULL,
	CONSTRAINT `fk_track_submissions_participant_id_room_participants_id_fk` FOREIGN KEY (`participant_id`) REFERENCES `room_participants`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_track_submissions_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE,
	CONSTRAINT "submission_preview_seconds_check" CHECK("preview_seconds" BETWEEN 10 AND 30)
);
--> statement-breakpoint
INSERT INTO `__new_track_submissions`(`id`, `participant_id`, `category_id`, `title`, `artist`) SELECT `id`, `participant_id`, `category_id`, `title`, `artist` FROM `track_submissions`;--> statement-breakpoint
DROP TABLE `track_submissions`;--> statement-breakpoint
ALTER TABLE `__new_track_submissions` RENAME TO `track_submissions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `submission_participant_category_unique` ON `track_submissions` (`participant_id`,`category_id`);