/** Files come whole from Cloudflare, but Safari only plays a film it can ask for in parts. */
export async function part(file: Response, range: string | null) {
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || !(m[1] || m[2]) || file.status !== 200) return file;
  const all = await file.arrayBuffer(),
    size = all.byteLength,
    from = m[1] ? +m[1] : Math.max(0, size - +m[2]),
    to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1,
    headers = new Headers(file.headers);
  headers.delete("content-length");
  if (from > to) {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-range", `bytes ${from}-${to}/${size}`);
  return new Response(all.slice(from, to + 1), { status: 206, headers });
}
