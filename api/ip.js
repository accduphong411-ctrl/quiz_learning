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

module.exports = async (req, res) => {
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
  const device = summarizeDevice(req.headers["user-agent"] || "");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).json({ ok: true, ip, city, country, device });
};
