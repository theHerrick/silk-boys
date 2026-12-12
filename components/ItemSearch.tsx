"use client";

import { useDeferredValue, useId, useState } from "react";
import useSWR from "swr";
import type { SearchItem } from "@/lib/umbral";
import { fetcher } from "@/lib/fetcher";

/** Type-ahead search over every item listed on the WoW Forever auction houses. */
export function ItemSearch({
  current,
  onPick,
}: {
  current: { id: number; name: string };
  onPick: (item: SearchItem) => void;
}) {
  const listId = useId();
  const [text, setText] = useState(current.name);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = useDeferredValue(text.trim());
  const shouldSearch = open && q.length >= 2 && q !== current.name;
  const { data, isLoading } = useSWR<{ items: SearchItem[] }>(
    shouldSearch ? `/api/search?q=${encodeURIComponent(q)}` : null,
    fetcher,
    { keepPreviousData: true },
  );
  const items = shouldSearch ? (data?.items ?? []) : [];

  const pick = (item: SearchItem) => {
    onPick(item);
    setText(item.name);
    setOpen(false);
  };

  return (
    <div className="search">
      <input
        type="search"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={items[active] ? `${listId}-${items[active].id}` : undefined}
        aria-label="Item you buy"
        placeholder="Search items, e.g. Mageweave Cloth"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={(e) => {
          e.target.select();
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setText(current.name);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, items.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && items[active]) {
            e.preventDefault();
            pick(items[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
            setText(current.name);
          }
        }}
      />
      {open && shouldSearch ? (
        <ul id={listId} role="listbox" className="search-list">
          {items.map((item, i) => (
            <li
              key={item.id}
              id={`${listId}-${item.id}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? "active" : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(item);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {item.name}
            </li>
          ))}
          {items.length === 0 ? (
            <li className="muted" role="presentation">
              {isLoading ? "Searching…" : "No listed item matches that name."}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
