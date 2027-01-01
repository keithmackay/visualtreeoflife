// Sends www.visualtreeoflife.org to the bare domain, keeping the path and query. The site itself is the
// static Worker in the repository root; only requests to www reach this one.
export const APEX = 'visualtreeoflife.org';

export function redirectTarget(requestUrl) {
  const url = new URL(requestUrl);
  url.protocol = 'https:';
  url.hostname = APEX;
  url.port = '';
  return url.toString();
}

export default {
  fetch(request) {
    return Response.redirect(redirectTarget(request.url), 301);
  },
};
