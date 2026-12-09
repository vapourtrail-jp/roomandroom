import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import "./style.css";
import PageTransition from "@/components/PageTransition";
import Navigation from "@/components/Navigation";
import BodyClassManager from "@/components/BodyClassManager";
import Link from "next/link";
import HomeEntrance from "@/components/HomeEntrance";
import SmoothScroll from "@/components/SmoothScroll";
import { blogHrefOf, getEntranceImages, getPosts, postTitle } from "@/lib/rooms";

export const metadata: Metadata = {
  metadataBase: new URL('https://www.roomandroom.org'),
  title: {
    default: "room and room.",
    template: "%s | room and room."
  },
  description: "2001年開始の部屋の写真サイト。”インテリア”ではなく”生活感”というかっこよさ。世界中に繋がれたwebという便利な道具を使って、このサイトでは\"部屋と部屋\"を繋ぎたい。",
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // 入口スライドショー用の画像 URL（ビルド時に取得・シャッフル）
  const entranceImages = await getEntranceImages();
  // 入口のお知らせ（ブログの最新記事 1 件のタイトル）。記事が無い・取得できないときは出さない
  let entranceNews: { date: string; title: string; href: string } | null = null;
  try {
    const posts = await getPosts();
    const latest = posts.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0];
    // 日付はブログ一覧と同じ書式（2026.12.07）。WP の date は JST のローカル時刻なので先頭 10 文字をそのまま使う
    if (latest) entranceNews = { date: latest.date.slice(0, 10).replace(/-/g, '.'), title: postTitle(latest), href: blogHrefOf(latest, posts) };
  } catch {
    entranceNews = null;
  }
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        {/* Android Chrome の「ホーム画面に追加」は <link rel="icon"> の大きい画像を使う（マニフェストは display: browser だと使われない） */}
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block" />
      </head>
      <body className="home wp-singular page-template-default page page-id-8 wp-embed-responsive wp-theme-blankslate">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-P4GJXTPS"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          ></iframe>
        </noscript>
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
          new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
          j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
          'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
          })(window,document,'script','dataLayer','GTM-P4GJXTPS');`}
        </Script>
        <BodyClassManager />
        <SmoothScroll />
        <HomeEntrance images={entranceImages} news={entranceNews} />
        <header className="header l-header l-padding">
          <Link href="/rooms" className="logo">
            <img src="/logo_rar.png" height={24} alt="room and room" />
          </Link>
        </header>

        <Navigation />
        {/* JS の初期化（水和）が終わる前でもハンバーガーを開閉できるようにする。初期化後は Navigation 側が引き継ぐ */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var b=document.querySelector('.mob-menu'),n=document.getElementById('g-nav');if(!b||!n)return;b.addEventListener('click',function(){if(b.dataset.hydrated)return;var o=!n.classList.contains('is-open'),i=b.querySelector('.menu-icon');n.classList.toggle('panelactive',o);n.classList.toggle('is-open',o);b.classList.toggle('panelactive',o);if(i)i.classList.toggle('is-open',o);document.body.classList.toggle('is-fixed',o);});})();",
          }}
        />

        <main id="content" className="main l-main l-padding">
          <PageTransition>{children}</PageTransition>
        </main>

        <footer className="footer l-footer l-padding">
          <div className="menu-footer">
            <div className="list-sns">
              <a
                href="https://x.com/roomandroom"
                target="_blank"
                rel="noopener noreferrer"
                className="sns-icon sns-x"
              >
                <img src="/sns-x-bk.png" alt="X" />
              </a>
              <a
                href="https://www.instagram.com/roomandroom/"
                target="_blank"
                rel="noopener noreferrer"
                className="sns-icon sns-instagram"
              >
                <img src="/sns-instagram-black.png" alt="Instagram" />
              </a>
              <a
                href="https://www.threads.net/@roomandroom"
                target="_blank"
                rel="noopener noreferrer"
                className="sns-icon sns-threads"
              >
                <img src="/sns-threads-bk.png" alt="Threads" />
              </a>
            </div>
          </div>
          <div className="copyright">
            Copyright &copy; 2026 room and room. <span className="copyright__rights">All rights reserved.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
