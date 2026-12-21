#!/usr/bin/env node
/**
 * Checks the global UI rule: every container element (div, section, header, nav, main, aside,
 * form, table) has an `id`, and so does every call of a project component whose root element is
 * one of those (Card, CardHeader, Skeleton, ...), of a Radix part that renders a div, and of a
 * Mantine component that does (Group, Stack, Card, Alert, Badge, inputs, drawers, ...).
 *
 * Hook mode (PostToolUse on Edit|Write|MultiEdit): reads the hook JSON on stdin, checks the
 * edited .tsx/.jsx file and reports only elements on lines changed against git HEAD (the whole
 * file when it is untracked or outside git). Exit 2 with the list on stderr so Claude fixes it;
 * exit 0 when clean or not JSX. When no TypeScript with the JavaScript API can be loaded (see
 * loadTypeScript) it says so: exit 2 in hook mode, 1 in audit mode, never a silent pass.
 *
 * Audit mode: node check-container-ids.mjs [--changed] <file or folder>...  (default: every line;
 * a folder means every .tsx/.jsx file in it). Exit 1 when something has no id.
 *
 * An element passes with an `id` attribute, or with a `{...spread}` (the id comes from the
 * caller, as in a component that forwards its props).
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve, extname } from "node:path";
import { execFileSync } from "node:child_process";

const CONTAINERS = new Set(["div", "section", "header", "nav", "main", "aside", "form", "table"]);
const JSX_EXT = new Set([".tsx", ".jsx"]);

/** Radix primitive parts that render a div (tooltips left out: hover-only popups are exempt). */
const RADIX_DIV_PARTS = {
  tabs: ["Root", "List", "Content"],
  dialog: ["Overlay", "Content"],
  "alert-dialog": ["Overlay", "Content"],
  popover: ["Content"],
  "hover-card": ["Content"],
  "dropdown-menu": ["Content", "SubContent"],
  "context-menu": ["Content", "SubContent"],
  menubar: ["Root", "Content", "SubContent"],
  "navigation-menu": ["Content", "Viewport"],
  select: ["Content", "Viewport"],
  collapsible: ["Root", "Content"],
  accordion: ["Root", "Item", "Content"],
  "scroll-area": ["Root", "Viewport"],
  "radio-group": ["Root"],
  "toggle-group": ["Root"],
  toolbar: ["Root"],
  progress: ["Root"],
  separator: ["Root"],
};

/** Local tag names in a file that are Radix parts rendering a div (X.Part, or an alias). */
const radixCache = new WeakMap();
function radixDivTags(ts, source) {
  if (radixCache.has(source)) return radixCache.get(source);
  const namespaces = new Map(); // local namespace -> package kind
  const tags = new Set();
  for (const st of source.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue;
    const m = /^@radix-ui\/react-(.+)$/.exec(st.moduleSpecifier.text);
    const kind = m?.[1];
    if (!kind || !RADIX_DIV_PARTS[kind]) continue;
    const nb = st.importClause.namedBindings;
    if (nb && ts.isNamespaceImport(nb)) namespaces.set(nb.name.text, kind);
    if (nb && ts.isNamedImports(nb))
      for (const el of nb.elements) {
        const part = (el.propertyName ?? el.name).text;
        if (RADIX_DIV_PARTS[kind].includes(part)) tags.add(el.name.text);
      }
  }
  for (const [ns, kind] of namespaces)
    for (const part of RADIX_DIV_PARTS[kind]) tags.add(`${ns}.${part}`);
  // const Tabs = TabsPrimitive.Root;
  for (const st of source.statements)
    if (ts.isVariableStatement(st))
      for (const d of st.declarationList.declarations)
        if (d.initializer && tags.has(d.initializer.getText())) tags.add(d.name.getText());
  radixCache.set(source, tags);
  return tags;
}


/**
 * Mantine components (@mantine/*) whose outer element is a div or another container, so a call
 * needs an id: `id`, or `attributes={{ root: { id } }}`, or a {...spread} that carries it.
 * Inputs put `id` on the <input>, so they need `attributes` (root) or a spread (e.g. fieldIds()).
 * Left out: text, buttons, links, loaders (spans), tooltips (hover-only), menu/popover targets
 * and providers (no element), table rows and cells, and Tabs.Panel / Accordion.Panel (Mantine
 * names them after the Tabs / Accordion id, and that id links them to their tab for screen readers).
 */
