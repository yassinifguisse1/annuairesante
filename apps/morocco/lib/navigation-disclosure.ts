function closeAndFocusSummary(disclosure: HTMLDetailsElement) {
  disclosure.open = false;
  disclosure.querySelector<HTMLElement>(":scope > summary")?.focus();
}

export function isSameWindowLinkClick(event: MouseEvent, container: HTMLElement) {
  if (
    event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
    event.shiftKey || event.altKey || !(event.target instanceof Element)
  ) return false;

  const link = event.target.closest<HTMLAnchorElement>("a[href]");
  if (!link || !container.contains(link) || link.hasAttribute("download")) return false;
  return !link.target || link.target.toLowerCase() === "_self";
}

export function attachNavigationDisclosure(node: HTMLDetailsElement | null) {
  if (!node) return;
  const disclosure = node;

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || !(event.target instanceof Element)) return;

    const innermost = event.target.closest<HTMLDetailsElement>("details[open]");
    if (!innermost || !disclosure.contains(innermost)) return;

    event.preventDefault();
    event.stopPropagation();
    closeAndFocusSummary(innermost);
  }

  function handleClick(event: MouseEvent) {
    if (disclosure.open && isSameWindowLinkClick(event, disclosure)) {
      closeAndFocusSummary(disclosure);
    }
  }

  disclosure.addEventListener("keydown", handleKeyDown);
  disclosure.addEventListener("click", handleClick);
  return () => {
    disclosure.removeEventListener("keydown", handleKeyDown);
    disclosure.removeEventListener("click", handleClick);
  };
}
