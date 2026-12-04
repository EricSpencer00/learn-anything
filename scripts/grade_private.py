#!/usr/bin/env python3
"""Claim and grade one assignment using private GitHub contents and a local Docker engine."""
import argparse
import base64
import hashlib
import hmac
import json
import math
import os
import re
import selectors
import subprocess
import tempfile
import time
import uuid
from pathlib import Path
from urllib import error, parse, request


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def call(url, headers, payload=None):
    req = request.Request(url, data=payload, headers=headers)
    with request.build_opener(NoRedirect).open(req, timeout=25) as response:
        data = response.read(2_000_001)
    if len(data) > 2_000_000:
        raise RuntimeError("Response exceeds size limit")
    return json.loads(data)


def github(path, token):
    return call("https://api.github.com" + path, {
        "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
        "User-Agent": "numerical-mastery-grader",
    })


def read_source(job, profile, token):
    repo = job["repo"]
    sha = job["sha"]
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo) or not re.fullmatch("[0-9a-f]{40}", sha):
        raise RuntimeError("Invalid job coordinates")
    if repo not in profile["repositories"]:
        raise RuntimeError("Repository is absent from the runner's local registration")
    base = "/repos/" + repo
    meta = github(base, token)
    if meta["private"] is not True or meta["full_name"].lower() != repo:
        raise RuntimeError("Expected the registered private repository")
    try:
        commit = github(base + "/git/commits/" + sha, token)
    except error.HTTPError as exc:
        if exc.code in (404, 422):
            return None, "Commit could not be found in the registered repository."
        raise
    if commit["sha"] != sha:
        raise RuntimeError("Commit identity mismatch")
    path = profile["entrypoint"]
    if not re.fullmatch(r"[\w./-]+\.py", path) or any(s in ("", ".", "..") for s in path.split("/")):
        raise RuntimeError("Invalid instructor entrypoint")
    try:
        blob = github(base + "/contents/" + parse.quote(path) + "?ref=" + sha, token)
    except error.HTTPError as exc:
        if exc.code == 404:
            return None, "Missing the assignment entrypoint at the submitted commit."
        raise
    if (blob.get("type") != "file" or blob.get("path") != path or blob.get("encoding") != "base64"
            or blob.get("size", 200001) > 200000):
        return None, "Submit one Python file under 200 KB at the assigned path."
    source = base64.b64decode(blob["content"])
    digest = hashlib.sha1(b"blob " + str(len(source)).encode() + b"\0" + source).hexdigest()
    if digest != blob["sha"]:
        raise RuntimeError("Git blob digest mismatch")
    return source, None


def close_enough(actual, expected, rel, absolute):
    if isinstance(expected, bool) or expected is None or isinstance(expected, str):
        return type(actual) is type(expected) and actual == expected
    if type(expected) in (int, float):
        if type(actual) not in (int, float):
            return False
        try:
            return math.isfinite(actual) and math.isclose(actual, expected, rel_tol=rel, abs_tol=absolute)
        except OverflowError:
            return False
    if isinstance(expected, list):
        return isinstance(actual, list) and len(actual) == len(expected) and all(
            close_enough(x, y, rel, absolute) for x, y in zip(actual, expected))
    return isinstance(actual, dict) and actual.keys() == expected.keys() and all(
        close_enough(actual[k], v, rel, absolute) for k, v in expected.items())


