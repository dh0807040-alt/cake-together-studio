import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import CakeStudio from "@/components/cake-studio";
import { photoBlob } from "@/lib/cake";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel, send: vi.fn() };
      return channel;
    },
    removeChannel: vi.fn(),
  },
}));
vi.mock("react-zoom-pan-pinch", () => ({
  TransformWrapper: ({ children }: { children: React.ReactNode }) => children,
  TransformComponent: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/lib/cake", async (original) => ({
  ...await original<typeof import("@/lib/cake")>(),
  roomQuery: () => ({ queryKey: ["test-room"], queryFn: async () => ({ items: [], members: [] }) }),
  photoBlob: vi.fn(async () => new Blob()),
  uploadPhoto: vi.fn(async () => "test/photo.png"),
  readPhoto: vi.fn(async () => "data:image/png;base64,test"),
}));

afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks(); });
describe("Photo selection before creating a cake", () => {
  for (const method of ["select", "drop"] as const) {
    it(`keeps the ${method}ed file and uploads it after nickname entry`, async () => {
      const file = new File(["photo"], "photo.png", { type: "image/png" });
      mocks.rpc.mockResolvedValue({ data: {
        token: "123e4567-e89b-42d3-a456-426614174000",
        room_id: "123e4567-e89b-42d3-a456-426614174001",
        code: "TESTCODE", nickname: "친구",
      }, error: null });
      render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CakeStudio />
      </QueryClientProvider>);
      const input = await screen.findByLabelText("사진 업로드 파일");
      if (method === "select") fireEvent.change(input, { target: { files: [file] } });
      else fireEvent.drop(screen.getByRole("button", { name: "사진 업로드" }).parentElement!, { dataTransfer: { files: [file] } });
      expect(photoBlob).not.toHaveBeenCalled();
      fireEvent.change(await screen.findByLabelText("내 닉네임"), { target: { value: "친구" } });
      fireEvent.click(screen.getByRole("button", { name: "케이크 만들고 시작하기" }));
      await waitFor(() => expect(photoBlob).toHaveBeenCalledWith(file, expect.any(Function), {
        removeBackground: true, onFallback: expect.any(Function),
      }));
      expect(photoBlob).toHaveBeenCalledTimes(1);
    });
  }
});