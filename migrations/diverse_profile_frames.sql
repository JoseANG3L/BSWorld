-- Apply after avatar_image_motion_frames.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.profile_frames DROP CONSTRAINT IF EXISTS profile_frames_effect_check;
ALTER TABLE public.profile_frames ADD CONSTRAINT profile_frames_effect_check CHECK (
  effect IN (
    'pulse','orbit','flame','frost','galaxy','solar','lightning','prism',
    'aurora','blossom','vortex','eclipse','runes','phoenix','constellation','glitch',
    'ripple','sparkle','heart','pixel','vines','tech','comet','wings','crown','shatter','portal'
  )
);

-- Refine existing cosmetics while retaining their IDs, prices, rarity and image effects.
UPDATE public.profile_frames AS frame SET effect = revised.effect, description = revised.description
FROM (VALUES
  ('rose-spark','sparkle','Estrellas y chispas rosadas que se iluminan de forma alternada.'),
  ('ocean-tide','ripple','Ondas turquesas que se expanden como una marea luminosa.'),
  ('lavender-light','sparkle','Destellos de lavanda que brillan en distintos puntos del borde.'),
  ('royal-aura','crown','Una corona de oro y púrpura con destellos sobre el avatar.'),
  ('cosmic-galaxy','galaxy','Una nebulosa violeta con estrellas que titilan.'),
  ('luminous-lotus','blossom','Pétalos de luz rosada que se abren y cierran suavemente.'),
  ('rune-ring','runes','Runas luminosas que se iluminan por turnos.'),
  ('astral-crown','crown','Una corona violeta con pequeñas estrellas luminosas.'),
  ('infinite-aurora','aurora','Ondas iridiscentes que recorren el borde de color.'),
  ('emerald-dragon','phoenix','Alas esmeralda con reflejos dorados que se expanden suavemente.')
) AS revised(id,effect,description)
WHERE frame.id = revised.id;

INSERT INTO public.profile_frames (id,title,description,price,effect,color_primary,color_secondary,color_accent,sort_order,rarity,image_effect) VALUES
  ('silver-waves','Ondas plateadas','Ondas circulares de plata se expanden y desaparecen.',55,'ripple','#475569','#94a3b8','#f8fafc',450,'common',NULL),
  ('golden-sparkle','Destellos dorados','Pequeñas estrellas de oro se encienden de forma alternada.',85,'sparkle','#92400e','#fbbf24','#fef3c7',460,'common',NULL),
  ('heart-beat','Latido de corazón','Corazones rosas palpitan en los extremos del marco.',170,'heart','#be185d','#f472b6','#fce7f3',470,'rare',NULL),
  ('retro-pixels','Píxeles retro','Bloques de neón se desplazan a pequeños saltos.',220,'pixel','#4338ca','#22d3ee','#fef08a',480,'rare',NULL),
  ('jade-vines','Enredadera de jade','Hojas esmeralda se balancean sobre un borde vegetal.',340,'vines','#166534','#4ade80','#d9f99d',490,'special',NULL),
  ('neon-circuit','Circuito neón','Terminales de luz se activan mientras el avatar cambia de color.',410,'tech','#155e75','#22d3ee','#a7f3d0',500,'special','motion-chroma'),
  ('meteor-trail','Lluvia de meteoros','Estelas estelares cruzan diagonalmente los extremos del marco.',570,'comet','#312e81','#60a5fa','#fef3c7',510,'epic',NULL),
  ('shadow-wings','Alas de sombra','Dos alas violetas se abren y cierran alrededor del avatar.',690,'wings','#312e81','#9333ea','#c4b5fd',520,'epic',NULL),
  ('golden-regalia','Corona imperial','Una corona dorada y una gema inferior brillan por turnos.',880,'crown','#92400e','#f59e0b','#fff7cc',530,'legendary',NULL),
  ('frozen-shards','Fragmentos boreales','Cristales facetados crecen mientras el avatar cambia de enfoque.',960,'shatter','#075985','#67e8f9','#f8fafc',540,'legendary','motion-focus'),
  ('celestial-seraph','Serafín celestial','Alas de luz marfil acompañan la flotación de la imagen.',1350,'wings','#c2410c','#fcd34d','#fff7ed',550,'mythic','motion-float'),
  ('quantum-gate','Portal cuántico','Un portal de energía se deforma mientras el avatar adquiere profundidad.',1700,'portal','#581c87','#06b6d4','#f5d0fe',560,'mythic','motion-depth')
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
  price=EXCLUDED.price, effect=EXCLUDED.effect, color_primary=EXCLUDED.color_primary,
  color_secondary=EXCLUDED.color_secondary, color_accent=EXCLUDED.color_accent,
  sort_order=EXCLUDED.sort_order, rarity=EXCLUDED.rarity, image_effect=EXCLUDED.image_effect;

NOTIFY pgrst, 'reload schema';
COMMIT;
