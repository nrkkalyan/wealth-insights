package com.omega.insights.chat;

import com.omega.insights.builder.BuilderOptions;
import com.omega.insights.builder.WidgetSpec;
import com.omega.insights.widget.WidgetDefinition;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The built-in way to understand a question, without any AI: it looks for the words of the widget builder's
 * options (sources, fields, aggregates and the values of dimensions) and of the widget titles.
 *
 * <p>A question that reads like an existing widget's title gets that widget. Otherwise the matcher writes a
 * {@link WidgetSpec}: the source the question names, an aggregate (count, total, average, ...), a measure, a grouping
 * ("by segment"), months ("per month", "trend"), a filter (a dimension value such as "HNW") and a visual. The spec
 * is only a suggestion: the widget builder checks it, and writes the SQL, before anything runs.
 */
class ChatMatcher {

    /** What a question matched: an existing widget, or a spec written for it. */
    record Match(String widgetId, WidgetSpec spec) {}

    /** Words that say nothing about which widget is meant, in their normalized (singular) form. */
    private static final Set<String> STOPWORDS = Set.of(
            "a", "an", "the", "of", "for", "in", "on", "by", "per", "me", "show", "give", "what", "is", "are", "was",
            "were", "how", "many", "much", "our", "my", "all", "list", "display", "please", "with", "and", "to",
            "from", "which", "who", "tell", "about", "there", "have", "has", "do", "does", "i", "we", "see", "can",
            "you", "total", "number", "chart", "graph", "table", "pie", "donut", "bar", "line", "over", "time",
            "it", "that", "this", "where", "each", "every", "get", "find", "want", "need", "would", "like", "us")
            .stream().map(ChatMatcher::singular).collect(java.util.stream.Collectors.toUnmodifiableSet());

    private static final Map<String, List<String>> SOURCE_WORDS = Map.of(
            "customers", List.of("customer", "client"),
            "accounts", List.of("account"),
            "portfolios", List.of("portfolio"),
            "holdings", List.of("holding"),
            "instruments", List.of("instrument", "security", "stock"));

    /** More ways to say a field, besides its label. */
    private static final Map<String, List<String>> FIELD_WORDS = Map.ofEntries(
            Map.entry("aum", List.of("asset under management")),
            Map.entry("market_value", List.of("value", "mv")),
            Map.entry("unrealized_pnl", List.of("pnl", "unrealized", "gain", "profit")),
            Map.entry("relationship_manager", List.of("rm", "advisor", "adviser", "manager")),
            Map.entry("risk_profile", List.of("risk")),
            Map.entry("account_type", List.of("type")),
            Map.entry("asset_class", List.of("asset", "allocation")),
            Map.entry("onboarded_date", List.of("onboarded", "onboarding")),
            Map.entry("opened_date", List.of("opened")),
            Map.entry("day_change_pct", List.of("day change", "change")),
            Map.entry("holders", List.of("holder")),
            Map.entry("exposure", List.of("exposure")));

    private static final Pattern TOP_N = Pattern.compile(
            " (top|bottom|first|largest|biggest|highest|lowest|smallest) (\\d{1,3}) ");
    private static final Pattern NUMBER = Pattern.compile(" (\\d+) ");

    private final BuilderOptions options;
    private final List<WidgetDefinition> widgets;
    private final BiFunction<String, String, List<String>> values;
    private final Map<String, List<String>> valueCache = new HashMap<>();

    /**
     * @param widgets the enabled widgets
     * @param values  the values a dimension of a source takes: (source code, field name) to values
     */
    ChatMatcher(BuilderOptions options, List<WidgetDefinition> widgets,
                BiFunction<String, String, List<String>> values) {
        this.options = options;
        this.widgets = widgets;
        this.values = values;
    }

