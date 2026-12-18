-- Deliver message and announcement alerts through Expo push so the phone
-- shows them when the app is backgrounded or closed.

CREATE OR REPLACE FUNCTION public.enqueue_expo_push(
  _user_ids uuid[],
  _title text,
  _body text,
  _data jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  supabase_url text;
  service_role_key text;
  ids uuid[];
BEGIN
  SELECT ARRAY(
    SELECT DISTINCT u
    FROM unnest(COALESCE(_user_ids, '{}'::uuid[])) AS u
    WHERE u IS NOT NULL
  ) INTO ids;

  IF COALESCE(array_length(ids, 1), 0) = 0 THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO supabase_url
  FROM vault.decrypted_secrets
  WHERE name = 'SUPABASE_URL';

  SELECT decrypted_secret INTO service_role_key
  FROM vault.decrypted_secrets
  WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';

  IF supabase_url IS NULL OR trim(supabase_url) = ''
     OR service_role_key IS NULL OR trim(service_role_key) = '' THEN
    RAISE WARNING 'enqueue_expo_push: Vault SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := rtrim(supabase_url, '/') || '/functions/v1/send-user-expo-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'user_ids', to_jsonb(ids),
      'title', left(COALESCE(_title, 'New message'), 120),
      'body', left(COALESCE(_body, ''), 240),
      'data', COALESCE(_data, '{}'::jsonb)
    )
  );
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'enqueue_expo_push failed: %', SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_expo_push(uuid[], text, text, jsonb) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.notify_message_expo_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  title text;
  preview text;
  thread_id text;
  active_view text;
BEGIN
  IF NEW.recipient_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.sender_id IS NOT NULL AND NEW.recipient_id = NEW.sender_id THEN
    RETURN NEW;
  END IF;
  IF COALESCE(NEW.read, false) THEN
    RETURN NEW;
  END IF;
  IF NEW.thread_kind = 'division_channel' THEN
    RETURN NEW;
  END IF;

  preview := left(regexp_replace(COALESCE(NEW.content, ''), '\s+', ' ', 'g'), 200);
  IF preview = '' THEN
    preview := CASE NEW.message_kind
      WHEN 'image' THEN 'Photo'
      WHEN 'video' THEN 'Video'
      WHEN 'audio' THEN 'Audio'
      WHEN 'file' THEN COALESCE(NULLIF(trim(NEW.media_file_name), ''), 'Attachment')
      ELSE 'You have a new notification.'
    END;
  END IF;

  IF NEW.thread_kind IN ('parent_division_leader', 'parent_group_chat', 'parent_bus_chat') THEN
    title := COALESCE(NULLIF(trim(NEW.subject), ''), 'Parent portal message');
  ELSE
    title := COALESCE(NULLIF(trim(NEW.subject), ''), 'New message');
  END IF;

  thread_id := COALESCE(NEW.parent_message_id::text, NEW.id::text);

  IF NEW.thread_kind IN ('parent_division_leader', 'parent_group_chat', 'parent_bus_chat')
     AND EXISTS (SELECT 1 FROM public.families f WHERE f.user_id = NEW.recipient_id) THEN
    active_view := 'parent_portal';
  ELSIF NEW.thread_kind IN ('parent_division_leader', 'parent_group_chat', 'parent_bus_chat') THEN
    active_view := 'families';
  ELSE
    active_view := 'inbox';
  END IF;

  PERFORM public.enqueue_expo_push(
    ARRAY[NEW.recipient_id],
    title,
    preview,
    jsonb_strip_nulls(jsonb_build_object(
      'messageId', NEW.id,
      'threadId', thread_id,
      'activeView', active_view,
      'groupId', NEW.group_id
    ))
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_message_expo_push failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_expo_push ON public.messages;
CREATE TRIGGER trg_messages_expo_push
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_message_expo_push();

CREATE OR REPLACE FUNCTION public.notify_announcement_expo_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ids uuid[];
  preview text;
  title text;
BEGIN
  IF NOT COALESCE(NEW.is_published, false) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND COALESCE(OLD.is_published, false) THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.audience_kind, 'all') = 'all' THEN
    SELECT ARRAY(
      SELECT DISTINCT f.user_id
      FROM public.families f
      WHERE f.company_id = NEW.company_id
        AND f.user_id IS NOT NULL
        AND f.user_id IS DISTINCT FROM NEW.created_by
    ) INTO ids;
  ELSE
    SELECT ARRAY(
      SELECT DISTINCT f.user_id
      FROM public.family_children fc
      JOIN public.families f ON f.id = fc.family_id
      WHERE fc.child_id = ANY (COALESCE(NEW.audience_child_ids, '{}'::uuid[]))
        AND f.user_id IS NOT NULL
        AND f.user_id IS DISTINCT FROM NEW.created_by
    ) INTO ids;
  END IF;

  preview := left(regexp_replace(COALESCE(NEW.body, ''), '\s+', ' ', 'g'), 200);
  IF preview = '' THEN
    preview := CASE WHEN NEW.media_storage_path IS NOT NULL THEN 'New camp photo' ELSE 'Camp announcement' END;
  END IF;
  title := COALESCE(NULLIF(trim(NEW.title), ''), 'Camp announcement');

  PERFORM public.enqueue_expo_push(
    ids,
    title,
    preview,
    jsonb_build_object(
      'activeView', 'parent_portal',
      'kind', 'announcement',
      'announcementId', NEW.id
    )
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_announcement_expo_push failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_announcements_expo_push ON public.parent_portal_announcements;
CREATE TRIGGER trg_announcements_expo_push
  AFTER INSERT OR UPDATE OF is_published ON public.parent_portal_announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_announcement_expo_push();
