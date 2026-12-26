"""What a filter leaves and offers, on plain data."""

from derico.blicca.listingfilters.filtering import narrow
from derico.blicca.listingfilters.filtering import ordered_options


BASE = [
    ("news", {"Subject": {"plone", "python"}, "portal_type": {"News Item"}}),
    ("talk", {"Subject": {"plone"}, "portal_type": {"Event"}}),
    ("page", {"Subject": {"cooking"}, "portal_type": {"Document"}}),
    ("bare", {"Subject": set(), "portal_type": {"Document"}}),
]
NO_ALLOW_LISTS = {"Subject": [], "portal_type": []}


class TestResults:
    def test_no_selection_keeps_the_base_results_in_their_order(self):
        results, _options, _counts, _selected = narrow(BASE, NO_ALLOW_LISTS, {})
        assert results == ["news", "talk", "page", "bare"]

    def test_values_of_one_filter_widen_each_other(self):
        results, _options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"python", "cooking"}}
        )
        assert results == ["news", "page"]

    def test_different_filters_narrow_each_other(self):
        results, _options, _counts, _selected = narrow(
            BASE,
            NO_ALLOW_LISTS,
            {"Subject": {"plone"}, "portal_type": {"Event"}},
        )
        assert results == ["talk"]

    def test_text_matches_narrow_too(self):
        results, _options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"plone"}}, text_matches={"talk", "page"}
        )
        assert results == ["talk"]


class TestOptions:
    def test_options_come_from_the_base_results_only(self):
        _results, options, _counts, _selected = narrow(BASE, NO_ALLOW_LISTS, {})
        assert options["Subject"] == {"plone", "python", "cooking"}
        assert options["portal_type"] == {"News Item", "Event", "Document"}

    def test_a_filter_ignores_its_own_selection_for_its_options(self):
        _results, options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"cooking"}}
        )
        assert options["Subject"] == {"plone", "python", "cooking"}

    def test_other_filters_limit_a_filters_options(self):
        _results, options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"cooking"}}
        )
        assert options["portal_type"] == {"Document"}

    def test_a_value_that_finds_nothing_is_not_offered(self):
        _results, options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"portal_type": {"Event"}}
        )
        assert options["Subject"] == {"plone"}

    def test_text_matches_limit_every_filters_options(self):
        _results, options, _counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {}, text_matches={"page"}
        )
        assert options["Subject"] == {"cooking"}
        assert options["portal_type"] == {"Document"}

    def test_a_selected_value_stays_offered_to_be_deselected(self):
        _results, options, _counts, selected = narrow(
            BASE,
            NO_ALLOW_LISTS,
            {"Subject": {"cooking"}, "portal_type": {"Event"}},
        )
        assert selected["Subject"] == {"cooking"}
        assert "cooking" in options["Subject"]
        assert "Event" in options["portal_type"]


class TestAllowList:
    ALLOW_LISTS = {"Subject": ["plone", "gardening"], "portal_type": []}

    def test_every_allowed_value_is_offered_even_without_results(self):
        _results, options, _counts, _selected = narrow(BASE, self.ALLOW_LISTS, {})
        assert options["Subject"] == {"plone", "gardening"}

    def test_other_filters_and_the_text_leave_its_options_alone(self):
        _results, options, _counts, _selected = narrow(
            BASE, self.ALLOW_LISTS, {"portal_type": {"Document"}}, text_matches={"page"}
        )
        assert options["Subject"] == {"plone", "gardening"}

    def test_its_values_are_not_counted(self):
        _results, _options, counts, _selected = narrow(BASE, self.ALLOW_LISTS, {})
        assert "Subject" not in counts
        assert counts["portal_type"] == {"News Item": 1, "Event": 1, "Document": 2}

    def test_an_allowed_value_without_results_can_be_selected(self):
        results, _options, _counts, selected = narrow(
            BASE, self.ALLOW_LISTS, {"Subject": {"gardening"}}
        )
        assert selected["Subject"] == {"gardening"}
        assert results == []


class TestCounts:
    def test_each_value_counts_the_base_results_it_finds(self):
        _results, _options, counts, _selected = narrow(BASE, NO_ALLOW_LISTS, {})
        assert counts["Subject"] == {"plone": 2, "python": 1, "cooking": 1}

    def test_a_filter_ignores_its_own_selection_for_its_counts(self):
        _results, _options, counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"cooking"}}
        )
        assert counts["Subject"] == {"plone": 2, "python": 1, "cooking": 1}

    def test_other_filters_and_the_text_limit_the_counts(self):
        _results, _options, counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"portal_type": {"News Item", "Event"}}, text_matches={"news"}
        )
        assert counts["Subject"] == {"plone": 1, "python": 1}

    def test_a_selected_value_that_finds_nothing_counts_zero(self):
        _results, _options, counts, _selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"cooking"}, "portal_type": {"Event"}}
        )
        assert counts["Subject"]["cooking"] == 0


class TestSelections:
    def test_a_value_outside_the_base_results_is_ignored(self):
        results, _options, _counts, selected = narrow(
            BASE, NO_ALLOW_LISTS, {"Subject": {"crafted"}}
        )
        assert results == ["news", "talk", "page", "bare"]
        assert selected["Subject"] == set()

    def test_a_value_outside_the_allow_list_is_ignored(self):
        allow_lists = {"Subject": ["plone"], "portal_type": []}
        results, _options, _counts, selected = narrow(BASE, allow_lists, {"Subject": {"cooking"}})
        assert results == ["news", "talk", "page", "bare"]
        assert selected["Subject"] == set()

    def test_a_field_that_is_no_filter_is_ignored(self):
        results, _options, _counts, selected = narrow(BASE, NO_ALLOW_LISTS, {"Creator": {"admin"}})
        assert results == ["news", "talk", "page", "bare"]
        assert "Creator" not in selected


class TestOrder:
    def test_alphabetical_by_title_ignoring_case_without_an_allow_list(self):
        titles = {"a": "Zebra", "b": "apple", "c": "Mango"}
        assert ordered_options(titles, []) == ["b", "c", "a"]

    def test_an_allow_list_sets_the_order(self):
        assert ordered_options({"a": "A", "b": "B"}, ["b", "gone", "a"]) == ["b", "a"]
