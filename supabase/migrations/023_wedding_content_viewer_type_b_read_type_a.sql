-- Type B guests need Part 1 (ceremony) keys from invitation_type_a rows.
-- The previous viewer policy only matched wedding_content.invitation_type_id
-- to the guest's own type (B), so the first query in getInvitationData returned
-- zero rows for Part 1 — missing audio_url, hero copy, etc.

drop policy if exists "wedding_content: viewer can read own type" on public.wedding_content;

create policy "wedding_content: viewer can read own type"
  on public.wedding_content for select
  using (
    invitation_type_id = (
      select g.invitation_type_id
      from   public.guests   g
      join   public.profiles p on p.id = g.profile_id
      where  p.user_id    = auth.uid()
        and  g.active     = true
        and  g.deleted_at is null
      limit  1
    )
    or invitation_type_id = (
      select ita.id
      from   public.guests          g
      join   public.profiles        p   on p.id = g.profile_id
      join   public.invitation_types itb on itb.id = g.invitation_type_id
      join   public.invitation_types ita on ita.slug = 'invitation_type_a'
      where  p.user_id    = auth.uid()
        and  g.active     = true
        and  g.deleted_at is null
        and  itb.slug     = 'invitation_type_b'
      limit  1
    )
  );
