ALTER TABLE `categories` ADD `slug` text NOT NULL DEFAULT '';--> statement-breakpoint
UPDATE `categories` SET `slug` = `id`;--> statement-breakpoint
CREATE UNIQUE INDEX `category_room_slug_unique` ON `categories` (`room_id`,`slug`);--> statement-breakpoint
DROP TABLE `custom_categories`;