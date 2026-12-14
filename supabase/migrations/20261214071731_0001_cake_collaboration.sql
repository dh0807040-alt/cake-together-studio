/*
# 가능충 케이크 협업 백엔드 (방·멤버·아이템 + 사진 스토리지)

1. 개요
- 닉네임만으로 방을 만들고 최대 2명이 실시간으로 케이크를 꾸미는 기능의 데이터 계층.
- 프론트가 호출하는 데이터베이스 함수 4종(cake_enter / cake_state / cake_edit / cake_leave)과
  사진 접근 확인 함수(cake_storage_access)를 만든다.

2. 새 테이블
- `cake_rooms`: 협업 방 (id, 참여 코드 code, 제목 title, 생성 시각)
- `cake_members`: 방 참여자 (방 참여 토큰 token이 기본키, 방 id, 닉네임, 마지막 접속 시각)
- `cake_items`: 케이크 위 토퍼/장식 (아이템 id, 방 id, 내용 jsonb, 갱신 시각)

3. 함수
- `cake_enter(닉네임, 참여코드?, 토큰?)`: 새 방 생성 또는 코드로 참여. 75초 이내 접속자 2명 제한.
- `cake_state(토큰)`: 방 제목, 아이템 목록, 활성 멤버 목록 반환. 접속 시각 갱신.
- `cake_edit(토큰, 아이템id, 내용?)`: 아이템 추가/수정, 내용이 없으면 삭제.
- `cake_leave(토큰)`: 방 나가기(접속 시각을 만료 처리).
- `cake_storage_access(방id)`: 스토리지 정책에서 참여 토큰 헤더(x-cake-token)를 검증.

4. 보안
- 세 테이블 모두 RLS 활성화. 테이블 직접 접근은 차단되고 반드시 함수(SECURITY DEFINER)를 통해서만 동작.
- 함수 EXECUTE는 anon, authenticated에만 부여하고 PUBLIC에서는 회수.
- 스토리지 버킷 `cake-toppers`(비공개) 생성, 업로드/읽기 정책은 cake_storage_access로 방 참여자만 허용.
- anon 키로 테이블을 직접 읽지 않으므로 테이블 GRANT는 service_role(서버 작업용)만 부여.
*/

CREATE TABLE IF NOT EXISTS public.cake_rooms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text UNIQUE NOT NULL, title text NOT NULL DEFAULT '우리만의 가능충 케이크', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.cake_members (token uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES public.cake_rooms(id) ON DELETE CASCADE, nickname text NOT NULL, last_seen timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS cake_members_room_idx ON public.cake_members(room_id,last_seen);
CREATE TABLE IF NOT EXISTS public.cake_items (id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES public.cake_rooms(id) ON DELETE CASCADE, content jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS cake_items_room_idx ON public.cake_items(room_id);
GRANT ALL ON public.cake_rooms,public.cake_members,public.cake_items TO service_role;
ALTER TABLE public.cake_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cake_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cake_items ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cake_enter(p_nickname text,p_code text DEFAULT NULL,p_token uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
CREATE OR REPLACE FUNCTION public.cake_state(p_token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE m public.cake_members; r public.cake_rooms; BEGIN
SELECT * INTO m FROM public.cake_members WHERE token=p_token; IF m.token IS NULL THEN RAISE EXCEPTION '방에 다시 참여해 주세요.'; END IF;
IF m.last_seen<now()-interval '75 seconds' AND (SELECT count(*) FROM public.cake_members WHERE room_id=m.room_id AND last_seen>now()-interval '75 seconds')>=2 THEN RAISE EXCEPTION '이 케이크는 이미 두 명이 꾸미고 있어요.'; END IF;
UPDATE public.cake_members SET last_seen=now() WHERE token=p_token;
SELECT * INTO r FROM public.cake_rooms WHERE id=m.room_id;
RETURN jsonb_build_object('title',r.title,'items',coalesce((SELECT jsonb_agg(content ORDER BY updated_at) FROM public.cake_items WHERE room_id=m.room_id),'[]'::jsonb),'members',coalesce((SELECT jsonb_agg(nickname ORDER BY last_seen DESC) FROM public.cake_members WHERE room_id=m.room_id AND last_seen>now()-interval '75 seconds'),'[]'::jsonb)); END $$;
CREATE OR REPLACE FUNCTION public.cake_edit(p_token uuid,p_id uuid,p_content jsonb DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE rid uuid; BEGIN
SELECT room_id INTO rid FROM public.cake_members WHERE token=p_token AND last_seen>now()-interval '75 seconds'; IF rid IS NULL THEN RAISE EXCEPTION '연결을 확인하고 다시 참여해 주세요.'; END IF;
IF p_content IS NULL THEN DELETE FROM public.cake_items WHERE id=p_id AND room_id=rid; ELSE
IF p_content->>'id'<>p_id::text OR length(p_content::text)>5000 THEN RAISE EXCEPTION '잘못된 사진 정보입니다.'; END IF;
INSERT INTO public.cake_items(id,room_id,content) VALUES(p_id,rid,p_content) ON CONFLICT(id) DO UPDATE SET content=excluded.content,updated_at=now() WHERE cake_items.room_id=rid; END IF; END $$;
CREATE OR REPLACE FUNCTION public.cake_leave(p_token uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ UPDATE public.cake_members SET last_seen=now()-interval '76 seconds' WHERE token=p_token $$;
CREATE OR REPLACE FUNCTION public.cake_storage_access(p_room text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.cake_members WHERE room_id::text=p_room AND token::text=(current_setting('request.headers',true)::jsonb->>'x-cake-token') AND last_seen>now()-interval '75 seconds') $$;
REVOKE ALL ON FUNCTION public.cake_enter(text,text,uuid),public.cake_state(uuid),public.cake_edit(uuid,uuid,jsonb),public.cake_leave(uuid),public.cake_storage_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cake_enter(text,text,uuid),public.cake_state(uuid),public.cake_edit(uuid,uuid,jsonb),public.cake_leave(uuid),public.cake_storage_access(text) TO anon,authenticated;

INSERT INTO storage.buckets (id,name,public) VALUES ('cake-toppers','cake-toppers',true)
ON CONFLICT (id) DO UPDATE SET public = true;
DROP POLICY IF EXISTS cake_photo_insert ON storage.objects;
CREATE POLICY cake_photo_insert ON storage.objects FOR INSERT TO anon,authenticated WITH CHECK(bucket_id='cake-toppers' AND public.cake_storage_access((storage.foldername(name))[1]));
DROP POLICY IF EXISTS cake_photo_read ON storage.objects;
CREATE POLICY cake_photo_read ON storage.objects FOR SELECT TO anon,authenticated USING(bucket_id='cake-toppers' AND public.cake_storage_access((storage.foldername(name))[1]));