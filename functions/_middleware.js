// Sends visitors from the old address and www to the main domain, so Google sees one site.
// /api/ is left alone: Ko-fi's webhook and pages that are still open keep working on the old address.
const MAIN_HOST = 'yourbuddyshrimp.com';
const OLD_HOSTS = ['shrimp-platform.pages.dev', 'www.yourbuddyshrimp.com'];

export function onRequest({ request, next }) {
  const url = new URL(request.url);
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  if (isRead && OLD_HOSTS.includes(url.hostname) && !url.pathname.startsWith('/api/')) {
    url.protocol = 'https:';
    url.host = MAIN_HOST;
    return Response.redirect(url.toString(), 301);
  }
  return next();
}
