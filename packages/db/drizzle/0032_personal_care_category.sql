-- New default expense category "Cuidados Pessoais" for every existing user. "Higiene" moves from
-- "Saúde" into it, keeping its id, so transactions and budgets stay attached.
INSERT INTO "categories" ("user_id", "name", "type", "icon")
SELECT "user"."id", 'Cuidados Pessoais', 'expense', 'bi-stars'
FROM "user"
WHERE NOT EXISTS (
  SELECT 1 FROM "categories" "existing"
  WHERE "existing"."user_id" = "user"."id"
    AND "existing"."parent_id" IS NULL
    AND "existing"."type" = 'expense'
    AND "existing"."name" = 'Cuidados Pessoais'
);
--> statement-breakpoint
UPDATE "categories" "hygiene"
SET "parent_id" = "personal_care"."id", "updated_at" = now()
FROM "categories" "health", "categories" "personal_care"
WHERE "hygiene"."parent_id" = "health"."id"
  AND "hygiene"."name" = 'Higiene'
  AND "hygiene"."type" = 'expense'
  AND "health"."name" = 'Saúde'
  AND "health"."parent_id" IS NULL
  AND "health"."type" = 'expense'
  AND "personal_care"."user_id" = "hygiene"."user_id"
  AND "personal_care"."name" = 'Cuidados Pessoais'
  AND "personal_care"."parent_id" IS NULL
  AND "personal_care"."type" = 'expense'
  AND NOT EXISTS (
    SELECT 1 FROM "categories" "taken"
    WHERE "taken"."parent_id" = "personal_care"."id" AND "taken"."name" = 'Higiene'
  );
--> statement-breakpoint
INSERT INTO "categories" ("user_id", "name", "type", "icon", "parent_id")
SELECT "personal_care"."user_id", "child"."name", 'expense', "child"."icon", "personal_care"."id"
FROM "categories" "personal_care"
CROSS JOIN (
  VALUES
    ('Cosméticos e Perfumaria', 'bi-droplet'),
    ('Estética', 'bi-gem'),
    ('Higiene', 'bath'),
    ('Salão e Barbearia', 'bi-scissors')
) AS "child" ("name", "icon")
WHERE "personal_care"."parent_id" IS NULL
  AND "personal_care"."type" = 'expense'
  AND "personal_care"."name" = 'Cuidados Pessoais'
  AND NOT EXISTS (
    SELECT 1 FROM "categories" "existing"
    WHERE "existing"."user_id" = "personal_care"."user_id"
      AND "existing"."parent_id" = "personal_care"."id"
      AND "existing"."name" = "child"."name"
      AND "existing"."type" = 'expense'
  );
