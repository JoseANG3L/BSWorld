BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.profile_frames ADD COLUMN IF NOT EXISTS rarity text NOT NULL DEFAULT 'common';
ALTER TABLE public.profile_frames DROP CONSTRAINT IF EXISTS profile_frames_rarity_check;
ALTER TABLE public.profile_frames ADD CONSTRAINT profile_frames_rarity_check
  CHECK (rarity IN ('common','rare','special','epic','legendary','mythic'));

ALTER TABLE public.profile_frames DROP CONSTRAINT IF EXISTS profile_frames_effect_check;
ALTER TABLE public.profile_frames ADD CONSTRAINT profile_frames_effect_check
  CHECK (effect IN ('pulse','orbit','flame','frost','galaxy','solar','lightning','prism',
    'aurora','blossom','vortex','eclipse','runes','phoenix','constellation','glitch'));

-- Keep the original frame identifiers, prices and ownership records.
UPDATE public.profile_frames AS frame SET rarity = original.rarity
FROM (VALUES
  ('violet-pulse','common'), ('neon-orbit','common'),
  ('rose-spark','rare'), ('arctic-frost','rare'), ('magma-flame','rare'),
  ('ocean-tide','special'), ('emerald-orbit','special'), ('solar-crown','special'),
  ('cosmic-galaxy','epic'), ('electric-storm','epic'), ('royal-aura','epic'),
  ('legendary-prism','legendary')
) AS original(id,rarity)
WHERE frame.id = original.id AND frame.rarity IS DISTINCT FROM original.rarity;

INSERT INTO public.profile_frames (id,title,description,price,effect,color_primary,color_secondary,color_accent,sort_order,rarity) VALUES
  ('steel-circle','Círculo de acero','Un borde plateado con reflejos en movimiento.',50,'pulse','#64748b','#94a3b8','#f1f5f9',130,'common'),
  ('mint-breeze','Brisa menta','Un brillo suave en tonos de menta.',65,'pulse','#0d9488','#5eead4','#f0fdfa',140,'common'),
  ('amber-halo','Halo ámbar','Un destello cálido y pulsante.',75,'pulse','#b45309','#fbbf24','#fef3c7',150,'common'),
  ('lavender-light','Luz lavanda','Un anillo lila con pequeños reflejos en órbita.',90,'orbit','#8b5cf6','#a5b4fc','#ddd6fe',160,'common'),
  ('coral-orbit','Órbita coral','Un anillo de coral con chispas de luz.',160,'orbit','#e11d48','#fb7185','#fed7aa',170,'rare'),
  ('lunar-mist','Niebla lunar','Reflejos fríos con un acabado cristalino.',210,'frost','#6366f1','#a5b4fc','#f1f5f9',180,'rare'),
  ('cobalt-spark','Chispa cobalto','Pequeñas descargas azules alrededor del avatar.',240,'lightning','#1d4ed8','#38bdf8','#f0f9ff',190,'rare'),
  ('luminous-lotus','Loto luminoso','Pétalos de luz rosada que giran suavemente.',320,'blossom','#be185d','#f472b6','#fce7f3',200,'special'),
  ('golden-dunes','Dunas doradas','Capas de arena luminosa en tonos de oro.',360,'solar','#b45309','#f59e0b','#fde68a',210,'special'),
  ('northern-aurora','Aurora boreal','Ondas de color verde y azul en movimiento.',390,'aurora','#0f766e','#34d399','#93c5fd',220,'special'),
  ('incandescent-vortex','Vórtice incandescente','Espirales de fuego que rodean el avatar.',550,'vortex','#b91c1c','#f97316','#fef08a',230,'epic'),
  ('lunar-eclipse','Eclipse lunar','Una corona de luz recorre un anillo oscuro.',600,'eclipse','#312e81','#a78bfa','#f5f3ff',240,'epic'),
  ('rune-ring','Anillo de runas','Grabados de luz dibujados en un anillo giratorio.',625,'runes','#7e22ce','#e879f9','#fef3c7',250,'epic'),
  ('phoenix-flame','Fénix','Plumas incandescentes y destellos de fuego.',750,'phoenix','#dc2626','#fb923c','#fef3c7',260,'legendary'),
  ('astral-crown','Corona astral','Una corona violeta con estrellas orbitantes.',850,'constellation','#4338ca','#a78bfa','#fef3c7',270,'legendary'),
  ('obsidian-storm','Tormenta de obsidiana','Rayos morados sobre un anillo de obsidiana.',900,'lightning','#18181b','#a855f7','#f5d0fe',280,'legendary'),
  ('arcane-crystal','Cristal arcano','Cristales de luz turquesa y violeta.',950,'frost','#0e7490','#a78bfa','#ecfeff',290,'legendary'),
  ('emerald-dragon','Dragón esmeralda','Llamas verdes con destellos dorados.',1000,'phoenix','#065f46','#34d399','#fde68a',300,'legendary'),
  ('singularity','Singularidad','Un vórtice oscuro con luz cósmica.',1100,'vortex','#1e1b4b','#7c3aed','#e879f9',310,'mythic'),
  ('infinite-aurora','Aurora infinita','Ondas iridiscentes de color en órbita.',1200,'aurora','#7c3aed','#22d3ee','#f9a8d4',320,'mythic'),
  ('cosmic-rebirth','Renacer cósmico','Llamas astrales de azul y púrpura.',1300,'phoenix','#4f46e5','#d946ef','#f0abfc',330,'mythic'),
  ('constellation-crown','Corona de constelaciones','Estrellas luminosas que forman una corona.',1400,'constellation','#1d4ed8','#38bdf8','#fef08a',340,'mythic'),
  ('dimensional-glitch','Glitch dimensional','Fragmentos de neón cambian de posición.',1500,'glitch','#0891b2','#e11d48','#f5f3ff',350,'mythic'),
  ('prismatic-genesis','Génesis prismático','Reflejos multicolores y una corona radiante.',1600,'prism','#f43f5e','#22d3ee','#fde68a',360,'mythic')
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
  price=EXCLUDED.price, effect=EXCLUDED.effect, color_primary=EXCLUDED.color_primary,
  color_secondary=EXCLUDED.color_secondary, color_accent=EXCLUDED.color_accent,
  sort_order=EXCLUDED.sort_order, rarity=EXCLUDED.rarity;

NOTIFY pgrst, 'reload schema';
COMMIT;
