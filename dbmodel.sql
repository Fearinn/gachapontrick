-- ------
-- BGA framework: Gregory Isabelli & Emmanuel Colin & BoardGameArena
-- GachaponTrick implementation : © Matheus Gomes matheusgomesforwork@gmail.com
-- 
-- This code has been produced on the BGA studio platform for use on http://boardgamearena.com.
-- See http://en.boardgamearena.com/#!doc/Studio for more information.
-- -----
CREATE TABLE IF NOT EXISTS `toy` (
    `card_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `card_type` VARCHAR(16) NOT NULL,
    `card_type_arg` INT NOT NULL,
    `card_location` VARCHAR(32) NOT NULL,
    `card_location_arg` INT NOT NULL,
    `trickOrder` TINYINT NOT NULL DEFAULT 0,
    PRIMARY KEY (`card_id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 AUTO_INCREMENT = 1;
ALTER TABLE `player`
ADD `eliminatedFromRound` TINYINT NOT NULL DEFAULT 0;
ALTER TABLE `player`
ADD `playedTrick` TINYINT NOT NULL DEFAULT 0;