def execute(image, source, case):
    name = "academy-" + uuid.uuid4().hex
    argv = ["docker", "run", "--pull=never", "--name", name, "--network=none",
            "--log-driver=none", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
            "--user=65534:65534", "--pids-limit=32", "--memory=96m", "--cpus=0.5",
            "--ulimit", "nofile=64:64", "--tmpfs", "/tmp:rw,noexec,nosuid,size=8m",
            "--mount", "type=bind,src=" + str(source) + ",dst=/submission.py,readonly",
            "-i", "--entrypoint", "python", image, "-IB", "/submission.py"]
    payload = json.dumps(case["input"], allow_nan=False).encode() + b"\n"
    if len(payload) > 4096:
        raise ValueError("Reference case input exceeds 4096 bytes")
    child = subprocess.Popen(argv, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    deadline = time.monotonic() + 15
    output = bytearray()
    try:
        try:
            child.stdin.write(payload)
            child.stdin.close()
        except BrokenPipeError:
            pass
        with selectors.DefaultSelector() as selector:
            selector.register(child.stdout, selectors.EVENT_READ)
            while True:
                remaining = deadline - time.monotonic()
                if remaining <= 0 or not selector.select(remaining):
                    return False
                chunk = os.read(child.stdout.fileno(), 16384)
                if not chunk:
                    break
                output.extend(chunk)
                if len(output) > 65536:
                    return False
        status = child.wait(timeout=max(0.05, deadline-time.monotonic()))
        if status in (125, 126, 127):
            # A candidate can also return these codes. Verify the container actually started.
            info = subprocess.run(["docker", "inspect", "--format", "{{json .State}}", name],
                                  capture_output=True, check=True, timeout=10)
            state = json.loads(info.stdout)
            if state["Error"] or state["Status"] != "exited":
                raise RuntimeError("Container engine failed to run the submission")
        if status != 0:
            return False
        actual = json.loads(output)
        return close_enough(actual, case["expected"], case.get("rtol", 1e-8), case.get("atol", 1e-10))
    except (ValueError, RecursionError, UnicodeError, subprocess.TimeoutExpired):
        return False
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()
        child.stdout.close()
        subprocess.run(["docker", "rm", "-f", name], capture_output=True, timeout=15)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profiles", type=Path)
    parser.add_argument("--self-check", type=Path, metavar="PYTHON_ENTRYPOINT")
    parser.add_argument("--assignment", help="Course/module to use for --self-check")
    args = parser.parse_args()
    profiles = json.loads(args.profiles.read_text())
    image = os.environ["CI_PYTHON_IMAGE"]
    if not re.fullmatch(r"[\w./:-]+@sha256:[0-9a-f]{64}", image):
        raise ValueError("Pin CI_PYTHON_IMAGE to an instructor-reviewed image digest")
    subprocess.run(["docker", "image", "inspect", image], check=True, stdout=subprocess.DEVNULL)
    if args.self_check:
        profile = profiles[args.assignment]
        checks = [execute(image, args.self_check.resolve(), case) for case in profile["cases"]]
        print(json.dumps(checks))
        if not all(checks):
            raise SystemExit(1)
        return
    url = os.environ["ACADEMY_URL"].rstrip("/")
    origin = parse.urlsplit(url)
    if origin.scheme != "https" or not origin.hostname or origin.username or origin.password or origin.query or origin.fragment:
        raise ValueError("ACADEMY_URL must be the HTTPS deployment URL")
    secret = os.environ["CI_GRADER_SECRET"]
    job = call(url+"/api/ci/next", {"Authorization":"Bearer "+secret}, b"")["job"]
    if not job:
        print("Queue empty")
        return
    profile = profiles[job["course"] + "/" + job["module"]]
    cases = profile["cases"]
    if not 1 <= len(cases) <= 24:
        raise ValueError("Specify 1–24 instructor-held reference cases")
    source, feedback = read_source(job, profile, os.environ["GITHUB_READ_TOKEN"])
    score = 0
    if source is not None:
        with tempfile.TemporaryDirectory() as temp:
            file = Path(temp, "submission.py")
            file.write_bytes(source)
            file.chmod(0o444)
            passed = sum(execute(image, file, case) for case in cases)
        score = round(100*passed/len(cases))
        feedback = f"{passed}/{len(cases)} instructor reference cases passed at {job['sha'][:12]}."
    result = {k:job[k] for k in ("id","lease","repo","sha","course","module")}
    body = json.dumps(dict(result, score=score, feedback=feedback), separators=(",",":")).encode()
    stamp = str(int(time.time()))
    sig = hmac.new(secret.encode(), stamp.encode()+b"."+body, hashlib.sha256).hexdigest()
    reply = call(url+"/api/ci/callback", {"X-CI-Time":stamp,"X-CI-Signature":sig,"Content-Type":"application/json"}, body)
    if reply.get("accepted") is not True:
        raise RuntimeError("Grading callback did not accept the result")
    print(job["id"], score, feedback)


if __name__ == "__main__":
    main()
