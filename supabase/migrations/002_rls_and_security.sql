BEGIN;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_has_role(_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND lower(ur.role) = lower(_role)
    );
$$;

CREATE POLICY "profiles_own_select_update"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "profiles_own_update"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_staff_read"
ON public.profiles
FOR SELECT
USING (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "user_roles_owner_or_staff_read"
ON public.user_roles
FOR SELECT
USING (user_id = auth.uid() OR public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "user_roles_admin_manage"
ON public.user_roles
FOR ALL
USING (public.current_user_has_role('ADMIN'))
WITH CHECK (public.current_user_has_role('ADMIN'));

CREATE POLICY "courses_public_read"
ON public.courses
FOR SELECT
USING (is_active = true);

CREATE POLICY "courses_admin_manage"
ON public.courses
FOR ALL
USING (public.current_user_has_role('ADMIN'))
WITH CHECK (public.current_user_has_role('ADMIN'));

CREATE POLICY "subjects_public_read"
ON public.subjects
FOR SELECT
USING (is_active = true);

CREATE POLICY "subjects_admin_manage"
ON public.subjects
FOR ALL
USING (public.current_user_has_role('ADMIN'))
WITH CHECK (public.current_user_has_role('ADMIN'));

CREATE POLICY "units_public_read"
ON public.units
FOR SELECT
USING (true);

CREATE POLICY "topics_public_read"
ON public.topics
FOR SELECT
USING (true);

CREATE POLICY "notes_public_read_approved"
ON public.notes
FOR SELECT
USING (status = 'approved');

CREATE POLICY "notes_student_read_own"
ON public.notes
FOR SELECT
USING (uploader_id = auth.uid() AND status IN ('pending', 'rejected', 'removed'));

CREATE POLICY "notes_insert_own_pending"
ON public.notes
FOR INSERT
WITH CHECK (uploader_id = auth.uid() AND status = 'pending');

CREATE POLICY "notes_update_own_pending"
ON public.notes
FOR UPDATE
USING (uploader_id = auth.uid() AND status = 'pending')
WITH CHECK (
    uploader_id = auth.uid()
    AND status = 'pending'
    AND title IS NOT NULL
    AND file_name IS NOT NULL
    AND storage_path IS NOT NULL
);

CREATE POLICY "notes_staff_review"
ON public.notes
FOR UPDATE
USING (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'))
WITH CHECK (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "notes_staff_read_all"
ON public.notes
FOR SELECT
USING (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "reviews_staff_read_insert"
ON public.reviews
FOR SELECT
USING (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "reviews_staff_manage"
ON public.reviews
FOR INSERT
WITH CHECK (public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "bookmarks_manage_own"
ON public.bookmarks
FOR ALL
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "reports_own_and_staff"
ON public.reports
FOR ALL
USING (reporter_id = auth.uid() OR public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'))
WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "notifications_own_read"
ON public.notifications
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "notifications_own_update"
ON public.notifications
FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "downloads_owner_or_staff_read"
ON public.downloads
FOR SELECT
USING (user_id = auth.uid() OR public.current_user_has_role('MODERATOR') OR public.current_user_has_role('ADMIN'));

CREATE POLICY "downloads_insert_for_approved_note"
ON public.downloads
FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.notes n
        WHERE n.id = note_id
          AND n.status = 'approved'
    )
);

CREATE POLICY "subject_requests_manage_own"
ON public.subject_requests
FOR ALL
USING (user_id = auth.uid() OR public.current_user_has_role('ADMIN'))
WITH CHECK (user_id = auth.uid() OR public.current_user_has_role('ADMIN'));

COMMIT;
