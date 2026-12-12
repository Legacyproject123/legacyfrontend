// Small reactions that apply across the whole app, from one set of listeners:
// photos and panels tilt towards the pointer, and a like sends up a few hearts.

const TILTS = ".ImgOrVideo, .goodsImage, .pickImage, .shopProductImg, .productDetailImage, .walletBanner, .walletBalanceCard, .leaderboardPodium";
const MAX_TILT = 5; // degrees

function startTilt() {
  let current = null;
  let frame = 0;

  const release = () => {
    current?.style.removeProperty("--tilt-x");
    current?.style.removeProperty("--tilt-y");
    current?.classList.remove("isTilting");
    current = null;
  };

  const onMove = (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const target = e.target.closest?.(TILTS) ?? null;
      if (target !== current) release();
      if (!target) return;
      current = target;
      const box = target.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width;
      const y = (e.clientY - box.top) / box.height;
      // wide panels only need a hint of it
      const amount = MAX_TILT * Math.min(1, 420 / box.width);
      target.style.setProperty("--tilt-x", `${(0.5 - y) * 2 * amount}deg`);
      target.style.setProperty("--tilt-y", `${(x - 0.5) * 2 * amount}deg`);
      target.style.setProperty("--glare-x", `${x * 100}%`);
      target.style.setProperty("--glare-y", `${y * 100}%`);
      target.classList.add("isTilting");
    });
  };

  document.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", release);
  return () => {
    cancelAnimationFrame(frame);
    release();
    document.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", release);
  };
}

const HEART = "M12 21s-7.5-4.9-9.6-9.2C.9 8.500 2.700 5 6.200 5c2.200 0 3.700 1.200 4.800 2.800h2C14.100 6.200 15.600 5 17.800 5c3.500 0 5.300 3.500 3.800 6.800C19.500 16.100 12 21 12 21z";

function drawHeart(size) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", HEART);
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  return svg;
}

function sendHearts(button) {
  const box = button.querySelector("svg")?.getBoundingClientRect();
  if (!box) return;

  for (let i = 0; i < 9; i++) {
    const heart = document.createElement("span");
    const size = 9 + Math.random() * 13;
    heart.className = "flyingHeart";
    heart.append(drawHeart(size));
    heart.style.left = `${box.left + box.width / 2 - size / 2}px`;
    heart.style.top = `${box.top + box.height / 2 - size / 2}px`;
    document.body.append(heart);

    // thrown up and out, then slowing as it floats away
    const side = (Math.random() - 0.5) * 2;
    const rise = 60 + Math.random() * 90;
    const turn = side * 40;
    heart.animate(
      [
        { transform: "translate(0, 0) scale(0.2)", opacity: 1 },
        { transform: `translate(${side * 34}px, ${-rise * 0.6}px) scale(1) rotate(${turn}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${side * 46 + 10}px, ${-rise}px) scale(0.75) rotate(${-turn * 0.4}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 600, delay: i * 18, easing: "cubic-bezier(0.15, 0.7, 0.3, 1)", fill: "backwards" },
    ).finished.finally(() => heart.remove());
  }
}

function startHearts() {
  const onClick = (e) => {
    const button = e.target.closest?.('.postAction[aria-label="Like"]');
    if (button?.getAttribute("aria-pressed") === "false") sendHearts(button);
  };
  // capture: runs before React flips the button to "liked"
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}

export function startLiveTouches() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const stopHearts = startHearts();
  const stopTilt = window.matchMedia("(hover: hover)").matches ? startTilt() : () => {};
  return () => { stopHearts(); stopTilt(); };
}
