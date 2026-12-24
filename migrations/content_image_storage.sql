BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'content-images', 'content-images', true, 6291456,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Content image uploads by folder owner" ON storage.objects;
CREATE POLICY "Content image uploads by folder owner" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'content-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](jpg|png|webp|gif|avif)$'
);

DROP POLICY IF EXISTS "Content image listing by folder owner" ON storage.objects;
CREATE POLICY "Content image listing by folder owner" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'content-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Content image removal by folder owner" ON storage.objects;
CREATE POLICY "Content image removal by folder owner" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'content-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

COMMIT;