    Optional<Match> match(String question) {
        String q = normalize(question);
        Scored widget = bestWidget(q);
        WidgetSpec spec = spec(q);
        boolean filtered = spec != null && spec.filterField() != null;

        if (widget != null && widget.score() >= 0.99) return Optional.of(new Match(widget.id(), null));
        if (filtered) return Optional.of(new Match(null, spec));
        if (widget != null && widget.score() >= 0.6) return Optional.of(new Match(widget.id(), null));
        if (spec != null) return Optional.of(new Match(null, spec));
        if (widget != null && widget.score() >= 0.4) return Optional.of(new Match(widget.id(), null));
        return Optional.empty();
    }

    // ---------- existing widgets ----------

    private record Scored(String id, double score) {}

    /** The widget whose title reads most like the question: how much of the question, and of the title, match. */
    private Scored bestWidget(String q) {
        Set<String> asked = contentWords(q);
        if (asked.isEmpty()) return null;
        Set<String> askedNumbers = numbers(q);
        Scored best = null;
        for (WidgetDefinition w : widgets) {
            String title = normalize(w.title());
            Set<String> words = contentWords(title);
            if (words.isEmpty()) continue;
            long common = words.stream().filter(asked::contains).count();
            if (common == 0) continue;
            double ofQuestion = (double) common / asked.size();
            double ofTitle = (double) common / words.size();
            double score = ofQuestion * (0.5 + 0.5 * ofTitle);
            // "top 5" is not the "Top 10" widget.
            if (!askedNumbers.isEmpty() && !askedNumbers.equals(numbers(title))) score *= 0.5;
            if (best == null || score > best.score()) best = new Scored(w.id(), score);
        }
        return best;
    }

    private static Set<String> contentWords(String normalized) {
        Set<String> words = new LinkedHashSet<>();
        for (String w : normalized.trim().split(" ")) {
            if (!w.isEmpty() && !STOPWORDS.contains(w) && !w.chars().allMatch(Character::isDigit)) words.add(w);
        }
        return words;
    }

    private static Set<String> numbers(String normalized) {
        Set<String> found = new LinkedHashSet<>();
        Matcher m = NUMBER.matcher(normalized);
        int from = 0;
        while (m.find(from)) {
            found.add(m.group(1));
            from = m.end() - 1;
        }
        return found;
    }

    // ---------- writing a spec ----------

    /** Where a field, or a value of one, was found in the question. */
    private record Hit(BuilderOptions.Field field, String value, int start, int end) {
        boolean inside(Hit other) {
            return other != this && other.start <= start && end <= other.end && other.end - other.start > end - start;
        }
    }

