CREATE TABLE `price_records` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`amount` real NOT NULL,
	`regular` real,
	`date` text NOT NULL,
	`store` text NOT NULL,
	`url` text,
	`status` text NOT NULL,
	`note` text NOT NULL,
	`is_promo` integer NOT NULL,
	`current` integer NOT NULL,
	`checked_at` text NOT NULL,
	coupon text,
	expires_at text,
	comparable integer NOT NULL
);
