CREATE TABLE `round_answers` (
	`id` text PRIMARY KEY,
	`submission_id` text NOT NULL,
	`participant_id` text NOT NULL,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	`category_id` text,
	`owner_id` text,
	`points` integer DEFAULT 0 NOT NULL,
	CONSTRAINT `fk_round_answers_submission_id_track_submissions_id_fk` FOREIGN KEY (`submission_id`) REFERENCES `track_submissions`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_round_answers_participant_id_room_participants_id_fk` FOREIGN KEY (`participant_id`) REFERENCES `room_participants`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `rooms` ADD `current_round` integer DEFAULT -1 NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `round_started_at` integer;--> statement-breakpoint
ALTER TABLE `rooms` ADD `round_order` text;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_rooms` (
	`id` text PRIMARY KEY,
	`code` text NOT NULL UNIQUE,
	`name` text NOT NULL,
	`max_players` integer DEFAULT 6,
	`time_limit` integer DEFAULT 120 NOT NULL,
	`current_round` integer DEFAULT -1 NOT NULL,
	`round_started_at` integer,
	`round_order` text,
	`is_async` integer DEFAULT false,
	`status` text DEFAULT 'CREATION',
	`created_at` integer DEFAULT (strftime('%s', 'now'))
);
--> statement-breakpoint
INSERT INTO `__new_rooms`(`id`, `code`, `name`, `max_players`, `time_limit`, `is_async`, `status`, `created_at`) SELECT `id`, `code`, `name`, `max_players`, `time_limit`, `is_async`, `status`, `created_at` FROM `rooms`;--> statement-breakpoint
DROP TABLE `rooms`;--> statement-breakpoint
ALTER TABLE `__new_rooms` RENAME TO `rooms`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `round_answer_unique` ON `round_answers` (`submission_id`,`participant_id`);