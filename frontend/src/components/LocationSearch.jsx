import { useId, useRef, useState } from "react";
import "./LocationSearch.css";

export default function LocationSearch({
    value,
    onChange,
    onSearch,
    searching,
    locations
}) {
    const id = useId();
    const form = useRef(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const query = value.trim();
    const suggestions = [...new Set(locations.filter(Boolean))]
        .filter(
            (name) =>
                !query ||
                name.toLowerCase().includes(query.toLowerCase())
        )
        .slice(0, 6);
    const options = [
        ...suggestions.map((name) => ({
            label: name,
            query: name
        })),
        ...(query.length >= 2
            ? [{ label: `Search for “${query}”`, query }]
            : [])
    ];
    const choose = (term) => {
        onChange(term);
        setOpen(false);
        setActive(-1);
        onSearch(term);
    };
    return (
        <form
            ref={form}
            className="map-location-search"
            onBlur={(event) => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget
                    )
                )
                    setOpen(false);
            }}
            onSubmit={(event) => {
                event.preventDefault();
                choose(
                    open && active >= 0
                        ? options[active].query
                        : value
                );
            }}>
            <label className="map-search-label" htmlFor={id}>
                Search a location
            </label>
            <div className="map-location-input-row">
                <input
                    id={id}
                    type="text"
                    inputMode="search"
                    autoComplete="off"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={open && options.length > 0}
                    aria-controls={`${id}-results`}
                    aria-activedescendant={
                        open && active >= 0
                            ? `${id}-${active}`
                            : undefined
                    }
                    placeholder="Building, city, or address"
                    minLength={2}
                    maxLength={200}
                    value={value}
                    onFocus={() => setOpen(true)}
                    onChange={(event) => {
                        onChange(event.target.value);
                        setActive(-1);
                        setOpen(true);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            event.preventDefault();
                            setOpen(false);
                            setActive(-1);
                        }
                        if (
                            options.length &&
                            (event.key === "ArrowDown" ||
                                event.key === "ArrowUp")
                        ) {
                            event.preventDefault();
                            setOpen(true);
                            setActive((index) =>
                                event.key === "ArrowDown"
                                    ? (index + 1) %
                                      options.length
                                    : index <= 0
                                      ? options.length - 1
                                      : index - 1
                            );
                        }
                    }}
                />
                <button type="submit" disabled={searching}>
                    {searching ? "Searching…" : "Search"}
                </button>
            </div>
            {open && options.length > 0 && (
                <div
                    id={`${id}-results`}
                    className="map-location-suggestions"
                    role="listbox"
                    aria-label="Location suggestions">
                    {options.map((option, index) => (
                        <button
                            type="button"
                            role="option"
                            id={`${id}-${index}`}
                            key={`${option.query}-${index}`}
                            aria-selected={active === index}
                            onPointerDown={(event) =>
                                event.preventDefault()
                            }
                            onClick={() =>
                                choose(option.query)
                            }>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true">
                                <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                                <circle
                                    cx="12"
                                    cy="10"
                                    r="2.5"
                                />
                            </svg>
                            <span>{option.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </form>
    );
}
