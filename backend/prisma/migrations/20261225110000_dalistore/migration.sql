-- Nouveau nom de la boutique. Un nom déjà personnalisé dans les paramètres est conservé.
ALTER TABLE "StoreSettings" ALTER COLUMN "storeName" SET DEFAULT 'DaliStore',
ALTER COLUMN "emailFromName" SET DEFAULT 'DaliStore';
UPDATE "StoreSettings" SET "storeName" = 'DaliStore' WHERE "storeName" = 'Midi & Quart';
UPDATE "StoreSettings" SET "emailFromName" = 'DaliStore' WHERE "emailFromName" = 'Midi & Quart';
