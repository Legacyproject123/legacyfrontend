// What you can do with an item once it is lifted into focus (see FocusLift.jsx).
// A component can set its own actions with setFocusActions; the rest are worked out
// here from the buttons already on the item, so both always do the same thing.

const custom = new WeakMap();

export const setFocusActions = (element, getActions) => {
  if (element) custom.set(element, getActions);
};

// lift an item from code, for example from a "more" button
export const openFocus = (element) =>
  window.dispatchEvent(new CustomEvent("focus-lift", { detail: { element } }));

export const LIFTABLE =
  ".userPostFeed, .conversationItem, .messageBubble, .cartCard, .cart-Card, .pickTile, .shopProductCard";

const copy = (text) => navigator.clipboard?.writeText(text).catch(() => {});

export function getFocusActions(element) {
  const own = custom.get(element);
  if (own) return own();

  if (element.matches(".conversationItem")) {
    return [{ label: "Open chat", run: () => element.click() }];
  }
  if (element.matches(".messageBubble")) {
    const text = element.querySelector("p")?.innerText;
    return text ? [{ label: "Copy message", run: () => copy(text) }] : [];
  }

  const shop = element.querySelector(".cartOwnerCartPage > div:first-child");
  return [
    { label: "View product", run: () => element.click() },
    shop && { label: "Visit shop", run: () => shop.click() },
  ].filter(Boolean);
}

export { copy as copyText };
