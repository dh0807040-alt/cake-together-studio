CREATE TABLE public.cake_rooms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL, title text NOT NULL DEFAULT '우리만의 가능충 케이크', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.cake_members (token uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES public.cake_rooms(id) ON DELETE CASCADE, nickname text NOT NULL, last_seen timestamptz NOT NULL DEFAULT now());
CREATE INDEX cake_members_room_idx ON public.cake_members(room_id,last_seen);
CREATE TABLE public.cake_items (id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES public.cake_rooms(id) ON DELETE CASCADE, content jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX cake_items_room_idx ON public.cake_items(room_id);
GRANT ALL ON public.cake_rooms,public.cake_members,public.cake_items TO service_role;
ALTER TABLE public.cake_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cake_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cake_items ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.cake_enter(p_nickname text,p_code text DEFAULT NULL,p_token uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.cake_rooms; m public.cake_members; BEGIN
IF length(trim(p_nickname)) NOT BETWEEN 1 AND 16 THEN RAISE EXCEPTION '닉네임은 1~16자로 입력해 주세요.'; END IF;
IF p_code IS NULL THEN INSERT INTO public.cake_rooms(code) VALUES (upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))) RETURNING * INTO r; ELSE SELECT * INTO r FROM public.cake_rooms WHERE code=upper(trim(p_code)) FOR UPDATE; IF r.id IS NULL THEN RAISE EXCEPTION '참여 코드를 다시 확인해 주세요.'; END IF; END IF;
SELECT * INTO m FROM public.cake_members WHERE token=p_token AND room_id=r.id;
IF m.token IS NULL THEN
IF (SELECT count(*) FROM public.cake_members WHERE room_id=r.id AND last_seen>now()-interval '75 seconds')>=2 THEN RAISE EXCEPTION '이 케이크는 이미 두 명이 꾸미고 있어요.'; END IF;
INSERT INTO public.cake_members(room_id,nickname) VALUES(r.id,trim(p_nickname)) RETURNING * INTO m;
ELSE
IF m.last_seen<now()-interval '75 seconds' AND (SELECT count(*) FROM public.cake_members WHERE room_id=r.id AND last_seen>now()-interval '75 seconds')>=2 THEN RAISE EXCEPTION '이 케이크는 이미 두 명이 꾸미고 있어요.'; END IF;
UPDATE public.cake_members SET last_seen=now(),nickname=trim(p_nickname) WHERE token=m.token; END IF;
RETURN jsonb_build_object('room_id',r.id,'code',r.code,'token',m.token,'nickname',trim(p_nickname)); END $$;
CREATE FUNCTION public.cake_state(p_token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE m public.cake_members; r public.cake_rooms; BEGIN
SELECT * INTO m FROM public.cake_members WHERE token=p_token; IF m.token IS NULL THEN RAISE EXCEPTION '방에 다시 참여해 주세요.'; END IF;
IF m.last_seen<now()-interval '75 seconds' AND (SELECT count(*) FROM public.cake_members WHERE room_id=m.room_id AND last_seen>now()-interval '75 seconds')>=2 THEN RAISE EXCEPTION '이 케이크는 이미 두 명이 꾸미고 있어요.'; END IF;
UPDATE public.cake_members SET last_seen=now() WHERE token=p_token;
SELECT * INTO r FROM public.cake_rooms WHERE id=m.room_id;
RETURN jsonb_build_object('title',r.title,'items',coalesce((SELECT jsonb_agg(content ORDER BY updated_at) FROM public.cake_items WHERE room_id=m.room_id),'[]'::jsonb),'members',coalesce((SELECT jsonb_agg(nickname ORDER BY last_seen DESC) FROM public.cake_members WHERE room_id=m.room_id AND last_seen>now()-interval '75 seconds'),'[]'::jsonb)); END $$;
CREATE FUNCTION public.cake_edit(p_token uuid,p_id uuid,p_content jsonb DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE rid uuid; BEGIN
SELECT room_id INTO rid FROM public.cake_members WHERE token=p_token AND last_seen>now()-interval '75 seconds'; IF rid IS NULL THEN RAISE EXCEPTION '연결을 확인하고 다시 참여해 주세요.'; END IF;
IF p_content IS NULL THEN DELETE FROM public.cake_items WHERE id=p_id AND room_id=rid; ELSE
IF p_content->>'id'<>p_id::text OR length(p_content::text)>5000 THEN RAISE EXCEPTION '잘못된 사진 정보입니다.'; END IF;
INSERT INTO public.cake_items(id,room_id,content) VALUES(p_id,rid,p_content) ON CONFLICT(id) DO UPDATE SET content=excluded.content,updated_at=now() WHERE cake_items.room_id=rid; END IF; END $$;
CREATE FUNCTION public.cake_leave(p_token uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.cake_members SET last_seen=now()-interval '76 seconds' WHERE token=p_token $$;
CREATE FUNCTION public.cake_storage_access(p_room text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.cake_members WHERE room_id::text=p_room AND token::text=(current_setting('request.headers',true)::jsonb->>'x-cake-token') AND last_seen>now()-interval '75 seconds') $$;
REVOKE ALL ON FUNCTION public.cake_enter(text,text,uuid),public.cake_state(uuid),public.cake_edit(uuid,uuid,jsonb),public.cake_leave(uuid),public.cake_storage_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cake_enter(text,text,uuid),public.cake_state(uuid),public.cake_edit(uuid,uuid,jsonb),public.cake_leave(uuid),public.cake_storage_access(text) TO anon,authenticated;
CREATE POLICY cake_photo_insert ON storage.objects FOR INSERT TO anon,authenticated WITH CHECK(bucket_id='cake-toppers' AND public.cake_storage_access((storage.foldername(name))[1]));
CREATE POLICY cake_photo_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id='cake-toppers' AND public.cake_storage_access((storage.foldername(name))[1]));