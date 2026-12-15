BEGIN;

-- This is a baseline policy test file for Phase 1 validation.
-- Use it in Supabase local or CI to verify:
-- 1. guests cannot read pending notes
-- 2. students can only manage their own profile and bookmarks
-- 3. moderators can review notes
-- 4. admins can manage course records

-- Example checks:
-- SELECT id FROM public.notes WHERE status = 'pending';
-- SELECT id FROM public.notes WHERE status = 'approved';
-- INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-000000000001', 'STUDENT');

ROLLBACK;
