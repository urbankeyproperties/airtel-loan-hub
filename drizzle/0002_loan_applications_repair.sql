CREATE TABLE IF NOT EXISTS `loanApplications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(32) NOT NULL,
	`fullName` varchar(120) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`amount` int NOT NULL,
	`repaymentMonths` int NOT NULL,
	`status` enum('received','reviewing','approved','declined') NOT NULL DEFAULT 'received',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `loanApplications_id` PRIMARY KEY(`id`),
	CONSTRAINT `loanApplications_reference_unique` UNIQUE(`reference`)
);