const MANTINE_CONTAINERS = new Set([
  "Box", "Group", "Stack", "Flex", "Center", "Container", "SimpleGrid", "Grid", "Grid.Col",
  "Paper", "Card", "Card.Section", "AspectRatio", "BackgroundImage", "Space", "Divider",
  "ScrollArea", "ScrollArea.Autosize", "Collapse", "Spoiler", "Overlay", "LoadingOverlay", "Affix",
  "Alert", "Notification", "Badge", "Avatar", "Avatar.Group", "ThemeIcon", "Indicator",
  "Progress", "Progress.Root", "RingProgress", "SemiCircleProgress", "Skeleton", "Timeline",
  "Timeline.Item", "Stepper", "Pagination", "Breadcrumbs", "Rating", "Table", "Table.ScrollContainer",
  "Tabs", "Tabs.List", "Accordion", "Accordion.Item", "Modal", "Modal.Root", "Drawer", "Drawer.Root",
  "Dialog", "Menu.Dropdown", "Menu.Sub.Dropdown", "Menu.Label", "Menu.Divider", "Popover.Dropdown",
  "HoverCard.Dropdown", "Combobox.Dropdown", "AppShell", "AppShell.Header", "AppShell.Navbar",
  "AppShell.Main", "AppShell.Aside", "AppShell.Footer", "AppShell.Section", "Chip", "Fieldset",
]);
const MANTINE_INPUTS = new Set([
  "TextInput", "Textarea", "PasswordInput", "NumberInput", "Select", "MultiSelect", "Autocomplete",
  "TagsInput", "NativeSelect", "ColorInput", "FileInput", "JsonInput", "PinInput", "Checkbox",
  "Checkbox.Group", "Radio", "Radio.Group", "Switch", "Switch.Group", "Slider", "RangeSlider",
  "SegmentedControl", "Input.Wrapper", "DateInput", "DatePickerInput", "DateTimePicker", "TimeInput",
  "MonthPickerInput", "YearPickerInput",
]);

/** Local tag name -> "container" | "input" for the Mantine components a file imports. */
const mantineCache = new WeakMap();
function mantineTags(ts, source) {
  if (mantineCache.has(source)) return mantineCache.get(source);
  const tags = new Map();
  for (const st of source.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause) continue;
    if (!/^@mantine\//.test(st.moduleSpecifier.text)) continue;
    const nb = st.importClause.namedBindings;
    if (!nb || !ts.isNamedImports(nb)) continue;
    for (const el of nb.elements) {
      const name = (el.propertyName ?? el.name).text;
      const local = el.name.text;
      const add = (set, kind) => {
        for (const full of set) {
          const [head, ...rest] = full.split(".");
          if (head === name) tags.set([local, ...rest].join("."), kind);
        }
      };
      add(MANTINE_CONTAINERS, "container");
      add(MANTINE_INPUTS, "input");
    }
  }
  mantineCache.set(source, tags);
  return tags;
}

/**
 * A TypeScript with the JavaScript compiler API (TypeScript 7 is native and has none): the
 * project's own `typescript`, else the one bundled in the project's `@ts-morph/common` (a
 * devDependency that, unlike a second `typescript`, installs no `tsc` command to clash with the
 * project's), else one installed next to this script.
 */
function loadTypeScript(fromDir) {
  const usable = (ts) => (ts && typeof ts.createSourceFile === "function" ? ts : null);
  const attempts = [
    () => createRequire(join(fromDir, "noop.js"))("typescript"),
    () => createRequire(join(fromDir, "noop.js"))("@ts-morph/common").ts,
    () => createRequire(import.meta.url)("typescript"),
  ];
  for (const attempt of attempts) {
    try {
      const ts = usable(attempt());
      if (ts) return ts;
    } catch {
      // try the next one
    }
  }
  return null;
}

class NoParserError extends Error {}

/** The nearest tsconfig's "@/x/*"-style path aliases (following "extends"): [prefix, dir][]. */
function aliasesFor(ts, fromDir) {
  let dir = fromDir;
  for (;;) {
    for (const name of ["tsconfig.json", "jsconfig.json"]) {
      const file = join(dir, name);
      if (!existsSync(file)) continue;
      try {
        const { config } = ts.readConfigFile(file, ts.sys.readFile);
        const parsed = ts.parseJsonConfigFileContent(config ?? {}, ts.sys, dir);
        const options = parsed.options ?? {};
        const base = options.baseUrl ?? options.pathsBasePath ?? dir;
        return Object.entries(options.paths ?? {})
          .filter(([key, targets]) => key.endsWith("/*") && targets?.[0]?.endsWith("/*"))
          .map(([key, targets]) => [key.slice(0, -1), resolve(base, targets[0].slice(0, -1))]);
      } catch {
        return [];
      }
    }
    const up = dirname(dir);
    if (up === dir) return [];
    dir = up;
  }
}

function resolveModule(spec, fromFile, aliases) {
  let base = null;
  if (spec.startsWith(".")) base = resolve(dirname(fromFile), spec);
  else
    for (const [prefix, target] of aliases)
      if (spec.startsWith(prefix)) base = join(target, spec.slice(prefix.length));
  if (!base) return null; // a package: not checked
  for (const candidate of [
    base,
    ...[".tsx", ".jsx", ".ts", ".js"].map((ext) => base + ext),
    ...["index.tsx", "index.jsx"].map((name) => join(base, name)),
  ])
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  return null;
}

