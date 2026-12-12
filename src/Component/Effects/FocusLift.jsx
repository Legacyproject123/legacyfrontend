import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LIFTABLE, getFocusActions } from "./focusActions";
import "./focusLift.css";

const HOLD_MS = 420;
const MOVE_LIMIT = 10; // px a finger may wander before it counts as a scroll
const MARGIN = 16;
const GAP = 22;
const SPRING = "cubic-bezier(0.25, 1.35, 0.45, 1)";

// Hold an item (or right-click it) and it lifts off the page with its actions, while
// everything else blurs away behind it, like holding a chat on an iPhone.
export default function FocusLift() {
  const [lifted, setLifted] = useState(null); // { element, rect, actions }
  const stageRef = useRef(null);
  const copyRef = useRef(null);
  const menuRef = useRef(null);
  const closingRef = useRef(false);

  const open = useCallback((element) => {
    const actions = getFocusActions(element);
    if (!actions.length) return;
    closingRef.current = false;
    navigator.vibrate?.(12);
    window.getSelection()?.removeAllRanges();
    setLifted({ element, rect: element.getBoundingClientRect(), actions });
  }, []);

  const close = useCallback((after) => {
    if (!lifted || closingRef.current) return;
    closingRef.current = true;

    const finish = () => {
      lifted.element.style.visibility = "";
      setLifted(null);
      after?.();
    };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !copyRef.current) return finish();

    stageRef.current.classList.add("isClosing");
    copyRef.current
      .animate([{ transform: copyRef.current.style.transform }, { transform: "none" }], {
        duration: 260, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)", fill: "forwards",
      })
      .finished.then(finish, finish);
  }, [lifted]);

  // ── open by holding, by right-click, or from code ──
  useEffect(() => {
    let timer = 0;
    let start = null;
    let swallowClick = false;

    const find = (target) => {
      if (target.closest?.("input, textarea, .focusStage")) return null;
      return target.closest?.(LIFTABLE);
    };
    const cancel = () => { clearTimeout(timer); start = null; };

    const onDown = (e) => {
      swallowClick = false;
      if (e.pointerType === "mouse") return;
      const element = find(e.target);
      if (!element) return;
      start = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => { swallowClick = true; open(element); }, HOLD_MS);
    };
    const onMove = (e) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_LIMIT) cancel();
    };
    // letting go after a hold must not also open what is underneath
    const onClick = (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onMenu = (e) => {
      const element = find(e.target);
      if (!element || window.getSelection()?.toString()) return;
      e.preventDefault();
      if (e.pointerType !== "touch" && !swallowClick) open(element);
    };
    const onAsk = (e) => open(e.detail.element);

    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerup", cancel);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onMenu);
    window.addEventListener("focus-lift", onAsk);
    return () => {
      cancel();
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", cancel);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onMenu);
      window.removeEventListener("focus-lift", onAsk);
    };
  }, [open]);

  // ── place a copy exactly over the item, then move it to where it fits with its menu ──
  useLayoutEffect(() => {
    if (!lifted) return;
    const { element, rect } = lifted;
    const holder = copyRef.current;
    const menu = menuRef.current;

    const twin = element.cloneNode(true);
    twin.classList.add("focusCopy");
    twin.style.animation = "none";
    twin.setAttribute("inert", "");
    holder.replaceChildren(twin);
    element.style.visibility = "hidden";

    const room = window.innerHeight - MARGIN * 2 - GAP - menu.offsetHeight;
    const scale = Math.min(1.03, room / rect.height);
    const width = rect.width * scale;
    const height = rect.height * scale;
    const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

    const left = clamp(rect.left - (width - rect.width) / 2, Math.min(MARGIN, (window.innerWidth - width) / 2), Math.max(window.innerWidth - width - MARGIN, (window.innerWidth - width) / 2));
    const top = clamp(rect.top, MARGIN, window.innerHeight - MARGIN - menu.offsetHeight - GAP - height);

    const place = `translate(${left - rect.left}px, ${top - rect.top}px) scale(${scale})`;
    holder.style.transform = place;
    menu.style.top = `${top + height + GAP}px`;
    // the menu lines up with whichever side of the screen the item is on
    const onRight = rect.left + rect.width / 2 > window.innerWidth / 2 + 24;
    const menuLeft = onRight ? left + width - menu.offsetWidth : left;
    menu.style.left = `${clamp(menuLeft, MARGIN, window.innerWidth - menu.offsetWidth - MARGIN)}px`;
    menu.style.transformOrigin = onRight ? "top right" : "top left";

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      holder.animate(
        [{ transform: "none" }, { transform: "scale(0.96)", offset: 0.2 }, { transform: place }],
        { duration: 460, easing: SPRING },
      );
    }
    const cameFrom = document.activeElement;
    menu.querySelector("button")?.focus({ preventScroll: true });

    return () => {
      element.style.visibility = "";
      cameFrom?.focus?.({ preventScroll: true });
    };
  }, [lifted]);

  useEffect(() => {
    if (!lifted) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Tab") return;
      e.preventDefault();
      const items = [...menuRef.current.querySelectorAll("button")];
      const back = e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey);
      const next = items.indexOf(document.activeElement) + (back ? -1 : 1);
      items[(next + items.length) % items.length].focus();
    };
    const onLeave = () => close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onLeave);
    window.addEventListener("popstate", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onLeave);
      window.removeEventListener("popstate", onLeave);
    };
  }, [lifted, close]);

  if (!lifted) return null;
  const { rect, actions } = lifted;

  return (
    <div className="focusStage" ref={stageRef} onClick={() => close()} onContextMenu={(e) => e.preventDefault()}>
      <div
        ref={copyRef}
        className="focusItem"
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
      />
      <div ref={menuRef} className="focusMenu" role="menu" onClick={(e) => e.stopPropagation()}>
        {actions.map(({ label, Icon, danger, run }) => (
          <button key={label} type="button" role="menuitem" className={danger ? "isDanger" : ""} onClick={() => close(run)}>
            {label}
            {Icon && <Icon sx={{ fontSize: 20 }} />}
          </button>
        ))}
      </div>
    </div>
  );
}
