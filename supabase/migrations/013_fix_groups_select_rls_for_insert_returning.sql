-- 013_fix_groups_select_rls_for_insert_returning.sql
-- Fix BUG-005: Allow INSERT ... RETURNING * on public.groups for the authenticated creator.
--
-- Root cause:
-- During `INSERT INTO public.groups (...) VALUES (...) RETURNING *`, PostgreSQL evaluates the
-- SELECT RLS policy (`public.can_access_group(id, auth.uid())`) using the statement-start snapshot,
-- before the newly inserted row is visible to the STABLE subquery inside `can_access_group`.
-- Adding `created_by = auth.uid()` directly to the SELECT policy evaluates on the NEW row itself
-- while preserving all existing visibility, membership, UPDATE, and DELETE protections.

drop policy if exists "Authenticated users can view public or member groups" on public.groups;

create policy "Authenticated users can view public or member groups"
  on public.groups for select
  to authenticated
  using (created_by = auth.uid() or public.can_access_group(id, auth.uid()));