const parsed = new Map();
function parse(ts, file) {
  if (!parsed.has(file)) {
    const text = readFileSync(file, "utf8");
    parsed.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  }
  return parsed.get(file);
}

const tagName = (ts, node) =>
  ts.isJsxElement(node) ? node.openingElement.tagName.getText() : node.tagName.getText();

/** Names of the components a module defines whose outermost returned element is a container. */
const containerComponentsCache = new Map();
function containerComponents(ts, file, aliases, depth = 0) {
  if (containerComponentsCache.has(file)) return containerComponentsCache.get(file);
  const names = new Set();
  // Too deep: answer "none" for now without caching it.
  if (depth > 3) return names;
  containerComponentsCache.set(file, names);
  const source = parse(ts, file);
  const imported = importsOf(ts, source, file, aliases);
  const rootOf = (body) => {
    // The first JSX element the function returns.
    let found = null;
    const visit = (node) => {
      if (found) return;
      if (ts.isFunctionLike(node) && node !== body) return;
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        // A portal renders no element of its own: look at what it holds.
        if (ts.isJsxElement(node) && /(^|\.)Portal$/.test(node.openingElement.tagName.getText()))
          return node.children.forEach(visit);
        return void (found = node);
      }
      if (ts.isJsxFragment(node)) return node.children.forEach(visit);
      ts.forEachChild(node, visit);
    };
    visit(body);
    return found;
  };
  const consider = (name, fn) => {
    if (!name || !/^[A-Z]/.test(name) || !fn?.body) return;
    const root = rootOf(fn.body);
    if (!root) return;
    const tag = tagName(ts, root);
    // A root with a fixed id (id="x") is a single-instance component: callers pass nothing.
    const opening = ts.isJsxElement(root) ? root.openingElement : root;
    // The root's id is its own when it does not come from the props (a literal, or built from
    // local values such as a per-item key).
    const params = new Set();
    for (const param of fn.parameters) {
      const collect = (n) => {
        if (ts.isIdentifier(n)) params.add(n.text);
        else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n))
          n.elements.forEach((e) => e.name && collect(e.name));
      };
      collect(param.name);
    }
    const usesProps = (expr) => {
      let hit = false;
      const visit = (n) => {
        if (hit) return;
        if (ts.isIdentifier(n) && params.has(n.text)) hit = true;
        ts.forEachChild(n, visit);
      };
      visit(expr);
      return hit;
    };
    const fixedId = opening.attributes.properties.some(
      (p) =>
        ts.isJsxAttribute(p) &&
        p.name.getText() === "id" &&
        p.initializer &&
        (ts.isStringLiteral(p.initializer) ||
          (ts.isJsxExpression(p.initializer) &&
            p.initializer.expression &&
            !usesProps(p.initializer.expression))),
    );
    if (fixedId) return;
    if (CONTAINERS.has(tag) || radixDivTags(ts, source).has(tag)) names.add(name);
    else if (isContainerComponent(ts, tag, file, imported, aliases, depth + 1)) names.add(name);
  };
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement))
      for (const decl of statement.declarationList.declarations)
        if (/^[A-Z]/.test(decl.name.getText()) && radixDivTags(ts, source).has(decl.name.getText()))
          names.add(decl.name.getText());
    if (ts.isFunctionDeclaration(statement)) consider(statement.name?.text, statement);
    if (ts.isVariableStatement(statement))
      for (const decl of statement.declarationList.declarations) {
        let init = decl.initializer;
        // React.forwardRef(...) / memo(...)
        while (init && ts.isCallExpression(init) && init.arguments[0]) init = init.arguments[0];
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)))
          consider(decl.name.getText(), init);
      }
  }
  return names;
}

function importsOf(ts, source, file, aliases) {
  const map = new Map(); // local name -> [module file, exported name]
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    const target = resolveModule(statement.moduleSpecifier.text, file, aliases);
    if (!target) continue;
    const clause = statement.importClause;
    if (clause.name) map.set(clause.name.text, [target, "default"]);
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamedImports(bindings))
      for (const el of bindings.elements)
        map.set(el.name.text, [target, (el.propertyName ?? el.name).text]);
  }
  return map;
}

function isContainerComponent(ts, tag, file, imported, aliases, depth = 0) {
  if (!/^[A-Z]/.test(tag) || tag.includes(".")) return false;
  const local = containerComponents(ts, file, aliases, depth);
  if (local.has(tag)) return true;
  const entry = imported.get(tag);
  if (!entry) return false;
  return containerComponents(ts, entry[0], aliases, depth).has(entry[1]);
}

