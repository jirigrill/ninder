-- Migration for custom names feature
-- This removes custom_name_interactions table and foreign key constraint

-- Drop custom_name_interactions table if it exists
DROP TABLE IF EXISTS custom_name_interactions;

-- Remove foreign key constraint from card_interactions to allow negative IDs
ALTER TABLE card_interactions DROP CONSTRAINT IF EXISTS card_interactions_name_id_fkey;
