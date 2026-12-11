from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile
import json

here = Path(__file__).parent
for file, case_file, timing_file in (
    ('x64-diagnostic.zip', 'spec-cases.jsonl', 'spec-timings.jsonl'),
    ('arm-timing.zip', 'bonsai-spec-cases.jsonl', 'bonsai-spec-timings.jsonl'),
):
    archive = ZipFile(here / file)
    cases = defaultdict(list)
    for line in archive.read(case_file).splitlines():
        case = json.loads(line)
        cases[case['pid']].append(case)
    raw = [json.loads(line) for line in archive.read(timing_file).splitlines()]
    completed = [(r['pid'], r['started']) for r in raw if 'elapsedMs' in r]
    observed = [r for r in raw if 'elapsedMs' in r or (r['pid'], r['started']) not in completed]
    origin = min(r['started'] for r in observed)
    points = []
    for row in observed:
        labels = [r for r in cases[row['pid']] if row['started'] >= r['started']]
        label = max(labels, key=lambda r: r['started'])['label'] if labels else None
        points.append((label, row['started'] - origin, row.get('elapsedMs')))
    print(file)
    for point in sorted(points, key=lambda p: p[1])[-24:]:
        print(point)
    print('unfinished', [point for point in points if point[2] is None])
