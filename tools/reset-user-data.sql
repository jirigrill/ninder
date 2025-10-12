-- Reset user data in Ninder database
-- Keeps categories and names, deletes all user-generated data

DELETE FROM custom_names;
DELETE FROM card_interactions;
DELETE FROM advices;
DELETE FROM category_history;
DELETE FROM sessions;
DELETE FROM users;
