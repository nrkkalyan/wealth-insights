package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * The tests run on H2 (in its MSSQLServer mode), which accepts some SQL that SQL Server refuses. This test reads all
 * SQL instead (the changesets, the queries stored inside them, and the SQL in the Java code) and fails on what SQL
 * Server would refuse or get wrong, naming file, line and what to write instead (AGENTS.md, "SQL" section).
 */
class SqlServerSqlTests {

    private static final Path CHANGELOG = Path.of("src/main/resources/db/changelog");
    private static final Path JAVA = Path.of("src/main/java");

    /** SQL Server refuses or misreads these; each with what to write instead. */
    private static final List<Rule> RULES = List.of(
            rule("\\bLIMIT\\s+(\\d|:|\\?)", "LIMIT: write SELECT TOP n"),
            rule("\\bFETCH\\s+FIRST\\b", "FETCH FIRST: write SELECT TOP n"),
            rule("\\|\\|", "|| joins no text on SQL Server: write CONCAT(a, b)"),
            rule("\\b(TRUE|FALSE)\\b", "TRUE/FALSE: write 1/0"),
            rule("\\bBOOLEAN\\b", "BOOLEAN: write BIT"),
            rule("(?<![A-Za-z_])VARCHAR\\b", "VARCHAR: write NVARCHAR (text is Unicode)"),
            rule("(?<![A-Za-z_])CHAR\\s*\\(", "CHAR: write NVARCHAR / NCHAR"),
            rule("\\bCLOB\\b", "CLOB: write NVARCHAR(n) or NVARCHAR(MAX)"),
            rule("\\bDOUBLE\\s+PRECISION\\b", "DOUBLE PRECISION: write FLOAT"),
            rule("\\bGENERATED\\b[^;]*?\\bAS\\s+IDENTITY\\b", "GENERATED ... AS IDENTITY: write BIGINT IDENTITY(1,1)"),
            rule("\\bADD\\s+COLUMN\\b", "ADD COLUMN: write ALTER TABLE t ADD c ..."),
            rule("\\bALTER\\s+COLUMN\\s+\\w+\\s+SET\\b", "ALTER COLUMN ... SET: write ALTER COLUMN c <type> NOT NULL"),
            rule("\\bCREATE\\s+OR\\s+REPLACE\\s+VIEW\\b", "CREATE OR REPLACE VIEW: write ${create_or_replace_view}"),
            rule("\\$\\$", "$$...$$: write an ordinary '...' string with quotes doubled"),
            rule("\\bU&", "U&'...': type the characters, in an N'...' literal"),
            rule("\\bDATE\\s+''", "DATE '...': write the date as a plain '2024-01-31' string"),
            rule("\\bCURRENT_DATE\\b", "CURRENT_DATE: write CAST(CURRENT_TIMESTAMP AS DATE)"),
            rule("\\b(GREATEST|LEAST)\\s*\\(", "GREATEST/LEAST (SQL Server 2022 only): write CASE WHEN ... END"),
            rule("\\b(FORMATDATETIME|TO_CHAR)\\s*\\(", "FORMATDATETIME/TO_CHAR: spell month names with CASE MONTH(d)"),
            rule("(\\bSELECT|,)\\s*(NOT\\s+)?EXISTS\\s*\\(",
                    "EXISTS as a value: write CASE WHEN EXISTS (...) THEN 1 ELSE 0 END"));

    private record Rule(Pattern pattern, String message) {}

    private static Rule rule(String regex, String message) {
        return new Rule(Pattern.compile(regex, Pattern.CASE_INSENSITIVE), message);
    }

    @Test
    void allSqlIsSqlServerSql() throws IOException {
        Set<String> bitColumns = bitColumns();
        assertThat(bitColumns).as("BIT columns found in the changesets").contains("enabled", "public_value");
        List<String> problems = new ArrayList<>();
        List<Path> changesets = files(CHANGELOG, ".sql");
        List<Path> java = files(JAVA, ".java");
        assertThat(changesets).as("changeset files").hasSizeGreaterThan(20);
        assertThat(java).as("Java files").hasSizeGreaterThan(20);
        for (Path file : changesets) {
            problems.addAll(checkSql(file.toString(), 1, changesetSql(read(file)), bitColumns));
        }
        for (Path file : java) {
            for (JavaString s : javaStrings(read(file))) {
                if (looksLikeSql(s.text())) problems.addAll(checkSql(file.toString(), s.line(), s.text(), bitColumns));
            }
        }
        assertThat(problems).as("SQL that SQL Server refuses (see AGENTS.md, SQL)").isEmpty();
    }

