export const supportedStores = ["동원몰", "샵풀무원", "이케아 코리아"] as const;

export function supportedProductLink(raw: string) {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;

  if (["www.dongwonmall.com", "dongwonmall.com"].includes(url.hostname) && url.pathname === "/product/detail.do") {
    const id = url.searchParams.get("productId");
    if (id && /^\d{6,14}$/.test(id)) return { url: "https://www.dongwonmall.com/product/detail.do?productId=" + id, store: supportedStores[0] };
  }
  if (url.hostname === "shop.pulmuone.co.kr") {
    const pathnameId = url.pathname.match(/^\/shop\/goodsView\/(\d+)\/?$/)?.[1];
    const id = pathnameId ?? (/^\/shop\/goodsView\/?$/.test(url.pathname) ? url.searchParams.get("goods") : null);
    if (id && /^\d{3,10}$/.test(id)) return { url: "https://shop.pulmuone.co.kr/shop/goodsView/" + id, store: supportedStores[1] };
  }
  if (["www.ikea.com", "ikea.com"].includes(url.hostname) && /^\/kr\/ko\/p\/[a-z0-9-]+-\d{8}\/?$/.test(url.pathname)) {
    return { url: "https://www.ikea.com" + url.pathname.replace(/\/?$/, "/"), store: supportedStores[2] };
  }
  return null;
}
