"""What a filter leaves and offers, on plain data."""


def narrow(entries, allow_lists, chosen, text_matches=None):
    """Return ``(results, options, counts, selected)`` for ``(key, {field: values})`` entries.

    A filter with an allow list offers exactly its values and counts none of
    them. A filter without one offers the values found in the results, each
    with the number of results it finds: ``counts`` has only these filters.
    """
    entries = list(entries)
    counted = [field for field, allow_list in allow_lists.items() if not allow_list]
    occurring = {field: set() for field in counted}
    for _key, values in entries:
        for field in counted:
            occurring[field] |= values[field]

    selected = {}
    for field, allow_list in allow_lists.items():
        offerable = set(allow_list) if allow_list else occurring[field]
        selected[field] = offerable & set(chosen.get(field, ()))
    # A selected value stays offered even when it finds nothing, so a visitor can deselect it.
    counts = {field: dict.fromkeys(selected[field], 0) for field in counted}

    results = []
    for key, values in entries:
        if text_matches is not None and key not in text_matches:
            continue
        misses = [
            field for field, picked in selected.items() if picked and not picked & values[field]
        ]
        if not misses:
            results.append(key)
        # Values of one filter widen and different filters narrow, so a filter
        # ignores its own selection when counting its values.
        for field in counted:
            if not misses or misses == [field]:
                for value in values[field]:
                    counts[field][value] = counts[field].get(value, 0) + 1

    options = {
        field: set(allow_list) if allow_list else set(counts[field])
        for field, allow_list in allow_lists.items()
    }
    return results, options, counts, selected


def ordered_options(titles, allow_list):
    """An allow list sets the order, otherwise alphabetical by title."""
    if allow_list:
        return [value for value in allow_list if value in titles]
    return sorted(titles, key=lambda value: titles[value].casefold())
