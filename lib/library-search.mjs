export const escapeHTML = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function safeURL(s) {
  try {
    const u = new URL(s);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}
export function filterBookmarks(
  all,
  { query = "", folder = "", media = "", status = "", sort = "new" } = {},
) {
  const terms = (query.match(/-?"[^"]+"|\S+/g) || [])
    .map((t) => ({
      negative: t.startsWith("-"),
      text: (t.startsWith("-") ? t.slice(1) : t)
        .replaceAll('"', "")
        .toLowerCase(),
    }))
    .filter((t) => t.text);
  return all
    .filter((b) => {
      if (folder === "__unsorted" && b.folders?.length) return false;
      if (folder && folder !== "__unsorted" && !b.folders?.includes(folder))
        return false;
      if (status && b.status !== status) return false;
      const m = b.media || [];
      if (media === "text" && m.length) return false;
      if (media === "photo" && !m.some((x) => x.type === "photo")) return false;
      if (
        media === "video" &&
        !m.some((x) => ["video", "animated_gif"].includes(x.type))
      )
        return false;
      const text = [
        b.full_text,
        b.author?.name,
        b.author?.screen_name,
        b.quoted_tweet?.full_text,
        ...(b.folders || []),
        ...(b.entities?.urls || []).flatMap((u) => [
          u.url,
          u.expanded_url,
          u.display_url,
        ]),
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((t) =>
        t.negative ? !text.includes(t.text) : text.includes(t.text),
      );
    })
    .sort((a, b) =>
      sort === "likes"
        ? (b.metrics?.likes || 0) - (a.metrics?.likes || 0)
        : sort === "old"
          ? (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0)
          : (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0),
    );
}
