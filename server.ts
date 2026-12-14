// Minimal static file server for the 3D ear atlas.
// The page fetches ear-model.txt, so it must be served over HTTP (file:// won't work).
import { join, normalize } from "node:path";

const root = join(import.meta.dir, "Atlas 3D");
const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  async fetch(req) {
    let path = decodeURIComponent(new URL(req.url).pathname);
    if (path.endsWith("/")) path += "index.html";
    const filePath = normalize(join(root, path));
    if (!filePath.startsWith(root)) return new Response("Forbidden", { status: 403 });
    const file = Bun.file(filePath);
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },
});

console.log(`Atlas 3D running at http://localhost:${port}`);