    /** The checks find what they are meant to: each bad line is reported, the good one is not. */
    @Test
    void theChecksFindWhatTheyShould() {
        Set<String> bits = Set.of("enabled");
        String[] bad = {
                "SELECT * FROM t LIMIT 10", "SELECT a || b FROM t", "UPDATE t SET enabled = TRUE",
                "CREATE TABLE t (a BOOLEAN)", "CREATE TABLE t (a VARCHAR(10))", "ALTER TABLE t ADD COLUMN a INT",
                "CREATE OR REPLACE VIEW v AS SELECT 1", "SELECT GREATEST(a, b) FROM t", "SELECT 1 WHERE d = DATE '2024-01-01'",
                "SELECT id FROM t WHERE enabled", "SELECT id FROM t w WHERE w.enabled AND x = 1",
                "SELECT CASE WHEN NOT enabled THEN 1 END FROM t", "SELECT EXISTS (SELECT 1) AS x",
                "INSERT INTO t VALUES ('Bergström')", "SELECT * FROM t FETCH FIRST 5 ROWS ONLY",
                "INSERT INTO w (q) VALUES ('SELECT a || b FROM t')",
        };
        for (String sql : bad) assertThat(checkSql("sample", 1, sql, bits)).as(sql).isNotEmpty();
        String good = """
                INSERT INTO w (q, n) VALUES (N'SELECT TOP 10 CONCAT(a, N''·'', b) FROM t WHERE enabled = 1', N'Bergström');
                SELECT CASE WHEN EXISTS (SELECT 1 FROM t WHERE enabled <> 0) THEN 1 ELSE 0 END AS flag
                FROM t WHERE enabled = 1 AND name = 'TRUE || LIMIT 5' -- a comment with TRUE and ||
                """;
        assertThat(checkSql("sample", 1, good, bits)).isEmpty();
    }

    // ---------- checking SQL ----------

    /** Problems in this SQL, starting at this line; the queries stored in its literals are checked too. */
    static List<String> checkSql(String file, int firstLine, String sql, Set<String> bitColumns) {
        List<String> problems = new ArrayList<>();
        Scanned s = scan(sql);
        for (Rule rule : rules(bitColumns)) {
            Matcher m = rule.pattern().matcher(s.code());
            while (m.find()) problems.add(where(file, firstLine, s.code(), m.start()) + rule.message());
        }
        for (Literal l : s.literals()) {
            int line = firstLine + lineOf(s.code(), l.offset()) - 1;
            if (!l.unicode() && l.text().chars().anyMatch(c -> c > 127)) {
                problems.add(file + ":" + line + ": '" + abbreviate(l.text())
                        + "' holds characters beyond ASCII: write N'...', or SQL Server may turn them into ?");
            }
            if (looksLikeSql(l.text())) problems.addAll(checkSql(file, line, l.text(), bitColumns));
        }
        return problems;
    }

    private static List<Rule> rules(Set<String> bitColumns) {
        if (bitColumns.isEmpty()) return RULES;
        List<Rule> all = new ArrayList<>(RULES);
        // A BIT column alone is no condition on SQL Server: WHERE enabled, AND NOT w.enabled, WHEN enabled THEN.
        all.add(rule("\\b(WHERE|AND|OR|WHEN|ON|HAVING)\\s+(NOT\\s+)?(\\w+\\.)?(" + String.join("|", bitColumns)
                        + ")\\b(?!\\s*(=|<>|!=|<|>|\\bIS\\b|\\bIN\\b|\\bBETWEEN\\b))",
                "a BIT column alone is no condition: write enabled = 1"));
        return all;
    }

    /** SQL with its literals taken out (so data such as 'A || B' counts for nothing), and the literals. */
    private record Scanned(String code, List<Literal> literals) {}

    private record Literal(int offset, String text, boolean unicode) {}

    /** Takes out comments and '...' literals, keeping every line break so lines still count right. */
    static Scanned scan(String sql) {
        StringBuilder code = new StringBuilder();
        List<Literal> literals = new ArrayList<>();
        int i = 0;
        while (i < sql.length()) {
            char c = sql.charAt(i);
            if (c == '-' && sql.startsWith("--", i)) {
                while (i < sql.length() && sql.charAt(i) != '\n') i++;
            } else if (c == '/' && sql.startsWith("/*", i)) {
                int end = sql.indexOf("*/", i + 2);
                end = end < 0 ? sql.length() : end + 2;
                sql.substring(i, end).chars().filter(ch -> ch == '\n').forEach(ch -> code.append('\n'));
                i = end;
            } else if (c == '\'') {
                boolean unicode = code.length() > 0 && Character.toUpperCase(code.charAt(code.length() - 1)) == 'N'
                        && (code.length() == 1 || !Character.isLetterOrDigit(code.charAt(code.length() - 2)));
                int start = code.length();
                StringBuilder text = new StringBuilder();
                int j = i + 1;
                while (j < sql.length()) {
                    char d = sql.charAt(j);
                    if (d == '\'' && j + 1 < sql.length() && sql.charAt(j + 1) == '\'') {
                        text.append('\'');
                        j += 2;
                    } else if (d == '\'') {
                        break;
                    } else {
                        text.append(d);
                        j++;
                    }
                }
                literals.add(new Literal(start, text.toString(), unicode));
                code.append("''");
                text.chars().filter(ch -> ch == '\n').forEach(ch -> code.append('\n'));
                i = j + 1;
            } else {
                code.append(c);
                i++;
            }
        }
        return new Scanned(code.toString(), literals);
    }

