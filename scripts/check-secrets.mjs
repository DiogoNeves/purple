import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const git = (...args) => execFileSync('git', args, { maxBuffer: 128 * 1024 * 1024 });
const args = process.argv.slice(2);
let key;
if (args.includes('--keychain')) {
  key = execFileSync('/usr/bin/security', ['find-generic-password', '-a', 'purple', '-s', 'Purple.OpenAI', '-w'],
    { encoding: 'utf8' }).trim();
  if (!key) throw new Error('Keychain entry unavailable');
}

let count = 0;
function check(data, location, publicFile = false) {
  count++;
  // Never include matching content in logs, even on CI.
  const source = data.toString('latin1');
  const credential = /sk-[a-zA-Z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}|AIza[\w-]{35}|AKIA[A-Z0-9]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
  if ((key && data.includes(key)) || credential.test(source) ||
      (publicFile && /Purple\.OpenAI|find-generic-password|OPENAI_API_KEY|\/api\/review/.test(source))) {
    console.error('Potential secret or server-only dependency in', location);
    process.exitCode = 1;
  }
}
if (args.includes('--history')) {
  const objects = git('cat-file', '--batch-all-objects', '--batch-check=%(objectname) %(objecttype)').toString();
  for (const line of objects.trim().split('\n')) {
    const [id, type] = line.split(' ');
    check(git('cat-file', type, id), id);
  }
}
if (args.includes('--staged')) {
  for (const file of git('diff','--cached','--name-only','--diff-filter=ACMR','-z').toString().split('\0').filter(Boolean)) {
    check(git('show', ':' + file), 'staged file');
  }
}
function scan(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) scan(path);
    else if (item.isFile()) check(readFileSync(path), path, true);
  }
}
if (args.includes('--dist')) scan('dist');
if (!count) throw new Error('No objects to inspect');
console.log('Inspected', count, 'objects and files. Matches:', process.exitCode ? 'yes' : 'none');
