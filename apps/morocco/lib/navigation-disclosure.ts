function closeAndFocusSummary(disclosure: HTMLDetailsElement) {
  disclosure.open = false;
  disclosure.querySelector<HTMLElement>(":scope > summary")?.focus();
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
    if (
      event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || !(event.target instanceof Element) || !disclosure.open
    ) return;

    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link || !disclosure.contains(link) || link.hasAttribute("download")) return;
    if (link.target && link.target.toLowerCase() !== "_self") return;

    closeAndFocusSummary(disclosure);
  }

  disclosure.addEventListener("keydown", handleKeyDown);
  disclosure.addEventListener("click", handleClick);
  return () => {
    disclosure.removeEventListener("keydown", handleKeyDown);
    disclosure.removeEventListener("click", handleClick);
  };
}