    private WidgetSpec spec(String q) {
        BuilderOptions.Source source = source(q);
        if (source == null) return null;

        List<Hit> fieldHits = fieldHits(q, source);
        Hit filter = valueHits(q, source).stream().max(Comparator.comparingInt(h -> h.end() - h.start()))
                .orElse(null);
        // A field named inside a value ("Fixed Income") is the value, not the field.
        if (filter != null) {
            Hit f = filter;
            fieldHits.removeIf(h -> h.start() >= f.start() && h.end() <= f.end());
        }

        BuilderOptions.Field group = group(q, fieldHits);
        if (group != null && filter != null && group.name().equals(filter.field().name())) filter = null;

        BuilderOptions.Field date = null;
        if (group == null && hasAny(q, " trend ", " over time ", " monthly ", " per month ", " by month ",
                " each month ", " month by month ", " every month ")) {
            date = fieldHits.stream().map(Hit::field).filter(f -> "date".equals(f.role())).findFirst()
                    .orElseGet(() -> firstOfRole(source, "date"));
        }

        Matcher topN = TOP_N.matcher(q);
        Integer limit = topN.find() ? Integer.valueOf(topN.group(2)) : null;
        boolean ascending = hasAny(q, " bottom ", " lowest ", " smallest ", " least ", " worst ");
        boolean table = group == null && date == null && (limit != null
                || hasAny(q, " top ", " bottom ", " list ", " which ", " who ", " detail ", " record ", " show all ",
                        " table "));

        BuilderOptions.Field measure = fieldHits.stream().map(Hit::field).filter(f -> "measure".equals(f.role()))
                .filter(f -> !isSourceNoun(f.label()))
                .max(Comparator.comparingInt(f -> f.label().length())).orElse(null);

        Map<String, Object> filterPart = filter == null ? Map.of()
                : Map.of("field", filter.field().name(), "value", filter.value());

        if (table) {
            BuilderOptions.Field sort = measure != null ? measure : defaultMeasure(source);
            return new WidgetSpec(source.code(), "table", null, null, null, null,
                    (String) filterPart.get("field"), (String) filterPart.get("value"),
                    tableColumns(source, sort), sort == null ? null : sort.name(), !ascending,
                    limit == null ? 10 : limit);
        }

        String aggregate;
        if (hasAny(q, " average ", " avg ", " mean ")) aggregate = "avg";
        else if (hasAny(q, " minimum ", " min ", " smallest ", " lowest ")) aggregate = "min";
        else if (hasAny(q, " maximum ", " max ", " largest ", " biggest ", " highest ")) aggregate = "max";
        else if (hasAny(q, " how many ", " number of ", " count ")) aggregate = "count";
        else aggregate = measure != null ? "sum" : "count";
        if (!"count".equals(aggregate) && measure == null) {
            if ("sum".equals(aggregate)) aggregate = "count";
            else measure = defaultMeasure(source);
        }
        if (!hasAggregate(aggregate)) return null;
        String measureField = "count".equals(aggregate) || measure == null ? null : measure.name();

        String visual;
        if (date != null) visual = "line";
        else if (group == null) visual = "kpi";
        else visual = categoryVisual(q, "count".equals(aggregate) || ("sum".equals(aggregate)
                && (measure.format() == null || !measure.format().startsWith("signed"))));

        return new WidgetSpec(source.code(), visual, aggregate, measureField,
                group == null ? null : group.name(), date == null ? null : date.name(),
                (String) filterPart.get("field"), (String) filterPart.get("value"), null, null, null,
                group != null ? limit : null);
    }

    /** The source the question is about: named outright, or the one most of its fields and values belong to. */
    private BuilderOptions.Source source(String q) {
        BuilderOptions.Source best = null;
        int bestScore = 0;
        for (BuilderOptions.Source s : options.sources()) {
            int score = 0;
            for (String noun : sourceNouns(s)) {
                if (q.contains(" " + noun + " ")) score += 5;
            }
            score += 2 * fieldHits(q, s).size();
            if (!valueHits(q, s).isEmpty()) score += 3;
            if (score > bestScore) {
                best = s;
                bestScore = score;
            }
        }
        return best;
    }

    private Set<String> sourceNouns(BuilderOptions.Source s) {
        Set<String> nouns = new LinkedHashSet<>(SOURCE_WORDS.getOrDefault(s.code(), List.of()));
        nouns.add(normalize(s.label()).trim());
        return nouns;
    }

    private boolean isSourceNoun(String label) {
        String l = normalize(label).trim();
        return options.sources().stream().anyMatch(s -> sourceNouns(s).contains(l));
    }

    /** The fields of the source the question names, longest phrase first, without those inside a longer one. */
    private List<Hit> fieldHits(String q, BuilderOptions.Source source) {
        List<Hit> hits = new ArrayList<>();
        for (BuilderOptions.Field f : source.fields()) {
            List<String> phrases = new ArrayList<>(FIELD_WORDS.getOrDefault(f.name(), List.of()));
            phrases.add(f.label());
            for (String phrase : phrases) {
                String p = normalize(phrase).trim();
                int at = p.isEmpty() ? -1 : q.indexOf(" " + p + " ");
                if (at >= 0) hits.add(new Hit(f, null, at, at + p.length() + 2));
            }
        }
        List<Hit> kept = new ArrayList<>(hits.stream().filter(h -> hits.stream().noneMatch(h::inside)).toList());
        // One hit per field.
        Set<String> seen = new java.util.HashSet<>();
        kept.removeIf(h -> !seen.add(h.field().name()));
        return kept;
    }

