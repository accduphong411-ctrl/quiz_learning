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
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(200).json({ ok: true, ip, city, country });
};
