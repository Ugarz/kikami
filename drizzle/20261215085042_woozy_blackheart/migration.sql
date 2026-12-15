ALTER TABLE `room_participants` ADD `is_ready` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `room_participants` ADD `resume_token` text;