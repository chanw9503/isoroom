ALTER TABLE `inquiries` ADD `idempotency_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `inquiries_idempotency_key` ON `inquiries` (`idempotency_key`);