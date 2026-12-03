"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandMark from "../BrandMark";

const NAV_ITEMS = [
  { label: "홈", href: "/" },
  { label: "도구", href: "/tools" },
  { label: "소개", href: "/about" },
  { label: "문의", href: "/contact" },
];

// 홈("/")은 정확히 같을 때만, 나머지는 하위 주소까지 (도구 → /tools/연봉 계산기도 '도구')
const isOn = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

export default function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // 라우트 이동 시 메뉴 닫기
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // 메뉴 열릴 때 스크롤 잠금
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    if (menuOpen) window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  const hasBg = scrolled || menuOpen;

  return (
    <>
      <header className={"site-header" + (hasBg ? " elevated" : "")}>
        {/* 로고 */}
        <Link href="/" className="site-brand" aria-label="TrendKit 홈">
          <BrandMark />
          TrendKit
        </Link>

        {/* 데스크탑 nav */}
        <nav className="desktop-nav" aria-label="주 메뉴">
          {NAV_ITEMS.map((item) => {
            const isActive = isOn(pathname, item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* 햄버거 (모바일만) */}
        <button
          className={`hamburger${menuOpen ? " open" : ""}`}
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={menuOpen}
          aria-controls="mobile-site-nav"
        >
          <span />
          <span />
          <span />
        </button>
      </header>

      {/* 모바일 드로어 */}
      <nav
        id="mobile-site-nav"
        className={`mobile-nav${menuOpen ? " open" : ""}`}
        aria-label="휴대폰 주 메뉴"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = isOn(pathname, item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={isActive ? "active" : ""}
              aria-current={isActive ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* 딤 배경 */}
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 98,
            background: "rgba(15,23,42,0.12)",
          }}
        />
      )}
    </>
  );
}
