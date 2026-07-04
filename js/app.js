/* ==========================================================
   app.js — ハム診断
   セキュリティ方針:
   - innerHTML / insertAdjacentHTML は使用しない(DOM API + textContent のみ)
   - ユーザー入力は長さ制限 + 制御文字除去でサニタイズ
   - 外部URLは encodeURIComponent で組み立て、固定オリジンのみ
   - 外部リンクは rel="noopener noreferrer" を必須とする
   ========================================================== */
"use strict";

(() => {
  const X_INTENT = "https://twitter.com/intent/tweet?text=";
  const HASHTAG_SHINDAN = "#大阪公立大学あるある診断";
  const HASHTAG_ZUKAN = "#大阪公立大学あるある";
  const NAME_MAX = 20;

  /* ---------- ユーティリティ ---------- */

  /** 制御文字・双方向制御文字を除去し長さを制限する */
  function sanitizeName(raw) {
    return raw
      .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
      .trim()
      .slice(0, NAME_MAX);
  }

  /** djb2ハッシュ: 同一入力→同一結果(診断メーカーの作法) */
  function hash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  /** 属性/子要素付き要素生成(textContentのみ使用) */
  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  }

  /** Xシェア用の安全なリンクを生成 */
  function xShareLink(text) {
    const a = el("a", {
      href: X_INTENT + encodeURIComponent(text),
      target: "_blank",
      rel: "noopener noreferrer",
    });
    return a;
  }

  const $ = (id) => document.getElementById(id);

  /** 計測: analytics.js が公開する window.track を安全に呼ぶ。
      未読込・同意前・ID未設定のいずれでも例外なくno-opになる。 */
  function sendEvent(name, params) {
    if (typeof window.track === "function") window.track(name, params);
  }

  /* ---------- タブ ---------- */
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", "false"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      tab.setAttribute("aria-selected", "true");
      const panel = $(tab.dataset.panel);
      if (panel) panel.classList.add("active");
      sendEvent("tab_view", { tab: tab.dataset.panel });
    });
  });

  /* ---------- 診断 ---------- */
  $("go").addEventListener("click", () => {
    const nameInput = $("nm");
    const err = $("nm-error");
    const nm = sanitizeName(nameInput.value);
    if (!nm) {
      err.classList.add("show");
      nameInput.focus();
      return;
    }
    err.classList.remove("show");

    const af = $("af").value;
    const h = hash(nm + "|" + af);
    const type = TYPES[h % TYPES.length];
    const pct = 55 + ((h >>> 3) % 45); // 55〜99%
    const no = String(100000 + (h % 900000));

    $("r-name").textContent = nm;
    $("r-af").textContent = "(所属:" + af + ")";
    $("r-type").textContent = "「" + type.n + "」型";
    $("r-desc").textContent = type.d;
    $("r-no").textContent = "No." + no;
    $("r-pct").textContent = pct + "%";

    // タイプ固有2件 + 名前依存1件(重複回避)
    let extra = (h >>> 7) % ARUARU.length;
    while (type.a.slice(0, 2).includes(extra)) extra = (extra + 1) % ARUARU.length;
    const picks = [type.a[0], type.a[1], extra];

    const list = $("r-list");
    list.replaceChildren();
    picks.forEach((i) => list.appendChild(el("li", {}, ARUARU[i].t)));

    const shareText =
      "【ハム診断|大阪公立大学あるある診断】\n" +
      nm + "さんは「" + type.n + "」型(あるある濃度" + pct + "%)でした。\n" +
      HASHTAG_SHINDAN;
    const shareBtn = $("r-share");
    shareBtn.setAttribute("href", X_INTENT + encodeURIComponent(shareText));
    shareBtn.dataset.resultType = type.n; // シェアクリック計測で参照

    const card = $("result");
    card.classList.add("show");
    const fill = $("r-bar");
    const leaf = $("r-leaf");
    fill.style.width = "0";
    leaf.style.left = "0";
    const raf = typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16);
    raf(() =>
      raf(() => {
        fill.style.width = pct + "%";
        leaf.style.left = pct + "%";
      })
    );
    if (typeof card.scrollIntoView === "function") {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // 計測: どのタイプが・どの所属で・どの濃度で出たか
    sendEvent("diagnose", {
      result_type: type.n,
      affiliation: af,
      density: pct,
    });
  });

  // Enterキーで診断実行(HIG: 入力→主アクションの自然な導線)
  $("nm").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("go").click(); }
  });

  // 計測: 結果シェアのクリック(遷移前にイベント送信)
  $("r-share").addEventListener("click", (e) => {
    sendEvent("share", {
      location: "result",
      result_type: e.currentTarget.dataset.resultType || "",
    });
  });

  // 計測: ネタ投稿ボタンのクリック
  const postShare = $("post-share");
  if (postShare) {
    postShare.addEventListener("click", () => {
      sendEvent("post_intent", {});
    });
  }

  /* ---------- 図鑑 ---------- */
  const CATS = ["すべて", ...new Set(ARUARU.map((a) => a.c))];
  const chips = $("chips");

  CATS.forEach((c, i) => {
    const b = el("button", { class: "chip", "aria-pressed": i === 0 ? "true" : "false", type: "button" }, c);
    b.addEventListener("click", () => {
      chips.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      renderZukan(c);
    });
    chips.appendChild(b);
  });

  function renderZukan(cat) {
    const box = $("zukan-list");
    box.replaceChildren();
    ARUARU
      .filter((a) => cat === "すべて" || a.c === cat)
      .forEach((a) => {
        const card = el("div", { class: "aruaru-card" });
        card.appendChild(el("span", { class: "cat" }, a.c));
        card.appendChild(el("p", {}, a.t));
        const share = xShareLink("【大阪公立大学あるある】\n" + a.t + "\n" + HASHTAG_ZUKAN);
        share.className = "mini-share";
        share.appendChild(xIconSvg());
        share.appendChild(document.createTextNode("シェア"));
        share.addEventListener("click", () => {
          sendEvent("share_aruaru", { category: a.c });
        });
        card.appendChild(share);
        box.appendChild(card);
      });
  }

  /** XロゴSVG(DOM APIで生成) */
  function xIconSvg() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", "M18.9 1.2h3.7l-8.1 9.3L24 22.8h-7.5l-5.9-7.7-6.7 7.7H.2l8.7-9.9L0 1.2h7.7l5.3 7 5.9-7zm-1.3 19.4h2L6.6 3.3h-2.2l13.2 17.3z");
    svg.appendChild(path);
    return svg;
  }

  renderZukan("すべて");
})();
