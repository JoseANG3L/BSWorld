-- Apply after diverse_profile_frames.sql, with the rarity-aware frontend.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Common frames have thin, static borders. Keep their original IDs and prices.
UPDATE public.profile_frames AS frame
SET description = revised.description
FROM (VALUES
  ('violet-pulse', 'Un anillo estático en tonos de violeta y lavanda.'),
  ('neon-orbit', 'Un borde azul eléctrico con un brillo fijo.'),
  ('steel-circle', 'Un borde plateado de acabado metálico.'),
  ('mint-breeze', 'Un borde suave en tonos de menta.'),
  ('amber-halo', 'Un anillo de color ámbar con un acabado cálido.'),
  ('lavender-light', 'Un borde estático con reflejos lilas.'),
  ('silver-waves', 'Un borde de plata con líneas onduladas fijas.'),
  ('golden-sparkle', 'Un anillo dorado con un acabado luminoso fijo.')
) AS revised(id, description)
WHERE frame.id = revised.id AND frame.rarity = 'common';

-- Preserve image animations and align their rarity and current price with the
-- epic tier. Historical points_spent and equipped/purchased IDs are untouched.
UPDATE public.profile_frames AS frame
SET rarity = 'epic', price = revised.price
FROM (VALUES
  ('breathing-moon', 455),
  ('sky-drift', 470),
  ('arctic-frost', 480),
  ('luminous-lotus', 525),
  ('luminous-sway', 535),
  ('northern-aurora', 565),
  ('neon-circuit', 610)
) AS revised(id, price)
WHERE frame.id = revised.id AND frame.image_effect IS NOT NULL;

-- Frame prices and ownership are read from the same authoritative catalog by
-- get_reward_shop, redeem_profile_frame, and get_public_avatar_frames.
NOTIFY pgrst, 'reload schema';
COMMIT;
