# 公開5アプリの個別プライバシーポリシー（確認候補）

対象: Bubble Fever 60 / コエデカ！ / キッチンノート / まもにゃと不思議な提灯 / まもにゃマージ。
元サイト main: 42f2fb10dbe98586f1b60e750e6e59b8bb83819b。既存星しるべおよびNight Aquariumのプライバシー本文、既存紹介ページ、リンクを変更しない。旧Google Sitesのリンクも維持。各タイトル/画像/Playリンク、広告識別ファイル、404、他機能は変更しない。

- 日本語: https://springport.github.io/apps/bubble/privacy/
- 日本語: https://springport.github.io/apps/koedeka/privacy/
- 日本語: https://springport.github.io/apps/kitchen-notes/privacy/
- 日本語: https://springport.github.io/apps/mamonya-lantern/privacy/
- 日本語: https://springport.github.io/apps/mamonya-merge/privacy/
- 英語: 各URLのドメイン直後に /en を追加。各ページ右上の言語スイッチと相互hreflangにより日英切替可。

## 公開前
1. 最終アプリの署名済みAAB・マージ済みAndroidManifest / SDK・Google広告管理画面 / 実機の同意・拒否・取消 / Data Safety・広告の取り扱いの実際を照合。Kitchen Notesは音声認識サービス、WebViewのHTTP/TLS、任意JSONバックアップ、OSバックアップの確認を追加。コエデカの端末内声量測定と音声の保存・送信の有無を確認。問い合わせデータの実保存/削除運用も確認。
2. 個別アプリのアプリ内ポリシー導線は新URL公開・到達確認後に有効化。既存URLは失効させない。実際の旧版と新候補で機能差があるので、広告の選択・マイク事前説明は対応版の場合と明記。公開日以前の版の適用実態を一律に断定しない。
3. 内容承認後の**実公開日（JST）**を `content/privacy/index.json` の各 `effectiveDate` へ YYYY-MM-DD で入力。確認中はnullのまま保持（候補ページに未公開の表示とnoindex、sitemap非掲載）。日付不正は生成前にエラー。
4. Node.js 20+で `node scripts/build.mjs --publish`、`node --test tests/*.test.mjs` を実行し、10ページの日付、相互リンク、18+10 sitemap、旧URL、アプリIDを照合。公開用ビルドは全5アプリの日付未入力では生成できない。
5. 上記が承認された後のみ、既存mainへ差分をレビュー・マージ。GitHub Pages反映後に10URLと日本語/英語リンクを実際に開き、Google Play掲載のPrivacy URL、実アプリ導線およびData Safetyを順に同期。公開後の確認時刻を記録。既存の他ポリシー・公開中レコードを混ぜない。

データ取扱いの一次資料・実装根拠・未確定事項は非公開の監査資料にある。審査前のData Safety候補を確定事項として扱わない。
