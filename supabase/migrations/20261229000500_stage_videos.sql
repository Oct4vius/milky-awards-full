-- Short clips of the group, one per stage and named after it: categories.mp4, nominations.mp4...
-- People can be recognised in them, so only members get them. They are uploaded with the CLI.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stage-videos', 'stage-videos', false, 5 * 1024 * 1024, '{video/mp4}');

create policy "members watch the stage videos" on storage.objects for select to authenticated
  using (bucket_id = 'stage-videos' and (select private.current_member_id()) is not null);
