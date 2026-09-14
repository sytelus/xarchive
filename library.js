import { filterBookmarks, escapeHTML, safeURL } from "./lib/library-search.mjs";
const $ = (id) => document.getElementById(id),
  store = new XArchive.ArchiveStore();
let data = null,
  all = [],
  filtered = [],
  page = 0,
  folder = "",
  selected = null,
  view = "table";
const size = 50;
const esc = escapeHTML;
function highlight(s) {
  const words = [
    ...new Set(
      ($("search").value.match(/"[^"]+"|\S+/g) || [])
        .filter((x) => !x.startsWith("-"))
        .map((x) => x.replaceAll('"', ""))
        .filter(Boolean),
    ),
  ].sort((a, b) => b.length - a.length);
  if (!words.length) return esc(s || "");
  const pattern = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(pattern, "gi");
  const text = String(s || "");
  let result = "",
    last = 0;
  for (const match of text.matchAll(regex)) {
    result +=
      esc(text.slice(last, match.index)) + "<mark>" + esc(match[0]) + "</mark>";
    last = match.index + match[0].length;
  }
  return result + esc(text.slice(last));
}
function avatar(b) {
  const u = safeURL(b.author?.profile_image_url);
  return u
    ? `<img class="avatar" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : '<span class="avatar"></span>';
}
function author(b) {
  return `<div class="author">${avatar(b)}<div><b>${esc(b.author?.name || "未知作者")}</b><small>@${esc(b.author?.screen_name || "unknown")}</small></div></div>`;
}
function date(b) {
  const d = new Date(b.created_at);
  return Number.isFinite(+d) ? d.toLocaleDateString("zh-CN") : "";
}
function setData(d, label) {
  XArchive.validate(d);
  data = d;
  all = d.bookmarks;
  selected = null;
  $("detail").classList.remove("open");
  $("detail").innerHTML =
    '<div class="empty"><h2>选择一条书签查看全文</h2></div>';
  page = 0;
  folder = "";
  $("total").textContent = all.length.toLocaleString();
  $("notice").classList.remove("error");
  $("notice").textContent =
    `${label} · ${all.filter((b) => b.status === "unavailable").length} 条不可用 · 搜索正文、作者、引用内容及链接`;
  renderFolders();
  search();
}
function renderFolders() {
  const counts = new Map();
  for (const b of all)
    for (const f of new Set(b.folders || []))
      counts.set(f, (counts.get(f) || 0) + 1);
  const entries = [
    ["", "全部书签", all.length],
    ["__unsorted", "未分类", all.filter((b) => !b.folders?.length).length],
    ...Array.from(counts, ([f, n]) => [f, f, n]),
  ];
  $("folders").replaceChildren();
  for (const [key, label, n] of entries) {
    const b = document.createElement("button");
    b.className = folder === key ? "active" : "";
    b.innerHTML = `<span>${esc(label)}</span><small>${n}</small>`;
    b.onclick = () => {
      folder = key;
      page = 0;
      renderFolders();
      search();
    };
    $("folders").append(b);
  }
}
function search() {
  filtered = filterBookmarks(all, {
    query: $("search").value,
    folder,
    media: $("media").value,
    status: $("status").value,
    sort: $("sort").value,
  });
  if (selected && !filtered.some((b) => b.tweet_id === selected.tweet_id)) {
    selected = null;
    $("detail").classList.remove("open");
    $("detail").innerHTML =
      '<div class="empty"><h2>选择一条书签查看全文</h2></div>';
  }
  page = Math.min(page, Math.max(0, Math.ceil(filtered.length / size) - 1));
  render();
  if (selected) detail(selected);
}
function render() {
  const rows = filtered.slice(page * size, (page + 1) * size);
  $("list").innerHTML =
    view === "table"
      ? `<table><thead><tr><th>#</th><th>作者</th><th>推文</th><th>发布日期</th></tr></thead><tbody>${rows.map((b, i) => `<tr tabindex="0" data-id="${esc(b.tweet_id)}" class="${selected?.tweet_id === b.tweet_id ? "selected" : ""}"><td><small>${page * size + i + 1}</small></td><td>${author(b)}</td><td><div class="snippet">${highlight(b.full_text || b.unavailable_reason || "推文不可用")}</div>${(b.folders || []).map((f) => `<span class="tag">${esc(f)}</span>`).join("")}</td><td><small>${date(b)}</small></td></tr>`).join("")}</tbody></table>`
      : `<div class="cards">${rows.map((b) => `<button class="card ${selected?.tweet_id === b.tweet_id ? "selected" : ""}" data-id="${esc(b.tweet_id)}">${author(b)}<div class="snippet">${highlight(b.full_text || b.unavailable_reason || "推文不可用")}</div>${safeURL(b.media?.[0]?.url) ? `<img class="cover" src="${esc(safeURL(b.media[0].url))}" loading="lazy" alt="推文媒体" referrerpolicy="no-referrer">` : ""}<small>${date(b)}</small></button>`).join("")}</div>`;
  if (!rows.length)
    $("list").innerHTML =
      '<div class="empty"><span>⌕</span><h2>没有匹配的书签</h2><p>试试更短的关键词，或重置筛选条件</p></div>';
  $("count").textContent =
    `${filtered.length.toLocaleString()} 条结果 / 共 ${all.length.toLocaleString()} 条`;
  $("page").textContent =
    `${page + 1} / ${Math.max(1, Math.ceil(filtered.length / size))}`;
  $("prev").disabled = page === 0;
  $("next").disabled = (page + 1) * size >= filtered.length;
  $("export").disabled = !filtered.length;
  for (const el of $("list").querySelectorAll("[data-id]")) {
    const open = () => {
      selected = all.find((b) => b.tweet_id === el.dataset.id);
      detail(selected);
      render();
    };
    el.onclick = open;
    el.onkeydown = (e) => {
      if (e.key === "Enter") open();
    };
  }
}
function detail(b) {
  if (!b) return;
  const url = `https://x.com/i/status/${encodeURIComponent(b.tweet_id)}`;
  $("detail").classList.add("open");
  $("detail").innerHTML =
    `<button class="close-detail" aria-label="关闭详情">×</button><div class="detail-top">${avatar(b)}<div class="byline"><b>${esc(b.author?.name || "未知作者")}</b><small>@${esc(b.author?.screen_name || "unknown")} · ${date(b)}</small></div><a href="${url}" target="_blank" rel="noopener noreferrer">在 X 查看 ↗</a></div><div class="body-text">${highlight(b.full_text || b.unavailable_reason || "推文不可用")}</div><div class="media"></div>${b.quoted_tweet ? `<div class="quote"><b>${esc(b.quoted_tweet.author?.name || "引用推文")}</b><div class="body-text">${highlight(b.quoted_tweet.full_text || "原文不可用")}</div></div>` : ""}<div class="links"></div><div class="metrics"><span>♡ ${b.metrics?.likes || 0}</span><span>↻ ${b.metrics?.retweets || 0}</span><span>◉ ${b.metrics?.views || 0}</span></div>${(b.folders || []).map((f) => `<span class="tag">${esc(f)}</span>`).join("")}`;
  $("detail").querySelector(".close-detail").onclick = () => {
    $("detail").classList.remove("open");
    $("detail").innerHTML =
      '<div class="empty"><h2>选择一条书签查看全文</h2></div>';
    selected = null;
    render();
  };
  for (const m of b.media || []) {
    const video = m.type === "video" || m.type === "animated_gif";
    const u = safeURL(video ? m.variants?.[0]?.url : m.url);
    if (!u) continue;
    const el = document.createElement(video ? "video" : "img");
    el.src = u;
    if (video) {
      el.controls = true;
      el.preload = "none";
      el.poster = safeURL(m.thumbnail_url) || "";
    } else {
      el.alt = m.alt_text || "推文图片";
      el.loading = "lazy";
      el.referrerPolicy = "no-referrer";
    }
    $("detail").querySelector(".media").append(el);
  }
  for (const u of b.entities?.urls || []) {
    const href = safeURL(u.expanded_url || u.url);
    if (!href) continue;
    const a = document.createElement("a");
    a.href = href;
    a.textContent = u.display_url || href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "block";
    a.style.overflowWrap = "anywhere";
    $("detail").querySelector(".links").append(a);
  }
}
async function load() {
  const list = await store.list();
  $("account").replaceChildren();
  for (const r of list) {
    const o = new Option(
      (r.screenName ? "@" + r.screenName : r.userId || "导入资料") +
        ` · ${r.count}`,
      r.key,
    );
    $("account").add(o);
  }
  if (list.length) {
    const active = await store.get("active");
    if (list.some((r) => r.key === active?.value))
      $("account").value = active.value;
    await choose();
  } else {
    $("notice").textContent =
      "还没有存档：导入 xarchive JSON，或前往「同步与备份」采集书签。";
    search();
  }
}
async function choose() {
  const r = await store.get($("account").value);
  if (r) setData(r.data, "已读取插件本地存档");
}
function fail(e) {
  $("notice").textContent = "未能读取：" + e.message;
  $("notice").classList.add("error");
}
$("account").onchange = () => choose().catch(fail);
$("refresh").onclick = () => load().catch(fail);
$("import").onclick = () => $("file").click();
$("file").onchange = async () => {
  try {
    const f = $("file").files[0];
    if (!f) return;
    if (f.size > 100 * 1024 * 1024) throw Error("文件超过 100 MB");
    const d = JSON.parse(await f.text());
    XArchive.validate(d);
    setData(d, "已打开文件 " + f.name + "（只读预览，未覆盖存档）");
    for (const option of [...$("account").options])
      if (option.value === "file") option.remove();
    $("account").add(new Option("导入文件 · " + f.name, "file", true, true));
  } catch (e) {
    fail(e);
  } finally {
    $("file").value = "";
  }
};
let timer;
$("search").oninput = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    page = 0;
    search();
  }, 150);
};
for (const id of ["media", "status", "sort"])
  $(id).onchange = () => {
    page = 0;
    search();
  };