/** Lines (1-based) changed against HEAD; null = every line (untracked or no git). */
function changedLines(file) {
  try {
    const cwd = dirname(file);
    execFileSync("git", ["ls-files", "--error-unmatch", file], { cwd, stdio: "ignore" });
    const diff = execFileSync("git", ["diff", "-U0", "HEAD", "--", file], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
    const lines = new Set();
    for (const match of diff.matchAll(/^@@ [^+]*\+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(match[1]);
      const count = match[2] === undefined ? 1 : Number(match[2]);
      for (let i = 0; i < count; i++) lines.add(start + i);
    }
    return lines;
  } catch {
    return null;
  }
}

function check(file, onlyChanged) {
  if (!JSX_EXT.has(extname(file)) || !existsSync(file)) return [];
  const ts = loadTypeScript(dirname(file));
  if (!ts)
    throw new NoParserError(
      `Cannot check ${file}: no TypeScript with the JavaScript API was found (TypeScript 7 has none). ` +
        "Add one to the project: npm i -D @ts-morph/common, or run npm i typescript@5 in " +
        dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")),
    );
  const aliases = aliasesFor(ts, dirname(file));
  const source = parse(ts, file);
  const imported = importsOf(ts, source, file, aliases);
  const lines = onlyChanged ? changedLines(file) : null;
  const problems = [];
  const visit = (node) => {
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null;
    if (opening) {
      const tag = opening.tagName.getText();
      const container = CONTAINERS.has(tag) || radixDivTags(ts, source).has(tag);
      const mantine = mantineTags(ts, source).get(tag);
      if (container || mantine || isContainerComponent(ts, tag, file, imported, aliases)) {
        const props = opening.attributes.properties;
        const has = (name) => props.some((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
        const spread = props.some((p) => ts.isJsxSpreadAttribute(p));
        const ok = mantine
          ? spread || has("attributes") || (mantine === "container" && has("id"))
          : spread || has("id") || (!container && has("idPrefix"));
        const start = source.getLineAndCharacterOfPosition(opening.getStart()).line + 1;
        const end = source.getLineAndCharacterOfPosition(opening.getEnd()).line + 1;
        let touched = !lines;
        for (let l = start; !touched && l <= end; l++) touched = lines.has(l);
        const why =
          mantine === "input"
            ? " (Mantine input: id its root with attributes={{ root: { id } }})"
            : container
              ? ""
              : " (renders a container)";
        if (!ok && touched) problems.push(`${file}:${start}  <${tag}>${why} has no id`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

/** A file, or every .tsx/.jsx file under a folder (node_modules, dist and target left out). */
function filesIn(path) {
  if (!existsSync(path) || !statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true })
    .filter((e) => !["node_modules", "dist", "target", ".git"].includes(e.name))
    .flatMap((e) => (e.isDirectory() ? filesIn(join(path, e.name)) : JSX_EXT.has(extname(e.name)) ? [join(path, e.name)] : []))
    .sort();
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length) {
    const onlyChanged = args.includes("--changed");
    let problems;
    try {
      problems = args
        .filter((a) => !a.startsWith("--"))
        .flatMap((f) => filesIn(resolve(f)))
        .flatMap((f) => check(f, onlyChanged));
    } catch (e) {
      if (!(e instanceof NoParserError)) throw e;
      console.error(e.message);
      process.exit(1);
    }
    console.log(problems.join("\n") || "No container without an id.");
    process.exit(problems.length ? 1 : 0);
  }
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  let file;
  try {
    const payload = JSON.parse(input || "{}");
    file = payload.tool_input?.file_path ?? payload.tool_response?.filePath;
  } catch {
    process.exit(0);
  }
  if (!file || !JSX_EXT.has(extname(file))) process.exit(0);
  let problems;
  try {
    problems = check(resolve(file), true);
  } catch (e) {
    if (!(e instanceof NoParserError)) throw e;
    // Say so instead of passing silently: an unchecked file looks like a clean one.
    process.stderr.write(`The container-id check could not run. ${e.message}\n`);
    process.exit(2);
  }
  if (!problems.length) process.exit(0);
  process.stderr.write(
    "UI rule (~/.claude/CLAUDE.md, and AGENTS.md in projects that have one): every " +
      "div/section/header/nav/main/aside/form/table, and " +
      "every component that renders one, needs a unique kebab-case id (<area>-<section>; per-item " +
      "ids carry the item key). Add ids to:\n" +
      problems.join("\n") +
      "\n",
  );
  process.exit(2);
}

main().catch((e) => {
  // A crash must not look like a pass: say what went wrong (exit 2 makes a hook show it).
  process.stderr.write(`The container-id check failed: ${e?.stack ?? e}\n`);
  process.exit(process.argv.length > 2 ? 1 : 2);
});
