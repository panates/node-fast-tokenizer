# Changelog
<!-- rman:documented-up-to d503e0bca75b917982070cb45f64c08e1fa378ef -->

## v1.10.5 (2026-12-28)

### 🐛 Bug Fixes

- reject an empty string as a quote or an opening bracket (09defc2)

### ⚡ Performance and Optimizations

- skip runs of plain characters and cache the delimiter test (790bccd)

### 📚 Documentation

- add the empty quote and bracket errors to the API docs (b40bea1)

---

## v1.10.4 (2026-12-12)

### 🐛 Bug Fixes

- strip global/sticky flags from a RegExp escape (8c952ee)

### 📚 Documentation

- verify the API docs against 1.10.3 (d3be746)
- fix the TSDoc warnings and fill the gaps in the API comments (50d54bc)
- correct what happens to a closing bracket with no bracket open (a726f95)
- bring the API docs up to date with dev (704def0)

### 🧹 Chores

- take the prettier options from @panates/prettier-config (1632301)
- **deps:** move the @panates configs to 3.0.0 and update dev dependencies (ee79739)
- point the links at the renamed panates/node-fast-tokenizer repository (ddbbcdf)
- **deps:** override glob 13 and minimatch 10 to their patched majors (3c1f5a8)

---

## v1.10.3 (2026-11-28)

### 🐛 Bug Fixes

- name the unclosed bracket in its error message (f92f4bb)

### 🧪 Tests

- cover the remaining paths of tokenize (b130437)

### 📦 Build System

- upgrade dependencies (e829564)

### 🤖 Continuous Integration

- send coverage to Coveralls from the release (b367c04)

### 🧹 Chores

- set the LICENSE copyright holder to Panates (a29a177)
- remove .coveralls.yml (81b80c5)
- keep the session handoff note in .claude/local/ (7a9b115)

---

## v1.10.2 (2026-11-15)

### 🐛 Bug Fixes

- return trailing empty token when input ends with a delimiter (cea0b19)

### 📚 Documentation

- add CODE_OF_CONDUCT.md and CHANGELOG.md from the templates (840c009)
- replace the CircleCI badge with the GitHub Actions test badge (881d8a2)

### 🧪 Tests

- fix the type check of test/ (3a3333a)

### 📦 Build System

- upgrade to TypeScript 6 (db55a40)
- move to pnpm and rman (b6fb097)
- upgrade dependencies (bc6ea7d)

### 🤖 Continuous Integration

- move test.yml and release.yml to the rman templates (a767fc0)
- require main pull requests from dev and drop qc.yml (0fdf183)

### 🧹 Chores

- require Node.js 22 and update contributors (6642315)
- align lint, TypeScript and ignore files with the templates (6f092fc)
- add SECURITY.md and a shared Claude Code settings file (46ca870)
