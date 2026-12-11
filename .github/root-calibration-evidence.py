#!/usr/bin/env python3
"""Disposable Bonsai root-policy trial. The trial has observational authority."""

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys


CANDIDATE = "10ce638755f67cb8e82fdbaa388cf57b5894423f"
TREE = "e2bfc34baf4745fc3eaa9829f08088245ef13ed3"
RAW_BLOB = "558374f34d2ff4b96f77e587db3eda3ef2812867"
SOURCE = "docs/retained-history.md"
DRAFT_REF = "refs/heads/disposable-root-calibration-policy"
DRAFT = "80efa03259d25de42f35d2e1d4a8009c560c6e03"
OUTPUT = Path(sys.argv[2]).resolve()


def git(*args, data=None, env=None):
    return subprocess.check_output(
        ["git", "--no-replace-objects", *args], input=data, env=env
    )


def obj(*args):
    return git(*args).decode().strip()


def write(name, value):
    (OUTPUT / name).write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def load(name):
    return json.loads((OUTPUT / name).read_bytes())


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def assert_checkout():
    assert obj("rev-parse", "HEAD") == CANDIDATE
    assert obj("rev-parse", "HEAD^{tree}") == TREE
    assert obj("rev-parse", "HEAD:bonsai.json") == RAW_BLOB
    assert not obj("status", "--porcelain", "--untracked-files=normal")
    assert not git("diff", "--no-ext-diff", CANDIDATE, "--")


def prepare():
    assert_checkout()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    history = git("show", f"{CANDIDATE}:{SOURCE}").decode()
    proposal = history.split("## Match the root calibration on one tree\n", 1)[1]
    budget = json.loads(re.search(r"```json\n(.*?)\n```", proposal, re.S)[1])
    raw_bytes = git("cat-file", "blob", f"{CANDIDATE}:bonsai.json")
    raw = json.loads(raw_bytes)
    assert "retainedCost" not in raw["policy"]
    assert raw["policy"]["maxFeedbackMs"] == 20000
    for key in ("bootstrap", "bootstrapSurface", "perDoubling", "hardLimit"):
        assert raw["policy"][key] == budget[key]
    weighted = {**raw, "policy": {**raw["policy"], **budget}}
    (OUTPUT / "governing-bonsai.json").write_bytes(raw_bytes)
    write("draft-budget.json", budget)
    write("draft-bonsai.json", weighted)

    role_paths = budget["retainedCost"]["roles"]
    assert budget["retainedCost"]["weights"] == {"instructions": 1500, "content": 250}
    roles = {}
    for role, files in role_paths.items():
        for path in files:
            entry = obj("ls-tree", CANDIDATE, "--", path)
            mode, kind, oid = entry.split("\t")[0].split()
            assert mode == "100644" and kind == "blob"
            data = git("cat-file", "blob", oid)
            assert Path(path).read_bytes() == data
            roles[path] = {"role": role, "blob": oid, "sha256": sha256(data)}
    for path, canonical in budget["retainedCost"]["copies"].items():
        assert roles[path]["role"] == roles[canonical]["role"] == "content"
        assert Path(path).read_bytes() == Path(canonical).read_bytes()
        roles[path]["canonical"] = canonical
    write("declared-roles.json", roles)

    index = OUTPUT / "draft-index"
    index_env = {
        **os.environ,
        "GIT_INDEX_FILE": str(index),
        "GIT_AUTHOR_NAME": "Bonsai Calibration Evidence",
        "GIT_AUTHOR_EMAIL": "calibration@example.invalid",
        "GIT_COMMITTER_NAME": "Bonsai Calibration Evidence",
        "GIT_COMMITTER_EMAIL": "calibration@example.invalid",
        "GIT_AUTHOR_DATE": "2026-12-11T14:47:51+01:00",
        "GIT_COMMITTER_DATE": "2026-12-11T14:47:51+01:00",
    }
    blob = obj("hash-object", "-w", "--no-filters", "--", str(OUTPUT / "draft-bonsai.json"))
    assert blob == "dfe108093b449b5ab937c8a696c5228b04cc64cc"
    assert sha256((OUTPUT / "draft-bonsai.json").read_bytes()) == "a1d39072e95d4531877a04696b58891695008dbd7c683aa825184114b13c64c5"
    git("read-tree", CANDIDATE, env=index_env)
    git("update-index", "--cacheinfo", f"100644,{blob},bonsai.json", env=index_env)
    tree = git("write-tree", env=index_env).decode().strip()
    index.unlink()
    revision = git(
        "-c", "commit.gpgSign=false", "commit-tree", tree, "-p", CANDIDATE,
        "-m", "Disposable unactivated weighted-v2 Bonsai root calibration policy",
        env=index_env,
    ).decode().strip()
    assert revision == DRAFT
    assert obj("diff-tree", "--no-commit-id", "--name-only", "-r", CANDIDATE, revision) == "bonsai.json"
    assert obj("rev-parse", f"{revision}:bonsai.json") == blob
    git("update-ref", DRAFT_REF, revision)
    bundle = OUTPUT / "draft-policy.bundle"
    bundle.unlink(missing_ok=True)
    git("bundle", "create", str(bundle), DRAFT_REF, f"^{CANDIDATE}")
    git("bundle", "verify", str(bundle))
    (OUTPUT / "draft-policy.commit").write_bytes(git("cat-file", "commit", revision))
    write("provenance.json", {
        "authority": "observational",
        "repository": "jiggy/bonsai",
        "revision": CANDIDATE,
        "sourceTree": TREE,
        "policyProposalSource": {"path": SOURCE, "blob": obj("rev-parse", f"{CANDIDATE}:{SOURCE}")},
        "governingPolicy": {"revision": CANDIDATE, "path": "bonsai.json", "blob": RAW_BLOB, "sha256": sha256(raw_bytes)},
        "draftPolicy": {"revision": revision, "tree": tree, "path": "bonsai.json", "blob": blob, "sha256": sha256((OUTPUT / "draft-bonsai.json").read_bytes())},
        "lockfile": {"blob": obj("rev-parse", f"{CANDIDATE}:bun.lock"), "sha256": sha256(Path("bun.lock").read_bytes())},
        "profile": "isolated-scenarios-v1",
        "feedbackLimitMs": 20000,
        "githubRun": {name: os.environ.get(name) for name in ("GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT", "GITHUB_SHA", "GITHUB_REF", "RUNNER_ARCH", "ImageOS", "ImageVersion")},
    })
    assert_checkout()
    print(revision)


