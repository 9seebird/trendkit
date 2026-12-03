// Home shares catalog cards and search behavior with the tool library.
import React from "react";
import Link from "next/link";
import Header from "./_components/Header";
import Footer from "./_components/Footer";
import AdSenseAd from "./_components/AdSenseAd";
import AdFitAd from "./_components/AdFitAd";
import { SITE } from "@/lib/site";
import { CATALOG, NEW_TOOLS } from "@/lib/catalog";
import CatalogGrid from "./_components/CatalogGrid";
import ToolCard from "./_components/ToolCard";

// 구조화 데이터 — 검색 결과에서 사이트 이름·도구 목록을 알아보게 (schema.org)
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: SITE.name,
      url: SITE.url,
      inLanguage: "ko-KR",
      description: SITE.description,
    },
    {
      "@type": "ItemList",
      name: "TrendKit 도구 모음",
      itemListElement: CATALOG.map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "WebApplication",
          name: t.name,
          url: t.external ? t.href : `${SITE.url}${t.href}`,
          description: t.short,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
        },
      })),
    },
  ],
};

// 첫 화면 오른쪽 카드 — 도구 목록의 첫 4개
const HERO_TOOLS = CATALOG.slice(0, 4).map((c) => ({
  icon: c.icon,
  iconBg: c.iconBg,
  name: c.name,
  desc: c.short,
  href: c.href,
  status: "live" as const,
  external: c.external,
}));

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Header />
      <main className="home-page">
        <section className="hero-section">
          <div className="hero-inner container-main">
            <div className="home-hero-grid">
              <div className="home-hero-copy">
                <span className="hero-kicker">
                  <span aria-hidden="true">✦</span> 일상에 필요한 작은 도구들
                </span>
                <h1>
                  작은 일은 가볍게,
                  <br />
                  <span>일상은 더 편하게.</span>
                </h1>
                <p>
                  사진·글·계산부터 모임 준비까지.
                  <br />
                  필요한 도구를 찾고, 브라우저에서 바로 끝내세요.
                </p>
                <div className="home-hero-actions">
                  <Link href="/tools" className="btn btn-dark">
                    도구 둘러보기 <span aria-hidden="true">↗</span>
                  </Link>
                  <Link href="/about" className="hero-about-link">
                    TrendKit 알아보기 <span aria-hidden="true">→</span>
                  </Link>
                </div>
                <div className="hero-facts">
                  <span>설치 없이 바로</span>
                  <span>{CATALOG.length}개의 무료 도구</span>
                </div>
              </div>
              <div className="hero-tool-panel">
                <div className="hero-panel-heading">
                  <div>
                    <span className="section-eyebrow">QUICK START</span>
                    <h2>어떤 일을 끝내볼까요?</h2>
                  </div>
                  <span className="hero-panel-count">
                    {CATALOG.length} tools
                  </span>
                </div>
                <div className="hero-tool-list">
                  {HERO_TOOLS.map((tool) => (
                    <Link
                      key={tool.name}
                      href={tool.href}
                      target={tool.external ? "_blank" : undefined}
                      rel={tool.external ? "noopener noreferrer" : undefined}
                      className="hero-tool-link"
                    >
                      <span
                        className="ic"
                        style={{ background: tool.iconBg }}
                        aria-hidden="true"
                      >
                        {tool.icon}
                      </span>
                      <span className="hero-tool-text">
                        <b>{tool.name}</b>
                        <small>{tool.desc}</small>
                      </span>
                      <span
                        className="hero-tool-arrow"
                        aria-label={tool.external ? "새 창" : undefined}
                      >
                        {tool.external ? "↗" : "→"}
                      </span>
                    </Link>
                  ))}
                </div>
                <Link href="/tools" className="hero-panel-more">
                  내게 필요한 도구 찾아보기 <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="container-main home-after-hero-ad">
          <AdSenseAd label="홈 상단 광고" />
        </div>

        {/* ══ 서비스 미리보기 ══ */}
        <section className="section-pad home-new-tools">
          <div className="container-main">
            <div className="home-section-heading">
              <span className="section-eyebrow">NEW TOOLS</span>
              <h2 className="section-title">새로 추가된 도구</h2>
              <p className="section-desc">
                서명 만들기부터 글 정리, 모임 준비까지 바로 써보세요.
              </p>
            </div>
            <div className="tk-cards">
              {NEW_TOOLS.map((item) => (
                <ToolCard key={item.key} item={item} />
              ))}
            </div>
          </div>
        </section>
        {/* 전체 도구 — 분류 탭 + 카드 (도구 목록 페이지와 같은 부품) */}
        <section className="section-pad home-all-tools">
          <div className="container-main">
            <div className="home-section-heading">
              <span className="section-eyebrow">All Tools</span>
              <h2 className="section-title">자주 쓰는 도구 모음</h2>
              <p className="section-desc">
                문서·파일 정리부터 계산기, 뉴스 분석, 여행 코스까지 설치 없이
                바로
              </p>
            </div>
            <CatalogGrid limit={8} />
            <div style={{ textAlign: "center", marginTop: "36px" }}>
              <Link href="/tools" className="btn btn-outline">
                전체 도구 {CATALOG.length}개 보기
              </Link>
            </div>
          </div>
        </section>
        <div className="container-main home-footer-ad">
          <AdSenseAd label="홈 하단 광고" />
          {/* 카카오 애드핏 (매체: trendkit) */}
          <AdFitAd label="홈 하단 광고" style={{ margin: "24px auto" }} />
        </div>
      </main>
      <Footer />
    </>
  );
}