    /** Values of the source's dimensions that the question names ("HNW", "Equity"). */
    private List<Hit> valueHits(String q, BuilderOptions.Source source) {
        List<Hit> hits = new ArrayList<>();
        for (BuilderOptions.Field f : source.fields()) {
            if (!"dimension".equals(f.role())) continue;
            List<String> vs = valueCache.computeIfAbsent(source.code() + "." + f.name(),
                    k -> values.apply(source.code(), f.name()));
            for (String v : vs) {
                String p = normalize(v).trim();
                if (p.length() < 2) continue;
                int at = q.indexOf(" " + p + " ");
                if (at >= 0) hits.add(new Hit(f, v, at, at + p.length() + 2));
            }
        }
        return hits;
    }

    /** The dimension to group by: the one named after "by", "per" or "across", or in a "breakdown" question. */
    private static BuilderOptions.Field group(String q, List<Hit> hits) {
        int after = -1;
        for (String word : List.of(" by ", " per ", " across ", " for each ")) {
            int at = q.indexOf(word);
            if (at >= 0 && (after < 0 || at < after)) after = at;
        }
        final int from = after;
        Optional<BuilderOptions.Field> named = hits.stream()
                .filter(h -> "dimension".equals(h.field().role()) && from >= 0 && h.start() >= from)
                .min(Comparator.comparingInt(Hit::start)).map(Hit::field);
        if (named.isPresent()) return named.get();
        if (hasAny(q, " breakdown ", " split ", " distribution ", " allocation ", " mix ", " share ")) {
            return hits.stream().filter(h -> "dimension".equals(h.field().role()))
                    .min(Comparator.comparingInt(Hit::start)).map(Hit::field).orElse(null);
        }
        return null;
    }

    private String categoryVisual(String q, boolean additive) {
        String visual = "bar";
        if (q.contains(" horizontal ")) visual = "hbar";
        if (additive) {
            if (q.contains(" pie ")) visual = "pie";
            else if (q.contains(" treemap ")) visual = "treemap";
            else if (hasAny(q, " donut ", " breakdown ", " split ", " distribution ", " allocation ", " mix ",
                    " share ")) visual = "donut";
        }
        final String chosen = visual;
        return options.visuals().stream().anyMatch(v -> v.code().equals(chosen)) ? chosen : "bar";
    }

    /** A table's columns: the record's name and dimensions, then the measure it is sorted by, then other measures. */
    private static List<String> tableColumns(BuilderOptions.Source source, BuilderOptions.Field sort) {
        List<String> columns = new ArrayList<>();
        for (BuilderOptions.Field f : source.fields()) {
            if (!"measure".equals(f.role()) && !f.name().endsWith("_id") && columns.size() < 4) columns.add(f.name());
        }
        if (sort != null) columns.add(sort.name());
        for (BuilderOptions.Field f : source.fields()) {
            if ("measure".equals(f.role()) && !columns.contains(f.name()) && columns.size() < 6) columns.add(f.name());
        }
        return columns;
    }

    /** The measure to use when the question names none: the first amount, else the first measure. */
    private static BuilderOptions.Field defaultMeasure(BuilderOptions.Source source) {
        return source.fields().stream()
                .filter(f -> "measure".equals(f.role()) && f.format() != null && f.format().contains("urrency"))
                .findFirst().orElseGet(() -> firstOfRole(source, "measure"));
    }

    private static BuilderOptions.Field firstOfRole(BuilderOptions.Source source, String role) {
        return source.fields().stream().filter(f -> role.equals(f.role())).findFirst().orElse(null);
    }

    private boolean hasAggregate(String code) {
        return options.aggregates().stream().anyMatch(a -> a.code().equals(code));
    }

    // ---------- describing a spec ----------

