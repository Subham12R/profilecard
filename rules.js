const profileRules = (() => {
  const limits = { name: 50, role: 60, location: 80, email: 254, about: 280, skills: 198 };
  const networks = {
    github: "https://github.com/", linkedin: "https://www.linkedin.com/",
    instagram: "https://www.instagram.com/", x: "https://x.com/",
    medium: "https://medium.com/@", buymeacoffee: "https://buymeacoffee.com/",
    portfolio: "https://subham12r.dev", cal: "https://cal.com/",
    meet: "https://meet.google.com/", custom: "https://example.com/",
  };
  const limit = 4;
  const maxPhoto = 1536 * 1024;
  function error(key, value) {
    if (typeof value !== "string" || !value.trim()) return "Enter a value.";
    const max = limits[key] || 2048;
    if (value.length > max) return "Use at most " + max + " characters.";
    if (key === "email" && !/^[^\s@<>?#]+@[^\s@<>?#]+\.[^\s@<>?#]+$/.test(value))
      return "Enter a complete email address.";
    if (key === "skills") {
      const items = value.toLowerCase().split(",").map(s => s.trim());
      if (items.length < 3 || items.length > 8 || new Set(items).size !== items.length ||
          items.some(s => !s || s.length > 22))
        return "Enter 3–8 unique skills, up to 22 characters each.";
    }
    if (Object.hasOwn(networks,key)) {
      try {
        const url = new URL(value);
        if (!/^https:\/\//i.test(value) || /\s/.test(value) || url.username || url.password || !url.hostname.includes("."))
          return "Enter a complete HTTPS URL.";
        if (!["custom","portfolio"].includes(key)) {
          const host = new URL(networks[key]).hostname.replace(/^www\./,"");
          if (url.hostname !== host && !url.hostname.endsWith("." + host))
            return "Use a link on " + host + ".";
        }
      } catch { return "Enter a complete HTTPS URL."; }
    }
    return "";
  }
  return { limits, networks, limit, maxPhoto, error };
})();
if (typeof module !== "undefined") module.exports = profileRules;
