CREATE TABLE `custom_categories` (
	`key` text PRIMARY KEY,
	`label` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `room_participants` (
	`id` text PRIMARY KEY,
	`room_id` text NOT NULL,
	`client_id` text NOT NULL,
	`user_id` text NOT NULL,
	`user_name` text NOT NULL,
	`is_host` integer DEFAULT false,
	`joined_at` integer DEFAULT (strftime('%s', 'now')),
	CONSTRAINT `fk_room_participants_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `rooms` ADD `time_limit` integer DEFAULT 60 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `client_room_unique` ON `room_participants` (`room_id`,`client_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `username_room_unique` ON `room_participants` (`room_id`,`user_name`);