$("clear").onclick = () => {
  $("search").value = "";
  $("media").value = "";
  $("status").value = "";
  $("sort").value = "new";
  folder = "";
  page = 0;
  renderFolders();
  search();
};
$("prev").onclick = () => {
  page--;
  render();
  $("list").scrollTop = 0;
};
$("next").onclick = () => {
  page++;
  render();
  $("list").scrollTop = 0;
};
for (const [id, v] of [
  ["tableView", "table"],
  ["gridView", "grid"],
])
  $(id).onclick = () => {
    view = v;
    $("tableView").setAttribute("aria-pressed", v === "table");
    $("gridView").setAttribute("aria-pressed", v === "grid");
    render();
  };
$("export").onclick = () => {
  const out = {
    ...data,
    bookmarks: filtered,
    export_metadata: {
      ...data.export_metadata,
      kind: "snapshot",
      collection: {
        bookmarks: "partial",
        folders: "unknown",
        reason: "search_selection",
      },
      stats: { total_bookmarks: filtered.length },
    },
  };
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download =
    "xarchive-search-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
};
document.onkeydown = (e) => {
  if (
    e.key === "/" &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)
  ) {
    e.preventDefault();
    $("search").focus();
  }
  if (e.key === "Escape") $("detail").classList.remove("open");
};
load().catch(fail);
