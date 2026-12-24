-- Apply after rebalance_profile_frame_rarities.sql with the updated avatar renderer.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.profile_frames DROP CONSTRAINT IF EXISTS profile_frames_image_effect_check;
ALTER TABLE public.profile_frames ADD CONSTRAINT profile_frames_image_effect_check CHECK (
  image_effect IS NULL OR image_effect IN (
    'pulse','orbit','flame','frost','galaxy','solar','lightning','prism',
    'aurora','blossom','vortex','eclipse','runes','phoenix','constellation','glitch',
    'motion-breathe','motion-float','motion-tilt','motion-chroma','motion-gel','motion-focus','motion-depth','motion-phase',
    'motion-wave','motion-scan','motion-daybreak','motion-lens','motion-noir','motion-shockwave',
    'motion-thermal','motion-nebula','motion-fracture',
    'theme-aurora','theme-prism','theme-quantum','theme-arcane','theme-cosmic','theme-seraph','theme-circuit','theme-winter','theme-time',
    'theme-ocean','theme-arcade','theme-autumn','theme-pirate','theme-cinema','theme-medieval','theme-halloween','theme-music','theme-christmas'
  )
);

-- Redesign duplicate animations in place to preserve previously purchased cosmetics.
UPDATE public.profile_frames AS frame SET image_effect = revised.image_effect, description = revised.description
FROM (VALUES
  ('infinite-aurora','theme-aurora','Cortinas de luz boreal fluyen alrededor de la imagen con un brillo delicado.'),
  ('prismatic-genesis','theme-prism','Facetas de cristal y destellos multicolores iluminan el borde del avatar.'),
  ('quantum-gate','theme-quantum','Anillos cuánticos giran y emiten pulsos de luz alrededor del avatar.'),
  ('arcane-crystal','theme-arcane','Un libro de hechizos y destellos mágicos acompañan los reflejos del cristal.'),
  ('cosmic-rebirth','theme-cosmic','Una estrella renace entre llamas y pequeñas chispas cósmicas.'),
  ('celestial-seraph','theme-seraph','Plumas luminosas se balancean junto a un halo celestial.'),
  ('neon-circuit','theme-circuit','Un procesador y circuitos emiten señales de luz en el perímetro.'),
  ('frozen-shards','theme-winter','Copos de nieve y cristales helados se iluminan en los extremos del marco.'),
  ('dimensional-phase','theme-time','Un reloj y un reloj de arena marcan el paso del tiempo sobre un anillo dimensional.')
) AS revised(id,image_effect,description)
WHERE frame.id = revised.id;

INSERT INTO public.profile_frames (id,title,description,price,effect,color_primary,color_secondary,color_accent,sort_order,rarity,image_effect) VALUES
  ('liquid-crystal','Océano profundo','Peces, gotas y ondas marinas acompañan el avatar con reflejos turquesa.',650,'ripple','#0e7490','#22d3ee','#ccfbf1',570,'epic','theme-ocean'),
  ('neon-scanner','Arcade retro','Un mando, una palanca y destellos de píxeles recrean una máquina arcade.',665,'pixel','#3b0764','#f472b6','#a7f3d0',580,'epic','theme-arcade'),
  ('golden-daybreak','Bosque otoñal','Hojas doradas caen y se balancean entre reflejos del bosque.',680,'vines','#92400e','#f97316','#fef3c7',590,'epic','theme-autumn'),
  ('prismatic-lens','Aventura pirata','Una calavera, un ancla y una brújula adornan un borde dorado de estilo náutico.',975,'runes','#422006','#b45309','#fef3c7',600,'legendary','theme-pirate'),
  ('silver-noir','Cine clásico','Cintas de película y una claqueta acompañan un revelado monocromático suave.',1025,'eclipse','#334155','#94a3b8','#f8fafc',610,'legendary','theme-cinema'),
  ('astral-impact','Guardián medieval','Espadas, un escudo y gemas brillantes forman una armadura alrededor del avatar.',1075,'crown','#374151','#c0a36e','#fef3c7',620,'legendary','theme-medieval'),
  ('thermal-spectrum','Noche de Halloween','Fantasmas flotan al lado de una luna encantada y pequeñas llamas.',1500,'flame','#4c1d95','#f97316','#ffedd5',630,'mythic','theme-halloween'),
  ('living-nebula','Festival musical','Auriculares, notas y luces rítmicas decoran el marco con colores vibrantes.',1650,'pulse','#6d28d9','#ec4899','#67e8f9',640,'mythic','theme-music'),
  ('temporal-fracture','Navidad encantada','Un árbol, bastones de caramelo y un regalo brillan entre luces festivas.',1850,'sparkle','#b91c1c','#16a34a','#fef3c7',650,'mythic','theme-christmas')
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
  effect=EXCLUDED.effect, color_primary=EXCLUDED.color_primary, color_secondary=EXCLUDED.color_secondary,
  color_accent=EXCLUDED.color_accent, image_effect=EXCLUDED.image_effect;

NOTIFY pgrst, 'reload schema';
COMMIT;
