// Pure share-link helpers. Browser APIs used.

export type SharedPlan = { v: 1; dashboard: any; voice?: unknown; startDate?: string; moves?: Record<string, string> };

async function compress(str: string): Promise<string | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const blob = new Blob([str]);
    const compressedStream = blob.stream().pipeThrough(new CompressionStream("deflate-raw"));
    const buf = await new Response(compressedStream).arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return null;
  }
}

export async function encodePlan(plan: SharedPlan): Promise<string> {
  const json = JSON.stringify(plan);
  const compressed = await compress(json);
  if (compressed) {
    return `v1.${compressed}`;
  }
  // Uncompressed fallback
  const b64 = btoa(encodeURIComponent(json)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `v1u.${b64}`;
}

export async function decodePlan(str: string): Promise<SharedPlan | null> {
  if (!str || typeof str !== "string") return null;
  if (str.length > 200 * 1024) return null; // 200KB limit

  // Determine prefix
  let payload: string;
  let compress: boolean;
  if (str.startsWith("v1.")) {
    compress = true;
    payload = str.slice(3);
  } else if (str.startsWith("v1u.")) {
    compress = false;
    payload = str.slice(4);
  } else {
    return null;
  }

  // Restore base64 padding
  const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  const padded = b64 + pad;

  let raw: string;
  try {
    raw = atob(padded);
  } catch {
    return null;
  }

  if (compress) {
    // Decompress using DecompressionStream
    try {
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      const dec = new TextDecoder();
      raw = dec.decode(buf);
    } catch {
      return null;
    }
  } else {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      return null;
    }
  }

  let obj: any;
  try {
    obj = JSON.parse(raw);
  } catch {
    return null;
  }

  // Validate dashboard structure (same checks as analyze route's looksValid)
  if (!obj || typeof obj !== "object") return null;
  if (!obj.dashboard) return null;
  if (!Array.isArray(obj.dashboard?.captions)) return null;
  if (!Array.isArray(obj.dashboard?.campaigns)) return null;
  if (!Array.isArray(obj.dashboard?.improvements)) return null;
  if (typeof obj.dashboard?.profile?.businessName !== "string") return null;
  if (typeof obj.dashboard?.profile?.tagline !== "string") return null;
  if (!Array.isArray(obj.dashboard?.audiences)) return null;
  if (!Array.isArray(obj.dashboard?.offers)) return null;
  if (typeof obj.dashboard?.analytics?.healthScore !== "number") return null;

  // Truncate any string longer than 2000 characters
  const truncify = (v: unknown): unknown => {
    if (typeof v === "string" && v.length > 2000) return v.slice(0, 2000);
    if (Array.isArray(v)) return v.map(truncify);
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const out: Record<string, unknown> = {};
      for (const [k, vv] of Object.entries(v)) out[k] = truncify(vv);
      return out;
    }
    return v;
  };
  obj = truncify(obj);

  return obj as SharedPlan;
}