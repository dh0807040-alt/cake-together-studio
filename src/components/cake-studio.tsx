import { Suspense, useEffect, useRef, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  CakeSlice,
  Sparkles,
  Upload,
  Users,
  ArrowRight,
  Plus,
  Minus,
  RotateCcw,
  Trash2,
  Layers,
  Download,
  Link as LinkIcon,
  X,
  Check,
  Heart,
  ImagePlus,
  MousePointer2,
  HelpCircle,
  ChevronRight,
  LoaderCircle,
  Copy,
} from "lucide-react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { supabase } from "@/integrations/supabase/client";
import {
  sessionSchema,
  roomQuery,
  moveItem,
  resizeItem,
  reorderItem,
  photoBlob,
  uploadPhoto,
  readPhoto,
  type CakeItem,
  type CakeSession,
} from "@/lib/cake";
import cake from "@/assets/whipped-cake.asset.json";

const stickers = ["🎀", "💖", "⭐", "🌼", "🦋", "🍒", "🕯️", "✨"];

function ChocolateIcon({ size = 17 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-testid="chocolate-icon"
    >
      <path d="M6 14V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10M6 8h12M12 3v11" />
      <path d="m4 13 8 3 8-3v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export default function CakeStudio() {
  const [session, setSession] = useState<CakeSession | null>(null);
  const [modal, setModal] = useState<"create" | "join" | "help" | null>(null);
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  useEffect(() => {
    setReady(true);
    const incoming = new URLSearchParams(location.search).get("room");
    if (incoming) {
      setCode(incoming);
      setModal("join");
    }
    const saved = sessionStorage.getItem("cake-session");
    if (saved) {
      try {
        const s = sessionSchema.parse(JSON.parse(saved));
        setNickname(s.nickname);
        if (!incoming || incoming === s.code) {
          setSession(s);
          setModal(null);
        }
      } catch {
        sessionStorage.removeItem("cake-session");
      }
    }
  }, []);
  const enter = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("cake_enter", {
        p_nickname: nickname,
        ...(modal === "join" ? { p_code: code } : {}),
      });
      if (error) throw new Error(error.message);
      return sessionSchema.parse(data);
    },
    onSuccess: (s) => {
      sessionStorage.setItem("cake-session", JSON.stringify(s));
      history.replaceState(null, "", `/?room=${s.code}`);
      setSession(s);
      setModal(null);
      setError("");
    },
    onError: (e) => setError(e.message),
  });
  async function leave() {
    if (session) await supabase.rpc("cake_leave", { p_token: session.token });
    sessionStorage.removeItem("cake-session");
    history.replaceState(null, "", "/");
    setSession(null);
  }
  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => (session ? void leave() : setModal(null))}>
          <span className="brand-mark">
            <CakeSlice size={25} />
          </span>
          <span>
            가능충 케이크<span className="brand-sub">anything on a cake!</span>
          </span>
        </button>
        <div className="header-right">
          <span className="little-tag">
            <span className="status-dot" /> 상상은 자유, 케이크도 자유
          </span>
          <button className="help-button" onClick={() => setModal("help")}>
            <HelpCircle size={17} /> 이용 방법
          </button>
        </div>
      </header>
      <main className="main-content">
        <section className="intro">
          <div className="eyebrow">
            <Sparkles size={14} /> 좋아하는 모든 것을, 케이크 위에
          </div>
          <h1>
            이 조합, <span>가능?</span> 완전 가능!
          </h1>
          <p>
            최애의 사진을 꽂고, 친구와 함께 꾸며요.
            <br className="mobile-break" /> 세상에 하나뿐인 우리만의 케이크.
          </p>
        </section>
        {session ? (
          <Suspense
            fallback={
              <div className="loading-room">
                <LoaderCircle className="spin" /> 케이크를 가져오고 있어요…
              </div>
            }
          >
            <RoomEditor
              session={session}
              onLeave={() => void leave()}
              pendingPhoto={pendingPhoto}
              onPhotoConsumed={() => setPendingPhoto(null)}
            />
          </Suspense>
        ) : (
          <EditorLayout
            session={null}
            onPhotoRequested={(file) => {
              setPendingPhoto(file);
              setError("");
              setModal("create");
            }}
            onCreate={() => {
              setError("");
              setModal("create");
            }}
            onJoin={() => {
              setError("");
              setModal("join");
            }}
          />
        )}
        <section className="bottom-notes">
          <div>
            <span className="note-icon">✦</span>
            <strong>누끼는 AI에게 맡겨요</strong>
            <p>사진만 올리면 배경은 자동으로 싹!</p>
          </div>
          <div>
            <Users size={22} />
            <strong>둘이 만들면 두 배로 재밌게</strong>
            <p>초대 링크 하나로, 친구와 실시간 꾸미기</p>
          </div>
          <div>
            <Heart size={22} />
            <strong>좋아하는 마음을 담아서</strong>
            <p>완성한 케이크는 이미지로 간직해요</p>
          </div>
        </section>
      </main>
      <footer>
        <span>가능충 케이크</span>
        <span>작은 케이크 위에, 커다란 취향을. ♡</span>
        <span>made with a little sweetness</span>
      </footer>
      {modal && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "help"
                ? "이용 방법"
                : modal === "create"
                  ? "새 케이크 만들기"
                  : "친구의 케이크에 참여하기"
            }
          >
            <button className="close-button" aria-label="닫기" onClick={() => setModal(null)}>
              <X size={20} />
            </button>
            <span className="modal-cake">🍰</span>
            <h2>
              {modal === "help"
                ? "우리의 케이크를 만드는 방법"
                : modal === "create"
                  ? "어떤 케이크를 만들어 볼까요?"
                  : "친구의 케이크에 놀러 가요"}
            </h2>
            {modal === "help" ? (
              <>
                <ol className="help-list">
                  <li>닉네임을 입력하고 새 케이크를 만들어요.</li>
                  <li>친구에게 초대 코드나 링크를 보내요. 최대 2명이 함께해요.</li>
                  <li>사진을 올리면 AI가 배경을 지우고 막대를 붙여요.</li>
                  <li>사진을 끌어 옮기고 크기와 회전을 조절해요.</li>
                  <li>자동 저장된 케이크를 PNG로 간직해요.</li>
                </ol>
                <p className="fineprint">
                  첫 배경 제거는 AI 다운로드로 시간이 걸릴 수 있어요. PNG·JPG·WEBP, 최대 10MB를
                  지원해요.
                </p>
                <button className="primary-button full" onClick={() => setModal(null)}>
                  알겠어요!
                </button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  enter.mutate();
                }}
              >
                <p className="modal-desc">회원가입 없이, 닉네임만 있으면 준비 끝!</p>
                {pendingPhoto && (
                  <p className="modal-desc">사진을 골랐어요! 닉네임을 입력하면 케이크에 바로 올려드려요.</p>
                )}
                <label>
                  내 닉네임
                  <input
                    aria-label="내 닉네임"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={16}
                    placeholder="친구가 알아볼 이름"
                    required
                  />
                </label>
                {modal === "join" && (
                  <label>
                    참여 코드
                    <input
                      aria-label="참여 코드"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="친구에게 받은 코드"
                      required
                    />
                  </label>
                )}
                {error && (
                  <p className="error-text" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary-button full" disabled={enter.isPending || !ready}>
                  {enter.isPending ? (
                    <LoaderCircle className="spin" size={18} />
                  ) : (
                    <CakeSlice size={18} />
                  )}{" "}
                  {enter.isPending
                    ? "케이크 준비 중…"
                    : modal === "create"
                      ? "케이크 만들고 시작하기"
                      : "함께 꾸미러 가기"}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function RoomEditor({ session, onLeave, pendingPhoto, onPhotoConsumed }: {
  session: CakeSession;
  onLeave: () => void;
  pendingPhoto: File | null;
  onPhotoConsumed: () => void;
}) {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(roomQuery(session));
  const [drafts, setDrafts] = useState<Record<string, CakeItem | null>>({});
  const [error, setError] = useState("");
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => void queryClient.invalidateQueries({ queryKey: ["cake", session.token] }),
        100,
      );
    };
    const c = supabase
      .channel(`cake-doorbell-${session.room_id}`)
      .on("broadcast", { event: "changed" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          refresh();
          void c.send({ type: "broadcast", event: "changed", payload: {} });
        }
        if (status === "CHANNEL_ERROR")
          setError("실시간 연결을 다시 시도하고 있어요. 저장된 내용은 유지돼요.");
      });
    channel.current = c;
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(c);
    };
  }, [session.room_id, session.token, queryClient]);
  const save = useMutation({
    scope: { id: session.room_id },
    mutationFn: async ({ id, item }: { id: string; item: CakeItem | null }) => {
      const { error } = await supabase.rpc("cake_edit", {
        p_token: session.token,
        p_id: id,
        ...(item ? { p_content: item } : {}),
      });
      if (error) throw new Error(error.message);
      return { id, item };
    },
    onSuccess: async ({ id, item }) => {
      await queryClient.invalidateQueries({ queryKey: ["cake", session.token] });
      setDrafts((d) => {
        const n = { ...d };
        if (JSON.stringify(n[id]) === JSON.stringify(item)) delete n[id];
        return n;
      });
      void channel.current?.send({ type: "broadcast", event: "changed", payload: {} });
      setError("");
    },
    onError: (e) => setError(e.message),
  });
  const items = data.items
    .filter((i) => !(i.id in drafts))
    .concat(Object.values(drafts).filter((i): i is CakeItem => i !== null));
  function change(item: CakeItem | null, id: string, commit = true) {
    setDrafts((d) => ({ ...d, [id]: item }));
    if (commit) save.mutate({ id, item });
  }
  return (
    <EditorLayout
      session={session}
      items={items}
      members={data.members}
      onChange={change}
      saving={save.isPending}
      error={error}
      onLeave={onLeave}
      pendingPhoto={pendingPhoto}
      onPhotoConsumed={onPhotoConsumed}
    />
  );
}
function EditorLayout({
  session,
  items = [],
  members = [],
  onChange,
  onCreate,
  onJoin,
  saving = false,
  error = "",
  onLeave,
  pendingPhoto = null,
  onPhotoConsumed,
  onPhotoRequested,
}: {
  session: CakeSession | null;
  items?: CakeItem[];
  members?: string[];
  onChange?: (item: CakeItem | null, id: string, commit?: boolean) => void;
  onCreate?: () => void;
  onJoin?: () => void;
  saving?: boolean;
  error?: string;
  onLeave?: () => void;
  pendingPhoto?: File | null;
  onPhotoConsumed?: () => void;
  onPhotoRequested?: (file: File) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState("photo");
  const [busy, setBusy] = useState("");
  const [autoRemove, setAutoRemove] = useState(true);
  const [photoWarning, setPhotoWarning] = useState("");
  const uploading = useRef(false);
  const [notice, setNotice] = useState("");
  const [images, setImages] = useState<Record<string, string>>({});
  const [exportBlob, setExportBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const startedPhoto = useRef<File | null>(null);
  const drag = useRef<{
    id: string;
    x: number;
    y: number;
    px: number;
    py: number;
    scale: number;
    item: CakeItem;
  } | null>(null);
  const active = items.find((i) => i.id === selected);
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    Promise.all(
      items
        .filter((i) => i.path && !images[i.id])
        .map(async (i) => {
          const url = await readPhoto(i.path!, session);
          if (!cancelled) setImages((d) => ({ ...d, [i.id]: url }));
        }),
    ).catch(() => setNotice("사진을 불러오지 못했어요. 새로고침 후 다시 시도해 주세요."));
    return () => {
      cancelled = true;
    };
  }, [items, session, images]);
  useEffect(() => {
    setExportBlob(null);
  }, [items]);
  async function upload(file: File) {
    if (!session) {
      onPhotoRequested?.(file);
      return;
    }
    if (uploading.current) return;
    uploading.current = true;
    setNotice("");
    setBusy("사진을 준비하고 있어요…");
    try {
      const blob = await photoBlob(file, setBusy, {
        removeBackground: autoRemove,
        onFallback: () => {
          setAutoRemove(false);
          setPhotoWarning("이 기기에서 배경 제거를 완료하지 못해 원본 사진으로 올렸어요. 자동 배경 제거를 껐습니다.");
        },
      });
      const id = crypto.randomUUID();
      setBusy("사진을 케이크에 꽂고 있어요…");
      const path = await uploadPhoto(blob, session, id);
      const src = await readPhoto(path, session);
      setImages((d) => ({ ...d, [id]: src }));
      const item: CakeItem = {
        id,
        kind: "photo",
        src: "",
        path,
        x: 300,
        y: 220,
        size: 120,
        rotation: 0,
        layer: items.length,
      };
      onChange?.(item, id);
      setSelected(id);
    } catch (e) {
      setNotice(
        e instanceof Error
          ? e.message
          : "사진 처리에 실패했어요. 다른 사진으로 다시 시도해 주세요.",
      );
    } finally {
      uploading.current = false;
      setBusy("");
      if (input.current) input.current.value = "";
    }
  }
  useEffect(() => {
    if (!session || !pendingPhoto || startedPhoto.current === pendingPhoto) return;
    startedPhoto.current = pendingPhoto;
    void upload(pendingPhoto);
    onPhotoConsumed?.();
  }, [session, pendingPhoto]);
  function addSticker(src: string) {
    if (!session) {
      onCreate?.();
      return;
    }
    const id = crypto.randomUUID();
    onChange?.(
      { id, kind: "sticker", src, x: 300, y: 240, size: 75, rotation: 0, layer: items.length },
      id,
    );
    setSelected(id);
  }
  async function invite() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(`${location.origin}/?room=${session.code}`);
      setCopied(true);
    } catch {
      setNotice(`참여 코드: ${session.code}`);
    }
  }
  async function prepareExport() {
    if (!stage.current) return;
    setBusy("케이크를 이미지로 담고 있어요…");
    setSelected(null);
    try {
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(stage.current, {
        pixelRatio: 2,
        filter: (node) => !(node instanceof HTMLElement && node.dataset["exportHide"] === "true"),
      });
      if (!blob) throw new Error("저장 실패");
      setExportBlob(blob);
    } catch {
      setNotice("이미지를 만들지 못했어요. 사진이 모두 표시된 후 다시 시도해 주세요.");
    } finally {
      setBusy("");
    }
  }
  async function download() {
    if (!exportBlob) return;
    const file = new File([exportBlob], "가능충-케이크.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(exportBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return (
    <>
      <div className="workspace-top">
        <div className="workspace-title">
          <CakeSlice size={18} />
          <strong>{session ? "우리만의 케이크" : "나만의 케이크 작업실"}</strong>
          <span className="workspace-pill">{session ? "LIVE" : "LET’S DECORATE"}</span>
        </div>
        <div className="save-state">
          <span className="status-dot" />
          {session ? (saving ? "저장 중…" : "자동 저장 켜짐") : "마음껏 상상해 보세요"}
        </div>
      </div>
      <div className="workspace">
        <aside className="tool-panel">
          <div className="panel-title">
            <span>꾸미기 도구</span>
            <ChocolateIcon size={17} />
          </div>
          <div className="tool-tabs">
            <button className={tab === "photo" ? "active" : ""} onClick={() => setTab("photo")}>
              <ImagePlus size={16} /> 사진
            </button>
            <button className={tab === "sticker" ? "active" : ""} onClick={() => setTab("sticker")}>
              <ChocolateIcon size={16} /> 장식
            </button>
          </div>
          {tab === "photo" ? (
            <>
              <div
                className="upload-zone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files[0];
                  if (file) void upload(file);
                }}
              >
                <span className="upload-icon">
                  <Upload size={25} />
                </span>
                <strong>최애 사진을 올려주세요</strong>
                <p>좋아하는 사람, 캐릭터, 무엇이든!</p>
                <button
                  className="upload-button"
                  disabled={!!busy}
                  onClick={() => input.current?.click()}
                >
                  <Plus size={16} /> 사진 업로드
                </button>
                <small>PNG, JPG, WEBP · 최대 10MB</small>
                <label className="background-choice">
                  <input
                    type="checkbox"
                    checked={autoRemove}
                    disabled={!!busy}
                    onChange={(e) => setAutoRemove(e.target.checked)}
                  />
                  자동 배경 제거
                </label>
                <small>끄면 배경이 있는 원본 사진으로 올려요.</small>
                {!session && <small>사진 선택 후 닉네임을 입력하면 바로 시작해요.</small>}
                {busy && <p className="upload-progress" role="status">{busy}</p>}
                <ClientOnly>
                  <input
                    ref={input}
                    style={{ display: "none" }}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    aria-label="사진 업로드 파일"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void upload(f);
                    }}
                  />
                </ClientOnly>
              </div>
              <div className="ai-note">
                <Sparkles size={16} />
                <span>
                  <strong>{autoRemove ? "배경은 자동으로 지워져요" : "원본 사진으로 올려요"}</strong>
                  <small>배경 제거에 실패해도 원본 사진과 막대는 올라가요.</small>
                </span>
              </div>
              {photoWarning && <p className="photo-warning" role="status">{photoWarning}</p>}
            </>
          ) : (
            <div className="sticker-grid">
              {stickers.map((s) => (
                <button key={s} aria-label={`${s} 장식 추가`} onClick={() => addSticker(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <div className="panel-divider" />
          <h3 className="mini-title">
            내가 올린 사진 <span>{items.filter((i) => i.kind === "photo").length}</span>
          </h3>
          {items.length ? (
            <div className="item-list">
              {items.map((i, n) => (
                <button
                  className={selected === i.id ? "selected" : ""}
                  key={i.id}
                  onClick={() => setSelected(i.id)}
                >
                  {i.kind === "sticker" ? (
                    <span>{i.src}</span>
                  ) : (
                    <img src={images[i.id] ?? i.src} width="36" height="36" alt="" />
                  )}
                  <span>{i.kind === "photo" ? `사진 토퍼 ${n + 1}` : "케이크 장식"}</span>
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-photos">
              <ImagePlus size={28} />
              <p>
                아직 사진이 없어요.
                <br />첫 번째 최애를 데려와 볼까요?
              </p>
            </div>
          )}
          <div className="tool-tip">
            <span>💡</span>
            <p>
              배경이 단순한 사진이면
              <br />더 깔끔하게 잘려요!
            </p>
          </div>
        </aside>
        <section className="canvas-panel">
          <div className="canvas-top">
            <span>
              <span className="canvas-dot" /> 딸기 생크림 케이크
            </span>
            <span className="canvas-chip">기본 케이크</span>
          </div>
          <TransformWrapper
            minScale={0.65}
            maxScale={1.8}
            wheel={{ step: 0.06 }}
            panning={{ disabled: true }}
            doubleClick={{ disabled: true }}
          >
            <TransformComponent
              wrapperStyle={{ width: "100%", height: "100%" }}
              contentStyle={{ width: "100%" }}
            >
              <div className="cake-stage" ref={stage} data-testid="cake-stage">
                <span className="stage-star star-one">✧</span>
                <span className="stage-star star-two">✦</span>
                <span className="stage-star star-three">✧</span>
                <img
                  className="cake-image"
                  src={cake.url}
                  width="600"
                  height="600"
                  fetchPriority="high"
                  alt="휘핑과 딸기를 올린 하얀 3D 케이크"
                />
                {[...items]
                  .sort((a, b) => a.layer - b.layer)
                  .map((i) => (
                    <div
                      key={i.id}
                      className={`topper ${selected === i.id ? "topper-selected" : ""}`}
                      role="button"
                      aria-label={i.kind === "photo" ? `사진 토퍼 ${i.id}` : `${i.src} 케이크 장식`}
                      tabIndex={0}
                      style={{
                        left: `${i.x / 6}%`,
                        top: `${i.y / 6}%`,
                        width: `${i.size / 6}%`,
                        transform: `translate(-50%,-100%) rotate(${i.rotation}deg)`,
                        zIndex: 100 + i.layer,
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setSelected(i.id);
                        if (e.key.startsWith("Arrow")) {
                          e.preventDefault();
                          onChange?.(
                            moveItem(
                              i,
                              i.x + (e.key === "ArrowRight" ? 5 : e.key === "ArrowLeft" ? -5 : 0),
                              i.y + (e.key === "ArrowDown" ? 5 : e.key === "ArrowUp" ? -5 : 0),
                            ),
                            i.id,
                          );
                        }
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelected(i.id);
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const rect = stage.current!.getBoundingClientRect();
                        drag.current = {
                          id: i.id,
                          x: i.x,
                          y: i.y,
                          px: e.clientX,
                          py: e.clientY,
                          scale: 600 / rect.width,
                          item: i,
                        };
                      }}
                      onPointerMove={(e) => {
                        const d = drag.current;
                        if (d?.id === i.id) {
                          const item = moveItem(
                            d.item,
                            d.x + (e.clientX - d.px) * d.scale,
                            d.y + (e.clientY - d.py) * d.scale,
                          );
                          d.item = item;
                          onChange?.(item, i.id, false);
                        }
                      }}
                      onPointerUp={() => {
                        const d = drag.current;
                        if (d) {
                          onChange?.(d.item, d.id);
                          drag.current = null;
                        }
                      }}
                      onPointerCancel={() => {
                        const d = drag.current;
                        if (d) {
                          onChange?.(d.item, d.id);
                          drag.current = null;
                        }
                      }}
                    >
                      {i.kind === "photo" ? (
                        <>
                          <img
                            src={images[i.id] ?? i.src}
                            alt="배경이 제거된 사진 토퍼"
                            draggable={false}
                          />
                          <span className="topper-stick" />
                        </>
                      ) : (
                        <span className="emoji-topper">{i.src}</span>
                      )}
                    </div>
                  ))}
              </div>
            </TransformComponent>
          </TransformWrapper>
          <div className="canvas-bottom">
            <MousePointer2 size={14} />
            {session ? "사진을 끌어서 케이크 위에 꽂아주세요" : "어떤 최애를 케이크에 꽂아볼까요?"}
            <span>스크롤 · 핀치로 확대</span>
          </div>
          {busy && (
            <div className="processing" role="status">
              <LoaderCircle className="spin" />
              {busy}
            </div>
          )}
          {active && (
            <div className="selection-tools">
              <label>
                크기
                <input
                  aria-label="토퍼 크기"
                  type="range"
                  min="40"
                  max="220"
                  value={active.size}
                  onChange={(e) =>
                    onChange?.(resizeItem(active, Number(e.target.value)), active.id)
                  }
                />
              </label>
              <label>
                회전
                <input
                  aria-label="토퍼 회전"
                  type="range"
                  min="-180"
                  max="180"
                  value={active.rotation}
                  onChange={(e) =>
                    onChange?.({ ...active, rotation: Number(e.target.value) }, active.id)
                  }
                />
              </label>
              <button
                aria-label="맨 앞으로"
                title="맨 앞으로"
                onClick={() => onChange?.(reorderItem(active, items, true), active.id)}
              >
                <Layers size={17} />
                <Plus size={10} />
              </button>
              <button
                aria-label="맨 뒤로"
                title="맨 뒤로"
                onClick={() => onChange?.(reorderItem(active, items, false), active.id)}
              >
                <Layers size={17} />
                <Minus size={10} />
              </button>
              <button
                aria-label="회전 초기화"
                onClick={() => onChange?.({ ...active, rotation: 0 }, active.id)}
              >
                <RotateCcw size={17} />
              </button>
              <button
                aria-label="선택한 장식 삭제"
                onClick={() => {
                  onChange?.(null, active.id);
                  setSelected(null);
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          )}
        </section>
        <aside className="guide-panel">
          <div className="friend-card">
            <span className="friend-icon">
              <Users size={24} />
            </span>
            <h3>{session ? "함께 만드는 중!" : "같이 만들면 더 즐거워요"}</h3>
            <p>
              {session ? "친구에게 초대 링크를 보내주세요." : "나의 최애와 친구의 최애가 만나면?"}
              <br />
              {session ? "최대 두 명이 함께 꾸밀 수 있어요." : "친구와 실시간으로 함께 꾸며보세요."}
            </p>
            {session ? (
              <>
                <div className="member-list">
                  {members.map((m, n) => (
                    <span key={`${m}-${n}`}>
                      <span className="avatar">{m.slice(0, 1)}</span>
                      {m}
                    </span>
                  ))}
                  <small>{members.length}/2</small>
                </div>
                <button className="invite-button" onClick={() => void invite()}>
                  {copied ? <Check size={15} /> : <LinkIcon size={15} />}{" "}
                  {copied ? "초대 링크 복사 완료" : "친구 초대하기"}
                </button>
                <button
                  className="room-code"
                  onClick={() => {
                    void navigator.clipboard.writeText(session.code);
                    setNotice("참여 코드를 복사했어요.");
                  }}
                >
                  코드 {session.code} <Copy size={12} />
                </button>
              </>
            ) : (
              <>
                <button className="primary-button" onClick={onCreate}>
                  <Plus size={17} /> 새 케이크 만들기
                </button>
                <button className="join-button" onClick={onJoin}>
                  <LinkIcon size={15} /> 친구의 케이크에 참여하기
                </button>
                <small className="no-signup">회원가입 없이, 닉네임만으로 OK!</small>
              </>
            )}
          </div>
          <div className="how-to">
            <h3>
              이렇게 꾸며보세요 <span>✧</span>
            </h3>
            {[
              ["사진 올리기", "좋아하는 사진을 업로드해요."],
              ["누끼 & 막대는 자동으로", "배경 제거 후 토퍼가 뚝딱!"],
              ["케이크 위에 콕!", "사진을 끌어 원하는 곳에 꽂아요."],
              ["함께 만들고, 간직하기", "친구와 꾸미고 이미지로 저장해요."],
            ].map(([title, desc], n) => (
              <div className="how-step" key={title}>
                <span>{n + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="little-message">
            취향이 달라도 괜찮아.
            <br />
            <strong>케이크 위에서는 다 가능하니까!</strong>
            <span>♡</span>
          </div>
          {session && (
            <>
              <button
                className="export-button"
                disabled={!!busy}
                onClick={() => void (exportBlob ? download() : prepareExport())}
              >
                <Download size={17} />
                {exportBlob ? "PNG 다운로드" : "케이크 이미지 만들기"}
              </button>
              <button className="leave-button" onClick={onLeave}>
                작업실 나가기
              </button>
            </>
          )}
        </aside>
      </div>
      {(notice || error) && (
        <div role="alert" className="notice">
          {notice || error}
          <button aria-label="알림 닫기" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