    /** A title for a spec, such as "Total AUM by segment · HNW". */
    static String title(WidgetSpec spec, BuilderOptions options) {
        BuilderOptions.Source source = options.sources().stream().filter(s -> s.code().equals(spec.source()))
                .findFirst().orElse(null);
        if (source == null) return "Result";
        String records = source.label().toLowerCase(Locale.ROOT);
        StringBuilder t = new StringBuilder();
        if ("table".equals(spec.visual())) {
            boolean desc = spec.sortDesc() == null || spec.sortDesc();
            if (spec.limit() != null) t.append(desc ? "Top " : "Bottom ").append(spec.limit()).append(' ');
            t.append(records);
            if (spec.sortField() != null) {
                t.append(" by ").append(label(source, spec.sortField()).toLowerCase(Locale.ROOT));
            }
        } else {
            String measure = label(source, spec.measureField());
            t.append(switch (spec.aggregate() == null ? "count" : spec.aggregate()) {
                case "sum" -> "Total " + measure;
                case "avg" -> "Average " + measure;
                case "min" -> "Smallest " + measure;
                case "max" -> "Largest " + measure;
                default -> "Number of " + records;
            });
            if (spec.groupField() != null) t.append(" by ").append(label(source, spec.groupField()).toLowerCase(Locale.ROOT));
            if (spec.dateField() != null) {
                t.append(" by month (").append(label(source, spec.dateField()).toLowerCase(Locale.ROOT)).append(')');
            }
            if (spec.groupField() != null && spec.limit() != null) t.append(", top ").append(spec.limit());
        }
        if (spec.filterValue() != null) t.append(" · ").append(spec.filterValue());
        String title = Character.toUpperCase(t.charAt(0)) + t.substring(1);
        return title.length() > 100 ? title.substring(0, 99) + "…" : title;
    }

    /** One sentence on how a spec was read, such as "From customers: total AUM, grouped by segment, where ...". */
    static String explain(WidgetSpec spec, BuilderOptions options) {
        BuilderOptions.Source source = options.sources().stream().filter(s -> s.code().equals(spec.source()))
                .findFirst().orElse(null);
        if (source == null) return "";
        List<String> parts = new ArrayList<>();
        if (spec.groupField() != null) parts.add("grouped by " + label(source, spec.groupField()).toLowerCase(Locale.ROOT));
        if (spec.dateField() != null) parts.add("per month of " + label(source, spec.dateField()).toLowerCase(Locale.ROOT));
        if (spec.filterField() != null) {
            parts.add("where " + label(source, spec.filterField()).toLowerCase(Locale.ROOT) + " is " + spec.filterValue());
        }
        return "I built it from the " + source.label().toLowerCase(Locale.ROOT) + " data"
                + (parts.isEmpty() ? "" : ", " + String.join(", ", parts)) + ".";
    }

    private static String label(BuilderOptions.Source source, String field) {
        if (field == null) return "";
        return source.fields().stream().filter(f -> f.name().equals(field)).map(BuilderOptions.Field::label)
                .findFirst().orElse(field);
    }

    // ---------- text ----------

    /** Lower case words, singular, separated and surrounded by single spaces: " top 5 customer by aum ". */
    static String normalize(String text) {
        String t = text.toLowerCase(Locale.ROOT).replace("p&l", "pnl").replace("p & l", "pnl");
        StringBuilder b = new StringBuilder(" ");
        for (String w : t.split("[^a-z0-9]+")) {
            if (!w.isEmpty()) b.append(singular(w)).append(' ');
        }
        return b.toString();
    }

    private static String singular(String w) {
        if (w.length() > 4 && w.endsWith("ies")) return w.substring(0, w.length() - 3) + "y";
        if (w.length() > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.substring(0, w.length() - 1);
        return w;
    }

    private static boolean hasAny(String q, String... phrases) {
        for (String p : phrases) {
            if (q.contains(p)) return true;
        }
        return false;
    }
}
