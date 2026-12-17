"""Evaluate the rule-based abuse-indicator classifier on a reviewable sample set.

Run from backend/:  python -m scripts.evaluate_classifier
Reads eval_data/sample_cases.jsonl (human-reviewable, bilingual). Prints
per-category precision/recall/F1 plus overall stats.

This measures the deterministic keyword classifier only (not the LLM wording).
The set is small and team-written: treat it as a regression guard and a place
to grow with survivor-safety experts' reviewed cases, not as proof of accuracy.
"""

import json
from pathlib import Path

from app.quiz import CATEGORIES
from app.support import detect_indicators

CASES = Path(__file__).resolve().parent.parent / "eval_data" / "sample_cases.jsonl"


def main() -> None:
    rows = [json.loads(line) for line in CASES.read_text(encoding="utf-8").splitlines() if line.strip()]
    tp = {c: 0 for c in CATEGORIES}
    fp = {c: 0 for c in CATEGORIES}
    fn = {c: 0 for c in CATEGORIES}
    exact = 0
    misses = []
    for row in rows:
        got = set(detect_indicators(row["text"], row["language"]))
        want = set(row["expected"])
        if got == want:
            exact += 1
        else:
            misses.append((row["id"], row["language"], sorted(want), sorted(got)))
        for c in CATEGORIES:
            if c in want and c in got:
                tp[c] += 1
            elif c in got and c not in want:
                fp[c] += 1
            elif c in want and c not in got:
                fn[c] += 1

    print(f"cases: {len(rows)}  exact-match: {exact}/{len(rows)} ({exact / len(rows):.0%})")
    print(f"{'category':<18} {'prec':>6} {'recall':>6} {'f1':>6}  support")
    for c in CATEGORIES:
        p = tp[c] / (tp[c] + fp[c]) if tp[c] + fp[c] else 0.0
        r = tp[c] / (tp[c] + fn[c]) if tp[c] + fn[c] else 0.0
        f1 = 2 * p * r / (p + r) if p + r else 0.0
        print(f"{c:<18} {p:>6.2f} {r:>6.2f} {f1:>6.2f}  {tp[c] + fn[c]}")
    if misses:
        print("\nmismatched cases (id, lang, expected, got):")
        for m in misses:
            print(" ", m)


if __name__ == "__main__":
    main()
