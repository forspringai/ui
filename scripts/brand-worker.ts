// The brand guide's Worker on brand.forspring.ai (D-123). The guide is static files; this runs before them only to keep the
// host on https: a plain http request is sent to the same path on https (301), and an https answer on brand.forspring.ai
// carries HSTS for a year. Not includeSubDomains: the other forspring.ai hosts are not ours to pin, which is also why this is
// not the zone's "Always Use HTTPS" switch.
export const HOST = "brand.forspring.ai";
export const HSTS = "max-age=31536000";

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    const res = await env.ASSETS.fetch(request);
    if (url.hostname !== HOST) return res;
    const out = new Response(res.body, res);
    out.headers.set("Strict-Transport-Security", HSTS);
    return out;
  },
};
