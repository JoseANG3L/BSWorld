BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.profile_frames ADD COLUMN IF NOT EXISTS image_effect text;
ALTER TABLE public.profile_frames DROP CONSTRAINT IF EXISTS profile_frames_image_effect_check;
ALTER TABLE public.profile_frames ADD CONSTRAINT profile_frames_image_effect_check CHECK (
  image_effect IS NULL OR image_effect IN (
    'pulse','orbit','flame','frost','galaxy','solar','lightning','prism',
    'aurora','blossom','vortex','eclipse','runes','phoenix','constellation','glitch',
    'motion-breathe','motion-float','motion-tilt','motion-chroma','motion-gel','motion-focus','motion-depth','motion-phase'
  )
);

-- Image animation is now explicit. The remaining original frames animate their borders.
UPDATE public.profile_frames SET image_effect = effect
WHERE id IN (
  'arctic-frost','luminous-lotus','northern-aurora',
  'cosmic-galaxy','incandescent-vortex','lunar-eclipse',
  'legendary-prism','phoenix-flame','arcane-crystal',
  'infinite-aurora','cosmic-rebirth','dimensional-glitch','prismatic-genesis'
) AND image_effect IS NULL;

INSERT INTO public.profile_frames (id,title,description,price,effect,color_primary,color_secondary,color_accent,sort_order,rarity,image_effect) VALUES
  ('breathing-moon','Respiración lunar','El avatar pulsa con una expansión suave y un brillo lunar.',150,'pulse','#6366f1','#a5b4fc','#f0f9ff',370,'rare','motion-breathe'),
  ('sky-drift','Flotación celeste','La imagen se desliza suavemente como si flotara.',325,'orbit','#0284c7','#38bdf8','#e0f2fe',380,'special','motion-float'),
  ('luminous-sway','Balanceo luminoso','El rostro se balancea dentro de un halo turquesa.',375,'aurora','#0f766e','#2dd4bf','#fef3c7',390,'special','motion-tilt'),
  ('chromatic-echo','Eco cromático','Los colores de la imagen se transforman de forma continua.',575,'prism','#db2777','#22d3ee','#fef08a',400,'epic','motion-chroma'),
  ('elastic-star','Gelatina estelar','La imagen se estira y comprime con un movimiento elástico.',630,'constellation','#7e22ce','#d946ef','#fef3c7',410,'epic','motion-gel'),
  ('crystal-focus','Enfoque de cristal','El avatar se acerca y recupera su nitidez entre reflejos helados.',875,'frost','#0369a1','#67e8f9','#ffffff',420,'legendary','motion-focus'),
  ('astral-parallax','Paralaje astral','Da profundidad al avatar con inclinaciones tridimensionales.',980,'galaxy','#4338ca','#a78bfa','#fef3c7',430,'legendary','motion-depth'),
  ('dimensional-phase','Fase dimensional','La imagen se inclina y cambia de color con un efecto espectral.',1450,'glitch','#be185d','#06b6d4','#f5d0fe',440,'mythic','motion-phase')
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
  price=EXCLUDED.price, effect=EXCLUDED.effect, color_primary=EXCLUDED.color_primary,
  color_secondary=EXCLUDED.color_secondary, color_accent=EXCLUDED.color_accent,
  sort_order=EXCLUDED.sort_order, rarity=EXCLUDED.rarity, image_effect=EXCLUDED.image_effect;

NOTIFY pgrst, 'reload schema';
COMMIT;
