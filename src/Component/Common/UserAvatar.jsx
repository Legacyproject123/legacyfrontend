import { useState } from "react";
import {
  UserRoundTintedIcon as PersonRoundedIcon,
} from "./icons";

// "Ngozi Bakes" → "NB", "adaobi" → "A"
const getInitials = (name) => {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0]];
  return letters.map((w) => [...w][0]).join("").toUpperCase();
};

// the same name always gets the same tint
const getTint = (name) =>
  [...name].reduce((sum, ch) => sum + ch.codePointAt(0), 0) % 4;

export default function UserAvatar({ avatar_url, name, size = 40, onClick }) {
  const [failedUrl, setFailedUrl] = useState(null);

  const cursor = onClick ? "pointer" : undefined;
  const hasImage =
    typeof avatar_url === "string" && avatar_url.trim() !== "" && avatar_url !== failedUrl;

  if (hasImage) {
    return (
      <img
        src={avatar_url}
        alt={name || "avatar"}
        onClick={onClick}
        onError={() => setFailedUrl(avatar_url)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          display: "block",
          cursor,
        }}
      />
    );
  }

  const label = typeof name === "string" ? name.trim() : "";

  return (
    <span
      className={`avatarFallback avatarTint${label ? getTint(label) : 0}`}
      onClick={onClick}
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), cursor }}
    >
      {label ? getInitials(label) : <PersonRoundedIcon sx={{ fontSize: size * 0.6 }} />}
    </span>
  );
}
