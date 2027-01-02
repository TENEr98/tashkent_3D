"""Tasks on GitHub from a folder of drafts, and honest closing. Needs the gh program, signed in.

    python3 tools/tasks.py check drafts/                     look first: every link is resolved, nothing is empty
    python3 tools/tasks.py publish drafts/                   creates what is not there yet, may be repeated
    python3 tools/tasks.py close 239 note.md --left "4 из 5"  ticks the criteria, except lines with these words, comments and closes

A draft is <key>.md:

    title: Салон Chevrolet Cobalt
    parent: 161
    labels: расширение, нужны фото

    ## Цель
    ... #{gentra} is a link to the draft gentra.md, {common} stands for the criteria that every task shares.
"""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

COMMON = '''**Общие для всех задач**
- [ ] `npx tsc --noEmit`, `npm test` и `npm run build` проходят.
- [ ] Работает на экране 390 px, с клавиатуры и касанием, если в границах не сказано иное.
- [ ] Частота кадров в том же месте снижается не больше чем на 10%, запуск сайта не замедляется.
- [ ] Модели, фото и звуки под CC0 или CC BY, авторы указаны в `frontend/public/credits.html`.
- [ ] К задаче приложены снимки или видео результата, придуманное перечислено в `docs/DEVELOPMENT.md`.'''


def gh(*args, data=None, fine=()):
    for wait in (20, 40, 60, None):
        r = subprocess.run(['gh', *args], input=data, capture_output=True, text=True)
        text = (r.stdout + r.stderr).lower()
        if not r.returncode or any(word in text for word in fine):
            return r.stdout
        if wait is None or 'http 4' in text and 'rate' not in text and 'secondary' not in text:
            raise SystemExit(r.stderr or r.stdout)
        print('повтор:', r.stderr.strip()[:120])
        time.sleep(wait)


def api(method, path, **body):
    out = gh('api', '-X', method, path, *(['--input', '-'] if body else []), data=json.dumps(body) if body else None, fine=('already', 'duplicate', 'one parent'))
    try:
        return json.loads(out)
    except ValueError:
        return {}


def drafts(folder):
    found = {}
    for file in sorted(Path(folder).glob('*.md')):
        head, _, body = file.read_text().partition('\n\n')
        fields = dict(line.split(': ', 1) for line in head.splitlines())
        assert fields.get('title') and body.strip(), f'{file.name}: сначала title:, потом пустая строка и текст'
        found[file.stem] = dict(title=fields['title'], parent=fields.get('parent'), labels=[x.strip() for x in fields.get('labels', '').split(',') if x.strip()], body=body.strip().replace('{common}', COMMON) + '\n')
    assert found, f'в {folder} нет черновиков .md'
    return found


def fill(text, numbers):
    """Links between drafts become numbers; returns the text and the keys not known yet."""
    missing = [key for key in re.findall(r'#\{([\w-]+)\}', text) if key not in numbers]
    return re.sub(r'#\{([\w-]+)\}', lambda m: f'#{numbers[m[1]]}' if m[1] in numbers else m[0], text), missing


def check(folder):
    all_ = drafts(folder)
    fake = {key: 1000 + i for i, key in enumerate(all_)}
    for key, draft in all_.items():
        text, missing = fill(draft['body'], fake)
        problems = [f'нет черновика {m}' for m in missing] + (['лишние пустые строки'] if '\n\n\n' in text else []) + (['пустой пункт'] if re.search(r'^- (\[ \] )?$', text, re.M) else [])
        problems += ['нет критериев приёмки'] if '## Критерии приёмки' not in text else []
        parent = draft['parent']
        problems += [f'нет родителя {parent}'] if parent and not parent.isdigit() and parent not in all_ else []
        print(f"{key}: {draft['title']}: {', '.join(problems) or 'хорошо'}")
    return all_


def publish(folder):
    all_ = check(folder)
    repo = json.loads(gh('repo', 'view', '--json', 'nameWithOwner'))['nameWithOwner']
    have = {i['title']: i for page in range(1, 20) for i in api('GET', f'repos/{repo}/issues?state=all&per_page=100&page={page}') if 'pull_request' not in i}
    numbers, late = {}, []
    # Parents first, so that children can hang on them.
    for key, draft in sorted(all_.items(), key=lambda kv: kv[1]['parent'] in all_):
        issue = have.get(draft['title'])
        if not issue:
            text, missing = fill(draft['body'], numbers)
            issue = api('POST', f'repos/{repo}/issues', title=draft['title'], body=text, labels=draft['labels'])
            time.sleep(.8)
            if missing:
                late.append(key)
        numbers[key] = issue['number']
        print(issue['number'], draft['title'], flush=True)
        if draft['parent']:
            parent = numbers.get(draft['parent'], draft['parent'])
            api('POST', f'repos/{repo}/issues/{parent}/sub_issues', sub_issue_id=issue['id'])
            time.sleep(.6)
    for key in late:
        api('PATCH', f'repos/{repo}/issues/{numbers[key]}', body=fill(all_[key]['body'], numbers)[0])
        time.sleep(.6)


def close(number, note, left):
    issue = json.loads(gh('issue', 'view', number, '--json', 'body,state,title'))
    lines = [('- [x] ' + line[6:]) if line.startswith('- [ ] ') and not any(words in line for words in left) else line for line in issue['body'].split('\n')]
    text = Path(note).read_text()
    for words in left:
        assert any(words in line for line in lines), f'в задаче нет строки со словами «{words}»'
    gh('issue', 'edit', number, '--body-file', '-', data='\n'.join(lines))
    gh('issue', 'close', number, '-r', 'completed', '-c', text)
    print(number, issue['title'], 'закрыта, не отмечено:', [line[6:] for line in lines if line.startswith('- [ ] ')])


if __name__ == '__main__':
    command, *rest = sys.argv[1:] or ['']
    if command in ('check', 'publish') and len(rest) == 1:
        {'check': check, 'publish': publish}[command](rest[0])
    elif command == 'close' and len(rest) >= 2:
        close(rest[0], rest[1], rest[3::2])
    else:
        raise SystemExit(__doc__)
