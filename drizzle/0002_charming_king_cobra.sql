ALTER TABLE `applications` DROP INDEX `applications_referenceCode_unique`;--> statement-breakpoint
UPDATE `applications` SET `guestState` = 'awaiting_transaction_reference' WHERE `guestState` = 'awaiting_reference';--> statement-breakpoint
ALTER TABLE `applications` MODIFY COLUMN `guestState` varchar(32) NOT NULL DEFAULT 'awaiting_transaction_reference';--> statement-breakpoint
ALTER TABLE `applications` ADD `transactionReference` varchar(120);--> statement-breakpoint
ALTER TABLE `applications` DROP COLUMN `referenceCode`;
