CREATE TABLE `track_submissions` (
	`id` text PRIMARY KEY,
	`participant_id` text NOT NULL,
	`category_id` text NOT NULL,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	CONSTRAINT `fk_track_submissions_participant_id_room_participants_id_fk` FOREIGN KEY (`participant_id`) REFERENCES `room_participants`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_track_submissions_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE UNIQUE INDEX `submission_participant_category_unique` ON `track_submissions` (`participant_id`,`category_id`);