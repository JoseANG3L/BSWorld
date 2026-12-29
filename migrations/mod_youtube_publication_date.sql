-- El día que muestra YouTube es independiente de la zona horaria del visitante.
-- Las consultas de orden y filtros siguen utilizando el instante exacto en creado.
ALTER TABLE public.content ADD COLUMN IF NOT EXISTS fecha_youtube date;
NOTIFY pgrst, 'reload schema';
