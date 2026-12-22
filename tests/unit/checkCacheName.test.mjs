// scripts/check-cache-name.mjs (improvements W11), and the part of check.yml's `changes` job that decides when it runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { cacheNameOf, versionOf, compareVersions, cacheNameProblem } from '../../scripts/check-cache-name.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const sw = (v) => `// bump CACHE_NAME = 'x-v9.9.9' on deploy\nconst CACHE_NAME = 'draft-strategist-v${v}';  // note\n`;

test('reads the name from the real sw.js, not from a comment', () => {
    assert.ok(versionOf(cacheNameOf(read('sw.js'))));
    assert.equal(cacheNameOf(sw('2.10.88')), 'draft-strategist-v2.10.88');
});

test('versions compare part by part, as numbers', () => {
    assert.ok(compareVersions([2, 10, 9], [2, 10, 84]) < 0);
    assert.ok(compareVersions([2, 11, 0], [2, 10, 84]) > 0);
    assert.ok(compareVersions([3, 0, 0], [2, 99, 99]) > 0);
    assert.equal(compareVersions([2, 10, 84], [2, 10, 84]), 0);
});

test('only a higher CACHE_NAME passes; the message names both and the next one', () => {
    assert.equal(cacheNameProblem(sw('2.10.89'), sw('2.10.88')), null);
    assert.equal(cacheNameProblem(sw('2.11.0'), sw('2.10.88')), null);
    for (const same of ['2.10.88', '2.10.9']) {
        const problem = cacheNameProblem(sw(same), sw('2.10.88'));
        assert.match(problem, new RegExp(`is draft-strategist-v${same}, and main's is draft-strategist-v2\\.10\\.88`));
        assert.match(problem, /v2\.10\.89 or higher/);
    }
});

test('a name it cannot read fails', () => {
    assert.match(cacheNameProblem('', sw('2.10.88')), /this branch's sw\.js/);
    assert.match(cacheNameProblem(sw('2.10.88'), "const CACHE_NAME = 'draft';"), /main's sw\.js/);
});

// Runs the workflow step's own script on a throwaway repo whose last commit merges a branch changing `files`.
function changesStep(files, event = 'pull_request') {
    const yml = read('.github/workflows/check.yml');
    const block = yml.match(/- id: changes\n[\s\S]*?\n {8}run: \|\n((?: {10}.*\n|\s*\n)+)/)[1];
    const dir = mkdtempSync(join(tmpdir(), 'changes-'));
    try {
        const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, stdio: 'pipe' });
        git('init', '-q', '-b', 'main');
        git('commit', '-q', '--allow-empty', '-m', 'main');
        git('checkout', '-q', '-b', 'card');
        for (const f of files) {
            mkdirSync(dirname(join(dir, f)), { recursive: true });
            writeFileSync(join(dir, f), 'x');
        }
        git('add', '-A', '-f');
        git('commit', '-q', '-m', 'card');
        git('checkout', '-q', 'main');
        git('merge', '-q', '--no-ff', '-m', 'merge', 'card');
        const out = join(dir, '.git', 'out');
        execFileSync('bash', ['-e', '-c', block.replace(/^ {10}/gm, '')], {
            cwd: dir, stdio: 'pipe', env: { ...process.env, EVENT: event, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: join(dir, '.git', 'summary') },
        });
        return Object.fromEntries(readFileSync(out, 'utf8').trim().split('\n').map((l) => l.split('=')));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

test('check.yml: which pull requests are docs-only, and which have to raise CACHE_NAME', () => {
    const docs = { docs_only: 'true', served: 'false' };
    const notServed = { docs_only: 'false', served: 'false' };
    const served = { docs_only: 'false', served: 'true' };
    assert.deepEqual(changesStep(['docs/a.png', 'CLAUDE.md', '.claude/skills/verify/SKILL.md']), docs);
    assert.deepEqual(changesStep(['tests/a.spec.mjs', 'scripts/x.mjs', '.github/workflows/check.yml', '.gitignore', 'functions/api/x.js', 'docs/a.md']), notServed);
    for (const f of ['js/mls/main.js', 'css/base.css', 'index.html', 'manifest.json', 'images/a.png', 'sw.js']) {
        assert.deepEqual(changesStep(['docs/a.md', 'tests/a.spec.mjs', f]), served, f);
    }
    assert.deepEqual(changesStep(['js/mls/main.js'], 'push'), notServed, 'main itself is never compared with main');
});
