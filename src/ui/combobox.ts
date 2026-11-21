import { DROPDOWN_OPEN_EVENT, escapeHtml, positionDropdownPanel } from './dropdown.js';

/**
 * Searchable combobox for the From/To stop pickers.
 *
 * The underlying <select> stays in the DOM (hidden) as the source of truth so
 * the rest of the app — and the existing change-event wiring — keeps working.
 * Opening the picker shows every stop on the corridor first, and typing filters
 * by stop name, Bengali name, or id.
 */

interface ComboboxController {
  /** Re-read the selected option's label into the visible input. */
  sync: () => void;
}

const CHECK_ICON =
  '<svg class="h-4 w-4 shrink-0 text-sky-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">' +
  '<path fill-rule="evenodd" d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42.003L3.29 9.29a1 1 0 1 1 1.42-1.408l4.037 4.006 6.543-6.592a1 1 0 0 1 1.414-.006Z" clip-rule="evenodd" />' +
  '</svg>';

export function initLocationSelect(
  select: HTMLSelectElement,
  input: HTMLInputElement,
  listbox: HTMLUListElement,
  toggleBtn?: HTMLButtonElement,
): ComboboxController {
  let open = false;
  let filtering = false;
  let activeIndex = -1;
  let currentOptions: HTMLOptionElement[] = [];

  const chevronEl = toggleBtn?.querySelector<SVGElement>('[data-dropdown-chevron]');

  const options = (): HTMLOptionElement[] => Array.from(select.options);

  const syncInput = (): void => {
    const option = select.options[select.selectedIndex];
    input.value = option?.textContent?.trim() ?? option?.value ?? '';
  };

  const setActive = (index: number): void => {
    activeIndex = index;
    const items = listbox.querySelectorAll<HTMLElement>('[role="option"]');
    let activeId = '';

    items.forEach((node, i) => {
      const isActive = i === activeIndex;
      node.classList.toggle('bg-slate-800/90', isActive);
      node.classList.toggle('text-white', isActive);
      if (isActive) {
        activeId = node.id;
        node.scrollIntoView?.({ block: 'nearest' });
      }
    });

    if (activeId) {
      input.setAttribute('aria-activedescendant', activeId);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const render = (): void => {
    const query = filtering ? input.value.trim().toLowerCase() : '';
    currentOptions = options().filter((option) => {
      if (!query) return true;
      const text = (option.textContent ?? '').toLowerCase();
      const hint = (option.dataset.hint ?? '').toLowerCase();
      return (
        text.includes(query) ||
        hint.includes(query) ||
        option.value.toLowerCase().includes(query)
      );
    });

    listbox.innerHTML =
      currentOptions.length > 0
        ? currentOptions
            .map((option, index) => {
              const selected = option.value === select.value;
              const label = escapeHtml(option.textContent?.trim() ?? option.value);
              const hint = option.dataset.hint ? escapeHtml(option.dataset.hint) : '';
              const optId = `${listbox.id}-opt-${index}`;

              return (
                `<li id="${optId}" role="option" data-index="${index}" data-value="${escapeHtml(option.value)}" ` +
                `aria-selected="${selected ? 'true' : 'false'}" ` +
                `class="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm transition-colors hover:bg-slate-800/80 ${
                  selected ? 'text-sky-300' : 'text-slate-200'
                }">` +
                `<span class="min-w-0 flex-1">` +
                `<span class="block truncate font-medium">${label}</span>` +
                (hint
                  ? `<span class="block truncate text-[11px] text-slate-400">${hint}</span>`
                  : '') +
                `</span>` +
                (selected ? CHECK_ICON : '<span class="h-4 w-4 shrink-0" aria-hidden="true"></span>') +
                `</li>`
              );
            })
            .join('')
        : `<li class="cursor-default px-3 py-2.5 text-xs text-slate-400">No stops match “${escapeHtml(input.value)}”</li>`;

    if (activeIndex >= currentOptions.length) {
      activeIndex = currentOptions.length - 1;
    }

    if (!filtering && activeIndex < 0 && currentOptions.length > 0) {
      const selectedIdx = currentOptions.findIndex((o) => o.value === select.value);
      activeIndex = selectedIdx >= 0 ? selectedIdx : -1;
    }

    setActive(activeIndex);
  };

  const openList = (startFiltering = false): void => {
    document.dispatchEvent(new CustomEvent(DROPDOWN_OPEN_EVENT, { detail: { source: input } }));
    open = true;
    filtering = startFiltering;
    activeIndex = -1;
    positionDropdownPanel(input, listbox);
    listbox.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
    chevronEl?.classList.add('rotate-180');
    render();
  };

  const closeList = (): void => {
    if (!open) return;
    open = false;
    filtering = false;
    activeIndex = -1;
    listbox.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    chevronEl?.classList.remove('rotate-180');
    // If the visitor typed a filter and clicked away without choosing, put the
    // visible input back on the actual selection.
    syncInput();
  };

  const choose = (value: string): void => {
    const changed = select.value !== value;
    select.value = value;
    syncInput();
    closeList();
    if (changed) {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  input.addEventListener('focus', () => {
    openList(false);
    input.select?.();
  });

  input.addEventListener('click', () => {
    if (!open) openList(false);
  });

  input.addEventListener('input', () => {
    if (!open) {
      openList(true);
    } else {
      filtering = true;
      activeIndex = -1;
      render();
    }
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openList(false);
        return;
      }
      if (currentOptions.length === 0) return;
      setActive((activeIndex + 1) % currentOptions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openList(false);
        return;
      }
      if (currentOptions.length === 0) return;
      setActive((activeIndex - 1 + currentOptions.length) % currentOptions.length);
    } else if (event.key === 'Home' && open && currentOptions.length > 0) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End' && open && currentOptions.length > 0) {
      event.preventDefault();
      setActive(currentOptions.length - 1);
    } else if (event.key === 'Enter') {
      const target =
        activeIndex >= 0
          ? currentOptions[activeIndex]
          : filtering && currentOptions.length === 1
            ? currentOptions[0]
            : undefined;
      if (open && target) {
        event.preventDefault();
        choose(target.value);
      }
    } else if (event.key === 'Escape') {
      closeList();
    } else if (event.key === 'Tab') {
      closeList();
    }
  });

  toggleBtn?.addEventListener('mousedown', (event) => {
    event.preventDefault();
    if (open) {
      closeList();
    } else {
      input.focus();
      openList(false);
    }
  });

  // `mousedown` + preventDefault keeps the input focused, so the dropdown can
  // commit the choice before the input's blur/focus logic runs.
  listbox.addEventListener('mousedown', (event) => {
    const target = (event.target as HTMLElement).closest('[role="option"]');
    if (!target) return;
    event.preventDefault();
    const value = target.getAttribute('data-value');
    if (value) choose(value);
  });

  document.addEventListener('click', (event) => {
    if (
      open &&
      event.target instanceof Node &&
      !input.contains(event.target) &&
      !listbox.contains(event.target) &&
      !toggleBtn?.contains(event.target)
    ) {
      closeList();
    }
  });

  document.addEventListener(DROPDOWN_OPEN_EVENT, (event) => {
    const detail = (event as CustomEvent<{ source: HTMLElement }>).detail;
    if (detail?.source !== input) {
      closeList();
    }
  });

  // Keep the visible input in sync when the hidden select is changed elsewhere
  // (for example by the corridor-change handler resetting the stop lists).
  select.addEventListener('change', () => {
    syncInput();
    closeList();
  });

  syncInput();

  return { sync: syncInput };
}
