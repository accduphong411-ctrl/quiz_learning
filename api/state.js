const CLOUD_URL = "https://api.restful-api.dev/objects/ff808181a09d98f701a1e2f296953614";

function getClientIpInfo(req) {
  const fwd = req.headers["x-forwarded-for"] || "";
  const ip =
    (typeof fwd === "string" ? fwd.split(",")[0].trim() : "") ||
    req.headers["x-real-ip"] ||
    (req.socket && req.socket.remoteAddress) ||
    "Unknown";
  let city = "";
  try {
    city = decodeURIComponent(req.headers["x-vercel-ip-city"] || "");
  } catch (e) {
    city = req.headers["x-vercel-ip-city"] || "";
  }
  const country = req.headers["x-vercel-ip-country"] || "";
  return { ip, city, country };
}

function summarizeDevice(ua) {
  const s = String(ua || "");
  let os = "ThietBi";
  if (/iPhone/i.test(s)) os = "iPhone";
  else if (/iPad/i.test(s)) os = "iPad";
  else if (/Android/i.test(s)) os = "Android";
  else if (/Windows/i.test(s)) os = "Windows";
  else if (/Macintosh|Mac OS/i.test(s)) os = "MacBook";

  let br = "";
  if (/Zalo/i.test(s)) br = "Zalo";
  else if (/FBAN|FBAV/i.test(s)) br = "Facebook";
  else if (/Edg/i.test(s)) br = "Edge";
  else if (/Chrome/i.test(s)) br = "Chrome";
  else if (/Safari/i.test(s)) br = "Safari";
  else if (/Firefox/i.test(s)) br = "Firefox";
  return br ? `${os} (${br})` : os;
}

async function parseRequestBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      try { return JSON.parse(req.body); } catch (e) { return {}; }
    }
    return req.body;
  }
  return await new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
    req.on("error", () => resolve({}));
  });
}

async function readCloud() {
  const r = await fetch(CLOUD_URL, {
    headers: { "Cache-Control": "no-cache" }
  });
  if (!r.ok) {
    throw new Error("Cloud GET HTTP " + r.status);
  }
  const obj = await r.json();
  return (obj && obj.data && typeof obj.data === "object") ? obj.data : {};
}

async function writeCloud(data) {
  const r = await fetch(CLOUD_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "slide_quiz_cloud_v5", data })
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => "");
    throw new Error("Cloud PUT HTTP " + r.status + " " + txt.slice(0, 120));
  }
  const obj = await r.json();
  return (obj && obj.data) ? obj.data : data;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  const viewer = getClientIpInfo(req);

  try {
    if (req.method === "GET") {
      const data = await readCloud();
      return res.status(200).json({ ok: true, api_active: true, data, viewer });
    }

    if (req.method === "POST" || req.method === "PUT") {
      const body = await parseRequestBody(req);
      const current = await readCloud();
      if (!current.access_logs || typeof current.access_logs !== "object") {
        current.access_logs = {};
      }

      if (body.action === "log_visit") {
        const ip = viewer.ip && viewer.ip !== "Unknown" ? viewer.ip : (body.ip || "Unknown");
        const device = summarizeDevice(req.headers["user-agent"] || body.user_agent || "");
        const role = body.role || "User";
        const key = `${ip}__${device}`;
        const nowStr = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
        const existing = current.access_logs[key] || {
          key,
          ip,
          count: 0,
          first_seen: nowStr,
          last_seen: nowStr,
          role,
          city: viewer.city || "",
          country: viewer.country || "",
          device
        };
        existing.key = key;
        existing.ip = ip;
        existing.count = (existing.count || 0) + 1;
        existing.last_seen = nowStr;
        existing.role = role;
        if (viewer.city) existing.city = viewer.city;
        if (viewer.country) existing.country = viewer.country;
        existing.device = device;
        current.access_logs[key] = existing;
        const saved = await writeCloud(current);
        return res.status(200).json({ ok: true, api_active: true, data: saved, viewer });
      }

      if (body.action === "admin_patch" && body.patch && typeof body.patch === "object") {
        const p = body.patch;
        if (p.admin_code !== undefined) current.admin_code = p.admin_code;
        if (p.user_code !== undefined) current.user_code = p.user_code;
        if (p.gate_enabled !== undefined) current.gate_enabled = p.gate_enabled;
        if (p.allowed_subjects !== undefined) current.allowed_subjects = p.allowed_subjects;
        if (p.blocked_ips !== undefined) current.blocked_ips = p.blocked_ips;
        if (p.ip_names !== undefined) current.ip_names = p.ip_names;
        if (p.ip_subjects !== undefined) current.ip_subjects = p.ip_subjects;
        if (p.user_ui !== undefined) current.user_ui = p.user_ui;
        if (p.deleted_subjects !== undefined) current.deleted_subjects = p.deleted_subjects;
        if (p.deleted_questions !== undefined) current.deleted_questions = p.deleted_questions;
        if (p.question_overrides !== undefined) current.question_overrides = p.question_overrides;
        if (p.remove_ip_log && current.access_logs[p.remove_ip_log]) {
          delete current.access_logs[p.remove_ip_log];
        }
        if (p.ensure_ip_log && typeof p.ensure_ip_log === "object") {
          const ek = p.ensure_ip_log.key || p.ensure_ip_log.ip;
          if (ek && !current.access_logs[ek]) {
            current.access_logs[ek] = p.ensure_ip_log;
          }
        }
        const saved = await writeCloud(current);
        return res.status(200).json({ ok: true, api_active: true, data: saved, viewer });
      }

      const incoming = body.data || body;
      const merged = {
        ...current,
        ...incoming,
        access_logs: { ...(current.access_logs || {}), ...(incoming.access_logs || {}) }
      };
      const saved = await writeCloud(merged);
      return res.status(200).json({ ok: true, api_active: true, data: saved, viewer });
    }

    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err && err.message ? err.message : err), viewer });
  }
};
