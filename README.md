# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## 가능충 케이크

The studio uses a normalized 600-unit DOM scene with grouped photo/stick toppers, pointer dragging, touch support, resize/rotation controls and PNG export. The cake is a generated 3D-style image, not a freely rotatable 3D mesh.

### Connected services

Lovable Cloud is enabled. The applied `cake_collaboration` migration provides capability-authorized room RPCs (`cake_enter`, `cake_state`, `cake_edit`, `cake_leave`). A room row lock enforces at most two active participants, with 75-second leases refreshed every 20 seconds. The shared Realtime channel broadcasts only empty change notices; clients fetch private state through the token-checked RPC. Edits to different toppers are independent; concurrent changes to the same topper use last-write-wins. Member tokens stay in sessionStorage only to resume a tab; cake content and images persist in Cloud.

The `cake-toppers` bucket is private because workspace settings prohibit public buckets. Upload and signed URL requests include a per-request `x-cake-token`, validated by storage policies against active room membership. No extra API key or public bucket setting is required.

### Background removal

`@imgly/background-removal` runs locally in the browser, dynamically imported for opaque images. Existing transparent images are trimmed directly. Model files are downloaded from IMG.LY on first use; a first run can be slower and requires internet. Photos support PNG/JPEG/WEBP up to 10 MB. No paid inference API is used; Cloud storage and realtime still have their normal usage costs.

This dependency is AGPL-3.0 licensed. Before a public release, review and satisfy its source-disclosure requirements or obtain an appropriate commercial license. See `node_modules/@imgly/background-removal/LICENSE.md` and the upstream project documentation. Public release has not been performed.

### Verification

`bun run test -- --maxWorkers=2` covers grouped movement, bounded resizing, front/back ordering and home routing. Browser checks exercised two isolated clients, shared edits, third-participant refusal, reload persistence, private photo uploads, real browser AI inference and a nonempty PNG download.
