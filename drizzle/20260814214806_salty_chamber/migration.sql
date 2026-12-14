CREATE TABLE `categories` (
	`id` text PRIMARY KEY,
	`room_id` text NOT NULL,
	`label` text NOT NULL,
	CONSTRAINT `fk_categories_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY,
	`code` text NOT NULL UNIQUE,
	`name` text NOT NULL,
	`max_players` integer DEFAULT 6,
	`is_async` integer DEFAULT false,
	`status` text DEFAULT 'CREATION',
	`created_at` integer DEFAULT (strftime('%s', 'now'))
);
--> statement-breakpoint
CREATE TABLE `track_cache` (
	`id` text PRIMARY KEY,
	`query_hash` text NOT NULL UNIQUE,
	`isrc` text,
	`title` text NOT NULL,
	`artist` text NOT NULL,
	`cover_url` text,
	`preview_url` text,
	`provider` text DEFAULT 'spotify',
	`created_at` integer DEFAULT (strftime('%s', 'now'))
);
