/**
 * Custom accessible select dropdown component.
 *
 * Replaces native OS <select> popups with a styled trigger button and
 * keyboard-navigable listbox, while keeping a hidden <select> synced as the
 * DOM source of truth for change events and tests.
 */

export interface CustomSelectController {
  /** Re-read options and selected label/hint from the underlying <select>. */
  sync: () => void;
}

export const DROPDOWN_OPEN_EVENT = 'roadtracker:dropdown-open';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const CHECK_ICON =
  '<svg class="h-4 w-4 shrink-0 text-sky-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">' +
  '<path fill-rule="evenodd" d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.3a1 1 0 0 1-1.42.003L3.29 9.29a1 1 0 1 1 1.42-1.408l4.037 4.006 6.543-6.592a1 1 0 0 1 1.414-.006Z" clip-rule="evenodd" />' +
  '</svg>';

/** Position a dropdown panel below or above its trigger based on viewport space. */
export function positionDropdownPanel(
  trigger: HTMLElement,
  panel: HTMLElement,
  minSpaceBelow = 220,
): void {
  const rect = trigger.getBoundingClientRect();
  const viewportH = window.innerHeight || 768;
  const spaceBelow = viewportH - rect.bottom;
  const spaceAbove = rect.top;
  const flipUp = rect.height > 0 && spaceBelow < minSpaceBelow && spaceAbove > spaceBelow;

  panel.classList.toggle('bottom-full', flipUp);
  panel.classList.toggle('mb-1.5', flipUp);
  panel.classList.toggle('top-full', !flipUp);
  panel.classList.toggle('mt-1.5', !flipUp);
}

export function initCustomSelect(
  select: HTMLSelectElement,
  trigger: HTMLButtonElement,
  listbox: HTMLUListElement,
): CustomSelectController {
  let open = false;
  let activeIndex = -1;
  let typeBuffer = '';
  let typeTimer: ReturnType<typeof setTimeout> | undefined;

  const options = (): HTMLOptionElement[] => Array.from(select.options);

  const labelSpan = trigger.querySelector<HTMLElement>('[data-dropdown-label]');
  const badgeSpan = trigger.querySelector<HTMLElement>('[data-dropdown-badge]');
  const chevronEl = trigger.querySelector<SVGElement>('[data-dropdown-chevron]');

  const syncTrigger = (): void => {
    const selected = select.options[select.selectedIndex] ?? select.options[0];
    const text = selected?.textContent?.trim() ?? selected?.value ?? '';
    const badge = selected?.dataset.badge ?? '';

    if (labelSpan) {
      labelSpan.textContent = text;
    } else {
      trigger.textContent = text;
    }

    if (badgeSpan) {
      badgeSpan.textContent = badge;
      badgeSpan.classList.toggle('hidden', badge.length === 0);
    }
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
      trigger.setAttribute('aria-activedescendant', activeId);
    } else {
      trigger.removeAttribute('aria-activedescendant');
    }
  };

  const renderOptions = (): void => {
    const opts = options();
    const selectedIdx = opts.findIndex((o) => o.value === select.value);

    listbox.innerHTML = opts
      .map((option, index) => {
        const selected = option.value === select.value;
        const label = escapeHtml(option.textContent?.trim() ?? option.value);
        const hint = option.dataset.hint ? escapeHtml(option.dataset.hint) : '';
        const badge = option.dataset.badge ? escapeHtml(option.dataset.badge) : '';
        const optId = `${listbox.id}-opt-${index}`;

        return (
          `<li id="${optId}" role="option" data-index="${index}" data-value="${escapeHtml(option.value)}" ` +
          `aria-selected="${selected ? 'true' : 'false'}" ` +
          `class="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-slate-800/80 ${
            selected ? 'text-sky-300' : 'text-slate-200'
          }">` +
          `<span class="min-w-0 flex-1">` +
          `<span class="flex items-center gap-2">` +
          `<span class="truncate font-medium">${label}</span>` +
          (badge
            ? `<span class="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-slate-700/80">${badge}</span>`
            : '') +
          `</span>` +
          (hint
            ? `<span class="mt-0.5 block truncate text-[11px] text-slate-400">${hint}</span>`
            : '') +
          `</span>` +
          (selected ? CHECK_ICON : '<span class="h-4 w-4 shrink-0" aria-hidden="true"></span>') +
          `</li>`
        );
      })
      .join('');

    setActive(selectedIdx >= 0 ? selectedIdx : opts.length > 0 ? 0 : -1);
  };

  const openList = (): void => {
    if (open) return;
    document.dispatchEvent(new CustomEvent(DROPDOWN_OPEN_EVENT, { detail: { source: trigger } }));
    open = true;
    positionDropdownPanel(trigger, listbox);
    listbox.classList.remove('hidden');
    trigger.setAttribute('aria-expanded', 'true');
    chevronEl?.classList.add('rotate-180');
    renderOptions();
  };

  const closeList = (): void => {
    if (!open) return;
    open = false;
    activeIndex = -1;
    listbox.classList.add('hidden');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    chevronEl?.classList.remove('rotate-180');
  };

  const choose = (value: string): void => {
    const changed = select.value !== value;
    select.value = value;
    syncTrigger();
    closeList();
    trigger.focus();
    if (changed) {
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  trigger.addEventListener('click', () => {
    if (open) {
      closeList();
    } else {
      openList();
    }
  });

  trigger.addEventListener('keydown', (event) => {
    const opts = options();
    if (opts.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        openList();
      } else {
        setActive((activeIndex + 1) % opts.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openList();
      } else {
        setActive((activeIndex - 1 + opts.length) % opts.length);
      }
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      setActive(opts.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) {
        openList();
      } else if (activeIndex >= 0 && opts[activeIndex]) {
        choose(opts[activeIndex]!.value);
      } else {
        closeList();
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeList();
    } else if (event.key === 'Tab') {
      closeList();
    } else if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      clearTimeout(typeTimer);
      typeBuffer += event.key.toLowerCase();
      typeTimer = setTimeout(() => {
        typeBuffer = '';
      }, 600);

      const start = open ? Math.max(0, activeIndex) : 0;
      const ordered = [...opts.slice(start), ...opts.slice(0, start)];
      const match = ordered.find((o) =>
        (o.textContent ?? '').trim().toLowerCase().startsWith(typeBuffer),
      );
      if (match) {
        const idx = opts.indexOf(match);
        if (open) {
          setActive(idx);
        } else {
          choose(match.value);
        }
      }
    }
  });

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
      !trigger.contains(event.target) &&
      !listbox.contains(event.target)
    ) {
      closeList();
    }
  });

  document.addEventListener(DROPDOWN_OPEN_EVENT, (event) => {
    const detail = (event as CustomEvent<{ source: HTMLElement }>).detail;
    if (detail?.source !== trigger) {
      closeList();
    }
  });

  select.addEventListener('change', () => {
    syncTrigger();
    closeList();
  });

  syncTrigger();

  return { sync: syncTrigger };
}
