CREATE TABLE `booking_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`studio_id` text NOT NULL,
	`booking_id` text NOT NULL,
	`from_status` text,
	`to_status` text NOT NULL,
	`actor` text NOT NULL,
	`actor_email` text,
	`memo` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "booking_events_actor" CHECK("booking_events"."actor" IN ('guest', 'owner', 'system'))
);
--> statement-breakpoint
CREATE INDEX `booking_events_booking` ON `booking_events` (`booking_id`,`id`);--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`studio_id` text NOT NULL,
	`room_id` text NOT NULL,
	`code` text NOT NULL,
	`date` text NOT NULL,
	`start_hour` integer NOT NULL,
	`end_hour` integer NOT NULL,
	`status` text NOT NULL,
	`source` text NOT NULL,
	`inquiry_id` text,
	`customer_name` text,
	`phone_normalized` text,
	`email` text,
	`headcount` integer,
	`amount` integer NOT NULL,
	`received_amount` integer,
	`payer_name` text,
	`deposit_deadline_at` integer,
	`token_hash` text,
	`idempotency_key` text,
	`memo` text,
	`pii_deleted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bookings_code_format" CHECK(length("bookings"."code") = 8 AND "bookings"."code" NOT GLOB '*[^0-9]*'),
	CONSTRAINT "bookings_date_format" CHECK("bookings"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "bookings_hours" CHECK("bookings"."start_hour" >= 0 AND "bookings"."start_hour" < "bookings"."end_hour" AND "bookings"."end_hour" <= 24),
	CONSTRAINT "bookings_status" CHECK("bookings"."status" IN ('pending_payment', 'confirmed', 'expired', 'cancelled', 'payment_checking', 'refund_pending', 'refunded', 'completed', 'no_show')),
	CONSTRAINT "bookings_source" CHECK("bookings"."source" IN ('web', 'naver', 'phone', 'dm', 'walk_in', 'other', 'block')),
	CONSTRAINT "bookings_amount" CHECK("bookings"."amount" >= 0),
	CONSTRAINT "bookings_pending_fields" CHECK("bookings"."status" <> 'pending_payment' OR ("bookings"."deposit_deadline_at" IS NOT NULL AND "bookings"."phone_normalized" IS NOT NULL)),
	CONSTRAINT "bookings_web_fields" CHECK("bookings"."source" <> 'web' OR "bookings"."pii_deleted_at" IS NOT NULL OR ("bookings"."customer_name" IS NOT NULL AND "bookings"."phone_normalized" IS NOT NULL AND "bookings"."email" IS NOT NULL AND "bookings"."payer_name" IS NOT NULL AND "bookings"."token_hash" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_code` ON `bookings` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_idempotency_key` ON `bookings` (`idempotency_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_inquiry_id` ON `bookings` (`inquiry_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_pending_phone` ON `bookings` (`studio_id`,`phone_normalized`) WHERE "bookings"."status" = 'pending_payment';--> statement-breakpoint
CREATE INDEX `bookings_studio_date` ON `bookings` (`studio_id`,`date`);--> statement-breakpoint
CREATE INDEX `bookings_pending_deadline` ON `bookings` (`deposit_deadline_at`) WHERE "bookings"."status" = 'pending_payment';--> statement-breakpoint
CREATE TABLE `inquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`studio_id` text NOT NULL,
	`room_id` text NOT NULL,
	`desired_date` text NOT NULL,
	`desired_start_hour` integer NOT NULL,
	`desired_end_hour` integer NOT NULL,
	`purpose` text NOT NULL,
	`headcount` integer NOT NULL,
	`equipment_note` text,
	`customer_name` text,
	`phone_normalized` text,
	`email` text,
	`status` text NOT NULL,
	`reject_reason` text,
	`decided_at` integer,
	`decided_by_email` text,
	`pii_deleted_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "inquiries_status" CHECK("inquiries"."status" IN ('open', 'approved', 'rejected')),
	CONSTRAINT "inquiries_desired_date" CHECK("inquiries"."desired_date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "inquiries_desired_hours" CHECK("inquiries"."desired_start_hour" >= 0 AND "inquiries"."desired_start_hour" < "inquiries"."desired_end_hour" AND "inquiries"."desired_end_hour" <= 24),
	CONSTRAINT "inquiries_contact" CHECK("inquiries"."pii_deleted_at" IS NOT NULL OR ("inquiries"."customer_name" IS NOT NULL AND "inquiries"."phone_normalized" IS NOT NULL AND "inquiries"."email" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` text PRIMARY KEY NOT NULL,
	`studio_id` text NOT NULL,
	`booking_id` text,
	`inquiry_id` text,
	`channel` text NOT NULL,
	`recipient_role` text NOT NULL,
	`recipient` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`last_attempt_at` integer,
	`sent_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "messages_channel" CHECK("messages"."channel" IN ('email', 'sms')),
	CONSTRAINT "messages_recipient_role" CHECK("messages"."recipient_role" IN ('guest', 'owner')),
	CONSTRAINT "messages_status" CHECK("messages"."status" IN ('queued', 'sent', 'failed')),
	CONSTRAINT "messages_target" CHECK(("messages"."booking_id" IS NULL) <> ("messages"."inquiry_id" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `messages_booking_kind` ON `messages` (`booking_id`,`kind`,`recipient_role`) WHERE "messages"."booking_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `messages_inquiry_kind` ON `messages` (`inquiry_id`,`kind`,`recipient_role`) WHERE "messages"."inquiry_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `messages_status_created` ON `messages` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `room_media` (
	`id` text PRIMARY KEY NOT NULL,
	`studio_id` text NOT NULL,
	`room_id` text NOT NULL,
	`kind` text NOT NULL,
	`r2_key` text NOT NULL,
	`sort_order` integer NOT NULL,
	`caption` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "room_media_kind" CHECK("room_media"."kind" IN ('photo', 'video'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `room_media_r2_key` ON `room_media` (`r2_key`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`studio_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`booking_mode` text NOT NULL,
	`capacity` integer NOT NULL,
	`hourly_rate` integer NOT NULL,
	`equipment` text DEFAULT '[]' NOT NULL,
	`layout_3d` text NOT NULL,
	`gltf_url` text,
	`sort_order` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "rooms_kind" CHECK("rooms"."kind" IN ('practice', 'hall')),
	CONSTRAINT "rooms_booking_mode" CHECK("rooms"."booking_mode" IN ('instant', 'inquiry')),
	CONSTRAINT "rooms_capacity" CHECK("rooms"."capacity" > 0),
	CONSTRAINT "rooms_hourly_rate" CHECK("rooms"."hourly_rate" >= 0)
);
--> statement-breakpoint
CREATE TABLE `slots` (
	`room_id` text NOT NULL,
	`date` text NOT NULL,
	`hour` integer NOT NULL,
	`studio_id` text NOT NULL,
	`booking_id` text NOT NULL,
	`is_cleanup` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`room_id`, `date`, `hour`),
	FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`studio_id`) REFERENCES `studios`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "slots_date_format" CHECK("slots"."date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "slots_hour" CHECK("slots"."hour" >= 0 AND "slots"."hour" <= 23)
);
--> statement-breakpoint
CREATE INDEX `slots_booking` ON `slots` (`booking_id`);--> statement-breakpoint
CREATE INDEX `slots_studio_date` ON `slots` (`studio_id`,`date`);--> statement-breakpoint
CREATE TABLE `studios` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`address` text NOT NULL,
	`bank_name` text NOT NULL,
	`bank_account` text NOT NULL,
	`bank_holder` text NOT NULL,
	`door_guide` text NOT NULL,
	`owner_phone` text NOT NULL,
	`owner_email` text NOT NULL,
	`floor_layout` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
