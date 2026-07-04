# ハム診断 | 大阪公立大学あるある診断

静的サイト(HTML/CSS/JSのみ、外部依存ゼロ)。ビルド不要。

## 構成

```
index.html      メインページ(診断/図鑑/投稿)
privacy.html    プライバシーポリシー(AdSense審査要件)
css/style.css   デザイントークン+スタイル
js/data.js      あるあるデータ・診断タイプ(運用時はここだけ更新)
js/app.js       アプリロジック
_headers        セキュリティヘッダ(Netlify/Cloudflare Pages)
```

## デプロイ手順

＝＝Cloudflare Pages(推奨)＝＝
1. GitHubリポジトリにpush
2. Cloudflare Pages でリポジトリを接続(ビルド設定は空でよい)
3. カスタムドメインを割当(HTTPS自動)
4. デプロイ後、レスポンスヘッダにCSPが載っているか確認する

＝＝確認コマンド＝＝
```
curl -sI https://<domain>/ | grep -iE "content-security|x-frame|x-content|referrer"
```

## アクセス解析(GA4)の設定手順

1. Googleアナリティクスでプロパティを作成し、測定ID(G-から始まる)を取得
2. `index.html` の analytics.js 読み込みタグの `data-ga-id` を測定IDに置換
   ```
   <script src="js/analytics.js" data-ga-id="G-XXXXXXXXXX"></script>
   ```
3. 測定ID未設定(プレースホルダ `G-XXXXXXXXXX` のまま)の場合、計測は完全に無効化され
   同意バナーも表示されない(設定忘れによる誤計測を防ぐ仕様)

＝＝計測しているイベント＝＝
- `diagnose`: 診断実行(result_type / affiliation / density)
- `share`: 結果シェアのクリック(location / result_type)
- `share_aruaru`: 図鑑の個別シェア(category)
- `post_intent`: ネタ投稿ボタンのクリック
- `tab_view`: タブ切替(tab)

＝＝同意管理(Consent Mode v2)＝＝
- 既定はすべて `denied`(同意取得まで計測しない)
- 初回訪問時に同意バナーを表示。選択は localStorage(`mozu_consent_v1`)に保存
- 「拒否」選択時は計測せず、以後バナーも出さない
- この設計はAdSense導入時の広告用同意にもそのまま接続する

## 広告導入手順(Google AdSense)

1. サイト公開後、privacy.html のTODO(運営Xアカウント)を埋める
2. AdSense審査に申請(コンテンツ量が審査対象。図鑑の項目数を増やしてから申請推奨)
3. 承認後、`_headers` のCSPにAdSense用ドメインを追加(ファイル内コメント参照)
4. `index.html` の `<head>` にAdSenseスクリプトタグを追加
5. `.ad-slot` 内(`#ad-result`, `#ad-zukan`)に広告ユニットコードを挿入
6. `.ad-slot` の `min-height: 280px` は維持する(CLS対策)

＝＝配置ポリシー＝＝
- 広告は「スポンサー」ラベル付きでコンテンツと区別する
- シェアボタン等の操作要素に隣接させない(誤タップ誘発はポリシー違反)
- 1画面1広告を上限とする

## コンテンツ更新(投稿ネタの採用)

1. X で `#大阪公立大学あるある募集` を検索
2. 採用ネタを `js/data.js` の `ARUARU` 配列の**末尾に追加**
   (既存インデックスを変えない。`TYPES` がindex参照のため)
3. 個人特定・誹謗中傷にあたる内容は採用しない

## セキュリティ設計

- CSP: `default-src 'none'` を基本に必要最小限のみ許可
- 外部ライブラリ・CDN依存ゼロ(サプライチェーンリスクの排除)
- DOM操作は `textContent` / DOM APIのみ(`innerHTML`不使用)
- ユーザー入力は制御文字除去+20文字制限、サーバー送信なし
- 外部リンクは `rel="noopener noreferrer"` 必須
- クリックジャッキング対策: `frame-ancestors 'none'` + `X-Frame-Options: DENY`

## リリース前チェックリスト

- [ ] curlでセキュリティヘッダの反映を確認
- [ ] X intent のシェア文面をiOS/Android実機で確認
- [ ] Lighthouse で Performance / Accessibility / SEO 90+ を確認
- [ ] privacy.html の運営者情報・問い合わせ先を記入
- [ ] 大学名称の使用について方針決定(サービス名は「もず診断」とし、
      大学名は説明的使用に留める。収益化前に商標・名称使用の確認を推奨)
