CREATE TABLE `application_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`applicationId` int NOT NULL,
	`type` varchar(40) NOT NULL,
	`message` text NOT NULL,
	`actorRole` varchar(20) NOT NULL,
	`actorName` varchar(120) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `application_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `applications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(16) NOT NULL,
	`userId` int NOT NULL,
	`product` enum('express','flex','plus') NOT NULL,
	`status` enum('submitted','under_review','approved','declined','disbursed','closed') NOT NULL DEFAULT 'submitted',
	`amount` int NOT NULL,
	`termMonths` int NOT NULL,
	`interestRateBps` int NOT NULL,
	`interest` int NOT NULL,
	`serviceFee` int NOT NULL,
	`monthlyPayment` int NOT NULL,
	`totalRepayable` int NOT NULL,
	`purpose` varchar(160) NOT NULL,
	`fullName` varchar(120) NOT NULL,
	`nationalId` varchar(20) NOT NULL,
	`dateOfBirth` date NOT NULL,
	`county` varchar(60) NOT NULL,
	`employmentStatus` varchar(40) NOT NULL,
	`employer` varchar(120),
	`monthlyIncome` int NOT NULL,
	`existingObligations` int NOT NULL DEFAULT 0,
	`decisionNote` text,
	`reviewedBy` varchar(120),
	`reviewedAt` timestamp,
	`disbursedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `applications_id` PRIMARY KEY(`id`),
	CONSTRAINT `applications_reference_unique` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE TABLE `documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`applicationId` int NOT NULL,
	`kind` enum('national_id_front','national_id_back','selfie') NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`mimeType` varchar(100) NOT NULL,
	`size` int NOT NULL,
	`storageKey` varchar(500),
	`dataUrl` mediumtext,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`applicationId` int,
	`title` varchar(160) NOT NULL,
	`body` text NOT NULL,
	`kind` enum('status','repayment','system') NOT NULL DEFAULT 'status',
	`readAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `repayments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`applicationId` int NOT NULL,
	`userId` int NOT NULL,
	`installmentNo` int NOT NULL,
	`amount` int NOT NULL,
	`dueDate` date NOT NULL,
	`paidAt` timestamp,
	`status` enum('due','paid','overdue') NOT NULL DEFAULT 'due',
	`method` varchar(40),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `repayments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`phone` varchar(20) NOT NULL,
	`fullName` varchar(120) NOT NULL,
	`pinHash` varchar(255) NOT NULL,
	`role` enum('customer','staff') NOT NULL DEFAULT 'customer',
	`creditScore` int NOT NULL DEFAULT 600,
	`creditLimit` int NOT NULL DEFAULT 5000,
	`walletBalance` int NOT NULL DEFAULT 0,
	`monthlyInflow` int NOT NULL DEFAULT 0,
	`tenureMonths` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_phone_unique` UNIQUE(`phone`)
);
--> statement-breakpoint
CREATE INDEX `events_application_idx` ON `application_events` (`applicationId`);--> statement-breakpoint
CREATE INDEX `applications_user_idx` ON `applications` (`userId`);--> statement-breakpoint
CREATE INDEX `applications_status_idx` ON `applications` (`status`);--> statement-breakpoint
CREATE INDEX `documents_application_idx` ON `documents` (`applicationId`);--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`userId`);--> statement-breakpoint
CREATE INDEX `repayments_application_idx` ON `repayments` (`applicationId`);--> statement-breakpoint
CREATE INDEX `repayments_user_idx` ON `repayments` (`userId`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`userId`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);