# TOP の OGP を WP で指定する（仕様書）

2026-12-12 決定。トップページ（`/`）の OGP だけを、WP の管理画面から変えられるようにする。

## 1. 範囲

- 対象はトップページ（`/`）の OGP のタグ（`og:` と `twitter:`）だけ。
- `<title>` と `<meta name="description">` は今のまま変えない。
- 他のページの OGP は今のまま（サイト全体の標準の `src/app/opengraph-image.jpg`・`twitter-image.jpg` を使う）。

## 2. WP 側（cms のセッションで作業）

### 2.1 設定画面

- 管理画面に設定画面「TOP」を作り、メニューの「PRODUCTS」のすぐ上に置く。
- 入力欄:

| 欄 | 中身 | 既定値（2026-12-12 時点の値） |
|---|---|---|
| OGP 画像 | メディアから選ぶ（推奨 1200×630） | 今の画像（白地に黒で「room and room.」。front の `src/app/opengraph-image.jpg`）。WP のメディアに登録しておく |
| タイトル | 文字 | `room and room.` |
| 説明文 | 文字 | `2001年開始の部屋の写真サイト。”インテリア”ではなく”生活感”というかっこよさ。世界中に繋がれたwebという便利な道具を使って、このサイトでは"部屋と部屋"を繋ぎたい。` |
| カードの種類 | `summary_large_image`（大きい画像）か `summary`（小さい四角の画像）から選ぶ | `summary_large_image` |

### 2.2 窓口

`GET https://cms.roomandroom.org/w/wp-json/rar/v1/top/settings`

- 認証なし。読むだけ（入力は受け取らない）。
- 返す内容:

```json
{
  "title": "room and room.",
  "description": "2001年開始の…",
  "card": "summary_large_image",
  "image": { "url": "https://cms.roomandroom.org/w/wp-content/uploads/...", "width": 1200, "height": 630 }
}
```

- 未入力の欄は空文字。画像が未選択のときは `image` を `null` にする。
- `card` は `summary_large_image` か `summary` のどちらかだけを返す。

### 2.3 ビルドの合図

- 設定画面を保存したら、既存の Deploy hook（`wp-config.php` の `RAR_DEPLOY_HOOK_URL`）に合図を送る。2〜8 分で本番に出る。

## 3. front 側

- トップ（`/`）だけ、ビルドのときに 2.2 の窓口を読んで、OGP のタグに入れる。
  - タイトル → `og:title`・`twitter:title`
  - 説明文 → `og:description`・`twitter:description`
  - 画像 → `og:image`・`twitter:image`（幅・高さも付ける）
  - カードの種類 → `twitter:card`
- タイトル・説明文が未入力のときは、ページの `<title>` と description の値で埋める（Next.js が空の OGP をこの値で埋めるため。2026-12-12 に「タグを出さない」から変更）。
- 画像は、ROOMS の写真と同じく、WP の画像の URL をそのまま使う（サイト側にコピーしない）。
- 画像が未選択のとき、または窓口が読めないときは、今の画像（`opengraph-image.jpg`・`twitter-image.jpg`）と `summary_large_image` を使う。
- 窓口が読めないときは、タイトル・説明文も今の値を使う（ビルドを止めない）。
