import { flushSync } from "react-dom";
import {
  MoonIcon as DarkModeRoundedIcon,
  SunIcon as LightModeRoundedIcon,
} from "../Common/icons";
import { useTheme } from "../Context/ThemeContext";

// Light / dark switch. Where the browser can, the new theme opens out from the button.
export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const handleClick = (e) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || calm) return toggleTheme();

    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    document
      .startViewTransition(() => {
        flushSync(toggleTheme);
        // ThemeContext sets this in an effect, which would be too late for the snapshot
        document.documentElement.setAttribute("data-theme", isDark ? "light" : "dark");
      })
      .ready.then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
          { duration: 620, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
  };

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" className="navItem navButton" onClick={handleClick} aria-label={label} title={label}>
      <span className="navIcon">{isDark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}</span>
      <span className="navLabel">{isDark ? "Light mode" : "Dark mode"}</span>
    </button>
  );
}
