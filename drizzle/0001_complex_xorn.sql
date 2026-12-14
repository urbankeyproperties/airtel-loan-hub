ALTER TABLE `applications` ADD `referenceCode` varchar(4);--> statement-breakpoint
ALTER TABLE `applications` ADD `guestToken` varchar(64);--> statement-breakpoint
ALTER TABLE `applications` ADD `guestState` varchar(32) DEFAULT 'awaiting_reference' NOT NULL;--> statement-breakpoint
ALTER TABLE `applications` ADD `telegramMessageId` int;--> statement-breakpoint
ALTER TABLE `applications` ADD `otpSubmittedAt` timestamp;--> statement-breakpoint
ALTER TABLE `applications` ADD CONSTRAINT `applications_referenceCode_unique` UNIQUE(`referenceCode`);--> statement-breakpoint
ALTER TABLE `applications` ADD CONSTRAINT `applications_guestToken_unique` UNIQUE(`guestToken`);