    static boolean looksLikeSql(String text) {
        return Pattern.compile("^\\s*(SELECT|WITH|INSERT INTO|UPDATE|DELETE FROM|CREATE|ALTER|DROP)\\b"
                        + "|\\b(FROM|WHERE|JOIN|ORDER BY|GROUP BY|VALUES|SET)\\b")
                .matcher(text).find() && !text.contains("{@");
    }

    private static String where(String file, int firstLine, String code, int offset) {
        int line = firstLine + lineOf(code, offset) - 1;
        int start = code.lastIndexOf('\n', offset - 1) + 1;
        int end = code.indexOf('\n', offset);
        return file + ":" + line + ": `" + abbreviate(code.substring(start, end < 0 ? code.length() : end).strip())
                + "`: ";
    }

    private static int lineOf(String text, int offset) {
        int line = 1;
        for (int i = 0; i < offset && i < text.length(); i++) if (text.charAt(i) == '\n') line++;
        return line;
    }

    private static String abbreviate(String s) {
        return s.length() > 90 ? s.substring(0, 87) + "..." : s;
    }

    // ---------- reading the sources ----------

    /** A changeset file as SQL: Liquibase's own comment lines go, but rollback and precondition SQL stay. */
    static String changesetSql(String file) {
        StringBuilder sql = new StringBuilder();
        for (String line : file.split("\n", -1)) {
            String t = line.strip();
            if (t.startsWith("--rollback ")) {
                sql.append(t.substring("--rollback ".length()));
            } else if (t.startsWith("--precondition-sql-check")) {
                sql.append(t.replaceFirst("--precondition-sql-check\\s+(\\S+:\\S+\\s+)*", ""));
            } else if (!t.startsWith("--")) {
                sql.append(line);
            }
            sql.append('\n');
        }
        return sql.toString();
    }

    /** The BIT columns, from the CREATE TABLE and ALTER TABLE ... ADD statements of the changesets. */
    static Set<String> bitColumns() throws IOException {
        Set<String> names = new TreeSet<>();
        Pattern bit = Pattern.compile("(?im)^\\s*(?:ALTER\\s+TABLE\\s+\\w+\\s+ADD\\s+)?(\\w+)\\s+BIT\\b");
        for (Path file : files(CHANGELOG, ".sql")) {
            Matcher m = bit.matcher(changesetSql(read(file)));
            while (m.find()) names.add(m.group(1).toLowerCase());
        }
        return names;
    }

    private record JavaString(int line, String text) {}

    /** The string literals and text blocks of a Java file, with the line each starts on. */
    static List<JavaString> javaStrings(String src) {
        List<JavaString> strings = new ArrayList<>();
        int i = 0;
        int line = 1;
        while (i < src.length()) {
            char c = src.charAt(i);
            if (c == '\n') {
                line++;
                i++;
            } else if (src.startsWith("//", i)) {
                while (i < src.length() && src.charAt(i) != '\n') i++;
            } else if (src.startsWith("/*", i)) {
                int end = src.indexOf("*/", i + 2);
                end = end < 0 ? src.length() : end + 2;
                line += (int) src.substring(i, end).chars().filter(ch -> ch == '\n').count();
                i = end;
            } else if (src.startsWith("\"\"\"", i)) {
                int end = src.indexOf("\"\"\"", i + 3);
                end = end < 0 ? src.length() : end;
                String text = src.substring(i + 3, end);
                strings.add(new JavaString(line, text));
                line += (int) text.chars().filter(ch -> ch == '\n').count();
                i = end + 3;
            } else if (c == '"') {
                StringBuilder text = new StringBuilder();
                int j = i + 1;
                while (j < src.length() && src.charAt(j) != '"' && src.charAt(j) != '\n') {
                    if (src.charAt(j) == '\\' && j + 1 < src.length()) {
                        char e = src.charAt(j + 1);
                        text.append(e == 'n' ? '\n' : e);
                        j += 2;
                    } else {
                        text.append(src.charAt(j++));
                    }
                }
                strings.add(new JavaString(line, text.toString()));
                i = j + 1;
            } else if (c == '\'') {
                // A char literal: '\'' or 'x'.
                i += src.charAt(i + 1) == '\\' ? 4 : 3;
            } else {
                i++;
            }
        }
        return strings;
    }

    private static List<Path> files(Path dir, String suffix) throws IOException {
        try (Stream<Path> walk = Files.walk(dir)) {
            return walk.filter(p -> p.toString().endsWith(suffix)).sorted().toList();
        }
    }

    private static String read(Path file) throws IOException {
        return Files.readString(file, StandardCharsets.UTF_8).replace("\r\n", "\n");
    }
}
