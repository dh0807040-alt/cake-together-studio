import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const itemSchema = z.object({
  id: z.string(),
  kind: z.enum(["photo", "sticker"]),
  src: z.string(),
  path: z.string().optional(),
  x: z.number(),
  y: z.number(),
  size: z.number(),
  rotation: z.number(),
  layer: z.number(),
});
export type CakeItem = z.infer<typeof itemSchema>;
export const sessionSchema = z.object({
  room_id: z.string(),
  code: z.string(),
  token: z.string(),
  nickname: z.string(),
});
export type CakeSession = z.infer<typeof sessionSchema>;
export const stateSchema = z.object({
  title: z.string(),
  items: z.array(itemSchema),
  members: z.array(z.string()),
});
export const roomQuery = (session: CakeSession) =>
  queryOptions({
    queryKey: ["cake", session.token],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("cake_state", { p_token: session.token });
      if (error) throw new Error(error.message);
      return stateSchema.parse(data);
    },
    refetchInterval: 20000,
    staleTime: 1000,
    retry: 1,
  });
export function moveItem(item: CakeItem, x: number, y: number): CakeItem {
  return { ...item, x: Math.max(20, Math.min(580, x)), y: Math.max(30, Math.min(550, y)) };
}
export function resizeItem(item: CakeItem, size: number): CakeItem {
  return { ...item, size: Math.max(40, Math.min(220, size)) };
}
export function reorderItem(item: CakeItem, items: CakeItem[], front: boolean): CakeItem {
  const layers = items.map((i) => i.layer);
  return { ...item, layer: front ? Math.max(0, ...layers) + 1 : Math.min(0, ...layers) - 1 };
}
export async function photoBlob(
  file: File,
  progress: (s: string) => void,
  options: { removeBackground?: boolean; onFallback?: () => void } = {},
): Promise<Blob> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw new Error("PNG, JPG, WEBP 사진을 선택해 주세요.");
  if (file.size > 10 * 1024 * 1024) throw new Error("10MB 이하의 사진을 선택해 주세요.");
  const bitmap = await createImageBitmap(file);
  const c = document.createElement("canvas");
  const ratio = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
  c.width = Math.round(bitmap.width * ratio);
  c.height = Math.round(bitmap.height * ratio);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 사진을 처리할 수 없어요.");
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
  let transparent = false;
  for (let i = 3; i < pixels.length; i += 4) {
    if ((pixels[i] ?? 255) < 200) {
      transparent = true;
      break;
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("사진 변환에 실패했어요."))), "image/png"),
  );
  c.width = 0;
  c.height = 0;
  if (transparent || options.removeBackground === false) return trimPhoto(blob);
  return trimPhoto(await photoBackground(blob, progress, options.onFallback));
}

/** 메모리가 적은 기기(휴대폰·태블릿)인지 추정한다. 큰 AI 모델은 이런 기기에서 메모리 부족으로 멈춘다. */
export function isLowMemoryDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) ||
    (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  return mobile || (nav.deviceMemory ?? 8) <= 4;
}

function withTimeout<T>(task: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    task,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timed out")), ms)),
  ]);
}

export async function photoBackground(
  blob: Blob,
  progress: (s: string) => void,
  onFallback?: () => void,
): Promise<Blob> {
  // 1) 컴퓨터: 고화질 모델 먼저 시도
  if (!isLowMemoryDevice()) {
    progress("AI를 준비하고 있어요 · 처음에는 조금 걸려요");
    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const result = await withTimeout(
        removeBackground(blob, {
          model: "isnet_quint8",
          device: "cpu",
          progress: (key, current, total) =>
            progress(
              key.includes("fetch")
                ? `AI 준비 중 ${Math.round((current / total) * 100)}%`
                : "사진의 배경을 지우고 있어요…",
            ),
        }),
        45000,
      );
      if (result instanceof Blob) return result;
    } catch {
      // 메모리 부족 등으로 실패하면 가벼운 모델로 넘어간다
    }
  }
  // 2) 휴대폰 또는 1)이 실패했을 때: 가벼운 모델
  progress("사진의 배경을 지우고 있어요…");
  try {
    const { lightCutout } = await import("./light-cutout");
    return await withTimeout(lightCutout(blob), 30000);
  } catch {
    onFallback?.();
    progress("배경 제거를 건너뛰고 원본 사진을 올리고 있어요…");
    return blob;
  }
}
async function trimPhoto(blob: Blob): Promise<Blob> {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("사진을 처리하지 못했어요.");
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, image.width, image.height).data;
  let left = image.width,
    top = image.height,
    right = -1,
    bottom = -1;
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++) {
      if ((pixels[(y * image.width + x) * 4 + 3] ?? 0) > 20) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  if (right < left) {
    image.close();
    throw new Error("사진에서 대상을 찾지 못했어요. 다른 사진을 올려주세요.");
  }
  canvas.width = right - left + 1;
  canvas.height = bottom - top + 1;
  context.drawImage(
    image,
    left,
    top,
    canvas.width,
    canvas.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("사진 처리에 실패했어요."))),
      "image/png",
    ),
  );
}
export async function uploadPhoto(blob: Blob, session: CakeSession, id: string): Promise<string> {
  const path = `${session.room_id}/${id}.png`;
  const { error } = await supabase.storage
    .from("cake-toppers")
    .upload(path, blob, { contentType: "image/png", headers: { "x-cake-token": session.token } });
  if (error) throw new Error("사진을 저장하지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
  return path;
}
// 사진 경로는 방·아이템마다 무작위 uuid라 추측이 불가능해, 공개 URL로 바로 읽는다
// (호스팅 스토리지는 다운로드 요청의 커스텀 헤더를 RLS에 전달하지 않는 알려진 제한이 있다).
export function readPhoto(path: string): string {
  const { data } = supabase.storage.from("cake-toppers").getPublicUrl(path);
  if (!data.publicUrl) throw new Error("사진을 불러오지 못했어요. 다시 연결해 주세요.");
  return data.publicUrl;
}
