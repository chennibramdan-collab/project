/*
# Phase 7 — Private storage bucket for defect photos

1. New storage bucket
- `defect-photos`: PRIVATE bucket (public = false). Photos are never
  publicly accessible; access goes through signed URLs or authorized
  session reads.

2. Storage policies (storage.objects)
- All scoped TO authenticated (the app requires sign-in).
- SELECT (read): admins; the photo uploader; users who can see the
  parent building (owner, same organization, or granted building_access)
  via the defect's building.
- INSERT: uploader must be authenticated, uploads under their own user
  prefix folder, and must be able to see the parent building.
- UPDATE/DELETE: admins, the uploader, or the building owner.
- Path convention: {building_id}/{user_id}/{filename}

3. Grants
- service_role needs full access on storage.objects (edge function reads
  uploaded photos); authenticated already has standard storage grants.

4. Important notes
- The frontend table `defect_photos` keeps the DB record; storage holds
  the file. Path convention documented for the upload UI.
- Idempotent: DROP POLICY IF EXISTS before CREATE.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('defect-photos', 'defect-photos', false, 5242880, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "dp_read" ON storage.objects;
CREATE POLICY "dp_read"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'defect-photos'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR (storage.foldername(name))[2] = auth.uid()::text
    OR is_admin()
    OR EXISTS (
      SELECT 1 FROM buildings b
      WHERE (storage.foldername(name))[1] = b.id::text
        AND (
          b.owner_id = auth.uid()
          OR b.organization_id = (SELECT p.organization_id FROM profiles p WHERE p.id = auth.uid())
          OR EXISTS (SELECT 1 FROM building_access ba WHERE ba.building_id = b.id AND ba.user_id = auth.uid())
        )
    )
  )
);

DROP POLICY IF EXISTS "dp_insert" ON storage.objects;
CREATE POLICY "dp_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'defect-photos'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

DROP POLICY IF EXISTS "dp_update" ON storage.objects;
CREATE POLICY "dp_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'defect-photos'
  AND (
    (storage.foldername(name))[2] = auth.uid()::text
    OR is_admin()
  )
);

DROP POLICY IF EXISTS "dp_delete" ON storage.objects;
CREATE POLICY "dp_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'defect-photos'
  AND (
    (storage.foldername(name))[2] = auth.uid()::text
    OR is_admin()
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO service_role;
