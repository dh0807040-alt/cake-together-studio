// 휴대폰처럼 메모리가 적은 기기용 가벼운 배경 제거 (MediaPipe, 모델 약 16MB · 256px 입력).
import { FilesetResolver, ImageSegmenter, InteractiveSegmenter } from "@mediapipe/tasks-vision";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const PERSON =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";
const OBJECT =
  "https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite";

/** 사람 사진은 인물 분할, 사람이 거의 없으면 가운데 물체 분할로 배경을 지운다. */
export async function lightCutout(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const vision = await FilesetResolver.forVisionTasks(WASM);

  let alpha = await personMask(vision, canvas);
  if (!alpha || coverage(alpha) < 0.03) alpha = await objectMask(vision, canvas);
  if (!alpha || coverage(alpha) < 0.01) throw new Error("no subject");

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i] ?? 0;
    // 경계를 부드럽게: 0.25 이하 투명, 0.75 이상 불투명
    const soft = Math.max(0, Math.min(1, (a - 0.25) / 0.5));
    image.data[i * 4 + 3] = Math.round(soft * 255);
  }
  ctx.putImageData(image, 0, 0);
  const out = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png"),
  );
  canvas.width = 0;
  canvas.height = 0;
  return out;
}

type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

async function personMask(vision: Fileset, canvas: HTMLCanvasElement) {
  const seg = await ImageSegmenter.createFromOptions(vision, {
    baseOptions: { modelAssetPath: PERSON, delegate: "CPU" },
    runningMode: "IMAGE",
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  try {
    const result = seg.segment(canvas);
    const bg = result.confidenceMasks?.[0];
    if (!bg) return null;
    const data = bg.getAsFloat32Array();
    const alpha = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++) alpha[i] = 1 - (data[i] ?? 1);
    result.close();
    return alpha;
  } finally {
    seg.close();
  }
}

async function objectMask(vision: Fileset, canvas: HTMLCanvasElement) {
  const seg = await InteractiveSegmenter.createFromOptions(vision, {
    baseOptions: { modelAssetPath: OBJECT, delegate: "CPU" },
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
  try {
    let alpha: Float32Array | null = null;
    seg.segment(canvas, { keypoint: { x: 0.5, y: 0.5 } }, (result) => {
      const mask = result.confidenceMasks?.[0];
      if (mask) alpha = Float32Array.from(mask.getAsFloat32Array());
    });
    return alpha;
  } finally {
    seg.close();
  }
}

function coverage(alpha: Float32Array) {
  let n = 0;
  for (let i = 0; i < alpha.length; i++) if ((alpha[i] ?? 0) > 0.5) n++;
  return n / Math.max(1, alpha.length);
}
