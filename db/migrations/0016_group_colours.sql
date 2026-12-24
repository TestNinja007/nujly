-- Each group keeps a colour.
--
-- Decided on 17 December 2026, and put to use on 23 December, when the
-- dashboard took sample E's covers, one tinted cover a group. The reasoning
-- is in CLAUDE.md, under "The dashboard: a cover for each group".
--
-- The colour a person picked, as #rrggbb: one of nine, or any other from a
-- hue slider. The browser works a cover's tint and its ink out from it, at
-- lightnesses that keep the group's name readable, so no colour stored here
-- can make a cover hard to read.
ALTER TABLE folders
    ADD COLUMN color text NOT NULL DEFAULT '#4338ca'
        CONSTRAINT folders_color_hex CHECK (color ~ '^#[0-9a-f]{6}$');

-- Groups that already exist take the nine in turn, in the order each person
-- made them, as a new group takes the next of the nine not in use
-- (src/api/src/domain/groupColors.ts). The default stays for a row written
-- without a colour, as a test's might be.
UPDATE folders f
   SET color = (ARRAY['#4338ca', '#b37903', '#29885e', '#cd5537', '#666680',
                      '#2580c1', '#c24173', '#1d878c', '#718b3d'])[(1 + (o.n - 1) % 9)::int]
  FROM (SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY created_at, id) AS n
          FROM folders) o
 WHERE o.id = f.id;
