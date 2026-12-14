import { createFileRoute } from "@tanstack/react-router";
import CakeStudio from "@/components/cake-studio";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "가능충 케이크 · 최애를 케이크 위에" },
      {
        name: "description",
        content: "사진을 올리고 친구와 실시간으로 꾸미는 세상에 하나뿐인 딸기 케이크.",
      },
      { property: "og:title", content: "가능충 케이크" },
      {
        property: "og:description",
        content: "좋아하는 모든 것을, 케이크 위에. 친구와 함께 꾸며요.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CakeStudio,
});