def reconcile():
    assert_checkout()
    manifest = load("provenance.json")
    runs = {}
    reports = {}
    roles = load("declared-roles.json")
    for mode, locator_key in (("raw", "governingPolicy"), ("weighted", "draftPolicy")):
        report_path = OUTPUT / (mode + "-check.json")
        report = json.loads(report_path.read_bytes())
        decision, snapshot = report["decision"], report["snapshot"]
        locator = manifest[locator_key]
        assert report["policyReference"] == {key: locator[key] for key in ("revision", "path")}
        status = int((OUTPUT / (mode + "-exit.txt")).read_text())
        assert status == {"reject": 1, "pass": 0, "incomplete": 2}[decision["status"]]
        assert snapshot["analysis"]["status"] == "complete"
        assert not snapshot["source"]["problems"] and not snapshot["contracts"]["problems"]
        assert not snapshot["unrooted"]
        evidence = snapshot["evidence"]
        plan = snapshot["contracts"]["checks"]
        assert len(plan) == 337 and evidence["complete"]
        assert evidence["profile"] == snapshot["verification"]["profile"] == manifest["profile"]
        assert evidence["identity"] == snapshot["identity"]
        assert evidence["bindingImport"]["fingerprint"] == evidence["fingerprint"] == snapshot["fingerprint"]
        assert [x["id"] for x in evidence["checks"]] == [x["id"] for x in plan]
        assert all(x["status"] == "passed" for x in evidence["checks"])
        feedback = snapshot["timing"]["feedback"]
        assert feedback["elapsedMs"] <= feedback["limitMs"] == manifest["feedbackLimitMs"]
        measurement = decision["retainedMeasurement"]
        files = measurement["files"]
        assert {file["path"]: file["rawTokens"] for file in files} == {
            file["file"]: file["tokens"] for file in snapshot["source"]["files"]
        }
        assert len(files) == len(snapshot["source"]["files"])
        assert sum(x["rawTokens"] for x in files) == measurement["rawTokens"]
        assert sum(x["chargedThousandths"] for x in files) == measurement["chargedThousandths"]
        assert sum(x["rawTokens"] for x in files if "canonical" in x) == measurement["derivedTokens"]
        assert decision["retained"] == measurement["rawTokens"]
        assert (measurement["chargedThousandths"] + 999) // 1000 == measurement["units"]
        gate_charge = (decision.get("retainedCost") or {}).get("units", decision["retained"])
        assert gate_charge == measurement["units"]
        assert decision["requiredReduction"] == max(0, gate_charge - decision["ceiling"])
        assert len(decision["violations"]) == int(decision["status"] == "reject")
        assert all(x.startswith(("Retained size exceeds ceiling by ", "Retained cost exceeds ceiling by ")) for x in decision["violations"])
        attribution = {}
        for file in files:
            grouping = attribution.setdefault(file["reason"], {"files": 0, "rawTokens": 0, "chargedThousandths": 0})
            grouping["files"] += 1
            grouping["rawTokens"] += file["rawTokens"]
            grouping["chargedThousandths"] += file["chargedThousandths"]
            if mode == "weighted":
                role = roles.get(file["path"], {})
                assert file["weight"] == {"instructions": 1500, "content": 250}.get(role.get("role"), 1000)
                if role:
                    assert file["role"] == role["role"]
                if "canonical" in role:
                    canonical = role["canonical"]
                    assert file["canonical"] == {"path": canonical, "digest": roles[canonical]["sha256"]}
                    assert file["chargedThousandths"] == 0
                else:
                    assert "canonical" not in file
                    assert file["chargedThousandths"] == file["rawTokens"] * file["weight"]
            else:
                assert file["weight"] == 1000 and "canonical" not in file
        runs[mode] = {
            "exit": status,
            "reportSha256": sha256(report_path.read_bytes()),
            "observedAt": report["observedAt"],
            "requiredAndPassed": len(plan),
            "decision": {key: value for key, value in decision.items() if key != "retainedMeasurement"},
            "measurement": {key: value for key, value in measurement.items() if key != "files"},
            "attribution": attribution,
            "feedback": feedback,
            "evidenceElapsedMs": evidence["elapsedMs"],
            "commandElapsedMs": report["timing"]["elapsedMs"],
            "scope": snapshot["retainedInventory"]["scope"],
            "policy": snapshot["retainedInventory"]["policy"],
            "budgetPolicy": snapshot["retainedInventory"]["budgetPolicy"],
            "replayBasis": snapshot["retainedInventory"]["replayBasis"],
            "classification": snapshot["retainedInventory"]["classification"],
            "lexical": snapshot["retainedInventory"]["lexical"],
            "fingerprint": snapshot["fingerprint"],
            "identity": snapshot["identity"],
            "verification": snapshot["verification"],
        }
        reports[mode] = report

    raw, weighted = (reports[mode]["snapshot"] for mode in ("raw", "weighted"))
    for key in ("source", "contracts", "ancestry", "unrooted", "intent", "analysis", "identity", "verification"):
        assert raw[key] == weighted[key], key
    assert raw["evidence"]["checks"] == weighted["evidence"]["checks"]
    for key in ("files", "scope", "replayBasis", "classification", "lexical"):
        assert raw["retainedInventory"][key] == weighted["retainedInventory"][key], key
    assert runs["raw"]["measurement"]["model"] == "raw-v1"
    assert runs["weighted"]["measurement"]["model"] == "weighted-v2"
    assert runs["raw"]["measurement"]["rawTokens"] == runs["weighted"]["measurement"]["rawTokens"]
    assert runs["raw"]["decision"]["surface"] == runs["weighted"]["decision"]["surface"] == 91
    assert runs["raw"]["decision"]["ceiling"] == runs["weighted"]["decision"]["ceiling"]

    weighted_checkpoint = load("weighted-checkpoint.json")["checkpoints"][0]
    assert weighted_checkpoint["revision"] == CANDIDATE
    assert weighted_checkpoint["reportDigest"] == runs["weighted"]["reportSha256"]
    for replay in ("budget-only", "full-config"):
        archive = load(f"archive-replay-{replay}.json")
        assert archive["authority"] == "advisory" and archive["comparison"]["mode"] == replay
        checkpoint = archive["checkpoints"][0]
        assert checkpoint["revision"] == CANDIDATE
        assert checkpoint["reportDigest"] == runs["raw"]["reportSha256"]
        assert checkpoint["verification"] == weighted_checkpoint["verification"]
        assert checkpoint["authorization"] == weighted_checkpoint["authorization"]
        actual = checkpoint["actual"]
        assert all(actual[key] == runs["raw"]["decision"][key] for key in ("status", "retained", "ceiling", "surface", "requiredReduction"))
        projected = archive["comparison"]["records"][0]
        assert projected["retained"] == runs["weighted"]["measurement"]["units"]
        for projected_key, observed_key in (("surface", "surface"), ("allowance", "ceiling"), ("overage", "requiredReduction")):
            assert projected[projected_key] == runs["weighted"]["decision"][observed_key]
        assert projected["derivedTokens"] == runs["weighted"]["measurement"]["derivedTokens"]
    write("comparison.json", {"provenance": manifest, "runs": runs})
    print(json.dumps(runs))


if __name__ == "__main__":
    {"prepare": prepare, "reconcile": reconcile}[sys.argv[1]]()
