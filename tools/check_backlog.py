#!/usr/bin/env python3
"""Validate local execution dependencies without contacting the other repository."""
import hashlib
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
plan = json.loads((root / 'docs/backlog.json').read_text())
tasks = {task['id']: task for task in plan['tasks']}
assert len(tasks) == len(plan['tasks']), 'Duplicate task ID'
for task in tasks.values():
    for dependency in task['deps']:
        assert dependency in tasks, (task['id'], 'Unknown dependency', dependency)
        assert tasks[dependency]['repo'] == task['repo'], (task['id'], 'Cross-repository blocker', dependency)
    for reference in task.get('integrationRefs', []):
        assert reference[:2] != task['id'][:2], (task['id'], 'Expected external reference', reference)
visited = set()
active = set()
def visit(task_id):
    assert task_id not in active, ('Dependency cycle', task_id)
    if task_id in visited:
        return
    active.add(task_id)
    for dependency in tasks[task_id]['deps']:
        visit(dependency)
    active.remove(task_id)
    visited.add(task_id)
for task_id in tasks:
    visit(task_id)
assert set(plan['order']) == set(tasks) and len(plan['order']) == len(tasks), 'Invalid implementation order'
completed = set()
for task_id in plan['order']:
    assert set(tasks[task_id]['deps']) <= completed, ('Order violates dependency', task_id)
    completed.add(task_id)
rows = re.findall(r'^\| \[((?:FE|BE)-\d{3})\]', (root / 'docs/BACKLOG.md').read_text(), re.M)
expected = {task['id'] for task in tasks.values() if task['repo'] == plan['repository']}
assert len(rows) == len(set(rows)) and set(rows) == expected, 'Backlog table differs from source'
snapshot = root / 'docs/contracts/snapshot.json'
if snapshot.exists():
    metadata = json.loads(snapshot.read_text())
    assert re.fullmatch(r'[0-9a-f]{40}', metadata['sourceCommit']), 'Invalid source commit'
    assert hashlib.sha256((snapshot.parent / 'openapi.yaml').read_bytes()).hexdigest() == metadata['sha256'], 'Contract snapshot checksum differs'
print(f"{plan['repository']}: {len(expected)} local tasks, no cross-repository blockers or cycles; local contract valid.")
