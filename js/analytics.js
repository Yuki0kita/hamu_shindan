/* ==========================================================
   analytics.js — GA4計測 (Consent Mode v2)
   設計方針:
   - インライン<script>を使わない(CSPで unsafe-inline を回避)
   - 同意前は計測を保留(consent 'denied' が既定)
   - 同意はlocalStorageに保存し、次回以降はバナーを出さない
   - 測定IDは data-ga-id 属性から読む(コードにハードコードしない)
   - window.track() を公開し、app.js から任意イベントを送る
   使い方:
   - index.html で <script src="js/analytics.js" data-ga-id="G-XXXX"></script>
   - 測定ID未設定時は計測を完全に無効化(開発中の誤送信を防ぐ)
   ========================================================== */
"use strict";

(() => {
  const CONSENT_KEY = "mozu_consent_v1"; // 'granted' | 'denied'
  const scriptEl = document.currentScript;
  const GA_ID = scriptEl && scriptEl.dataset.gaId ? scriptEl.dataset.gaId.trim() : "";

  // dataLayer と gtag はGA4の仕様上グローバルに必要
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  // 測定ID未設定/プレースホルダのままなら計測せず、track()はno-opにする。
  // 本番IDの設定忘れで公開した場合の誤計測と無意味な同意要求を防ぐ。
  const PLACEHOLDER = "G-XXXXXXXXXX";
  const isValidId = /^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== PLACEHOLDER;
  if (!isValidId) {
    window.track = function () {};
    return;
  }

  // Consent Mode v2: 既定はすべて拒否(同意取得まで計測しない)
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    wait_for_update: 500,
  });

  gtag("js", new Date());
  gtag("config", GA_ID, { anonymize_ip: true, send_page_view: false });

  let gaLoaded = false;
  function loadGtag() {
    if (gaLoaded) return;
    gaLoaded = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  function stored() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }
  function save(v) {
    try { localStorage.setItem(CONSENT_KEY, v); } catch (e) { /* localStorage不可でも継続 */ }
  }

  function grant() {
    gtag("consent", "update", {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
      analytics_storage: "granted",
    });
    loadGtag();
    gtag("event", "page_view"); // 同意後に初回PVを送る
  }

  // 公開API: 同意済みのときだけイベントを送る
  window.track = function (name, params) {
    if (stored() !== "granted") return;
    gtag("event", name, params || {});
  };

  /* ---------- 同意バナー(DOM APIで生成、innerHTML不使用) ---------- */
  function buildBanner() {
    const bar = document.createElement("div");
    bar.className = "consent-bar";
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", "Cookieの利用について");
    bar.setAttribute("aria-live", "polite");

    const txt = document.createElement("p");
    txt.className = "consent-text";
    txt.textContent =
      "本サイトはアクセス解析のためCookieを使用します。詳細はプライバシーポリシーをご確認ください。";
    const link = document.createElement("a");
    link.href = "privacy.html";
    link.textContent = "プライバシーポリシー";
    link.className = "consent-link";
    txt.appendChild(document.createTextNode(" "));
    txt.appendChild(link);

    const btns = document.createElement("div");
    btns.className = "consent-btns";

    const deny = document.createElement("button");
    deny.type = "button";
    deny.className = "consent-btn consent-deny";
    deny.textContent = "拒否";

    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "consent-btn consent-accept";
    ok.textContent = "同意する";

    deny.addEventListener("click", () => { save("denied"); remove(bar); });
    ok.addEventListener("click", () => { save("granted"); grant(); remove(bar); });

    btns.appendChild(deny);
    btns.appendChild(ok);
    bar.appendChild(txt);
    bar.appendChild(btns);
    return bar;
  }

  function remove(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  function init() {
    const prev = stored();
    if (prev === "granted") { grant(); return; }
    if (prev === "denied") { return; } // 既に拒否済みなら何もしない
    document.body.appendChild(buildBanner()); // 未回答ならバナー表示
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
