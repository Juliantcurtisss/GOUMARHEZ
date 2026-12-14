// Local preview of the site, matching vercel.json:
//   /         -> index.html (landing page)
//   /atlas/   -> "Atlas 3D/" (the 3D atlas; it fetches ear-model.txt, so it must be served over HTTP)
import { join, normalize } from "node:path";

const root = import.meta.dir;
const atlas = join(root, "Atlas 3D");
const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  async fetch(req) {
    let path = decodeURIComponent(new URL(req.url).pathname);
    if (path === "/atlas") return Response.redirect("/atlas/", 301);
    let base = root;
    if (path.startsWith("/atlas/")) {
      base = atlas;
      path = path.slice("/atlas".length);
    }
    if (path.endsWith("/")) path += "index.html";
    const filePath = normalize(join(base, path));
    if (!filePath.startsWith(base)) return new Response("Forbidden", { status: 403 });
    const file = Bun.file(filePath);
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },
});

console.log(`Site running at http://localhost:${port} (atlas at /atlas/)`);
