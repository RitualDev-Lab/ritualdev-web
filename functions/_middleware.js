export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();

  if (host === "donation.ritualdev.in" && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/_next/") && !url.pathname.startsWith("/.well-known/")) {
    const target =
      url.pathname === "/" || url.pathname === "/index.html"
        ? `https://ritualdev.in/donate/${url.search}`
        : `https://ritualdev.in${url.pathname}${url.search}`;
    return Response.redirect(target, 302);
  }

  if (host === "www.ritualdev.in" && !url.pathname.startsWith("/.well-known/")) {
    return Response.redirect(`https://ritualdev.in${url.pathname}${url.search}`, 301);
  }

  if (url.pathname === "/devshelf" || url.pathname === "/devshelf/") {
    return Response.redirect(`https://devshelf.ritualdev.in/${url.search}`, 301);
  }

  if (url.pathname.startsWith("/devshelf/")) {
    const slug = url.pathname.slice("/devshelf/".length).replace(/\/+$/, "");
    const target = slug
      ? `https://devshelf.ritualdev.in/tools/${encodeURIComponent(slug)}.html${url.search}`
      : `https://devshelf.ritualdev.in/${url.search}`;
    return Response.redirect(target, 301);
  }

  return context.next();
}
