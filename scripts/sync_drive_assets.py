#!/usr/bin/env python3
"""
Phonics Tree · Google Drive 素材索引、下載與 FSB5 -> OGG 批次轉檔工具

使用方式：
  1. 建立 92 課完整單字與檔案 ID 清單（支援斷點續傳）：
     python3 scripts/sync_drive_assets.py index --accent uk
     python3 scripts/sync_drive_assets.py index --accent both

  2. 下載嘴型影片（全部 368 支，已存在會自動跳過）：
     python3 scripts/sync_drive_assets.py download-videos

  3. 下載並將 .fsb（FSB5 Vorbis）批次轉成瀏覽器可播的 .ogg：
     python3 scripts/sync_drive_assets.py sync-audio --accent uk --sessions 1-3
     python3 scripts/sync_drive_assets.py sync-audio --accent both --sessions all

  4. 根據已匯出的清單更新網頁端 1,328 字資料檔 (web/data/drive_words.json)：
     python3 scripts/sync_drive_assets.py export-web-data
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MANIFEST_DIR = ROOT_DIR / "scripts" / "manifest"
CACHE_FSB_DIR = ROOT_DIR / "scripts" / "cache_fsb"
WEB_DATA_DIR = ROOT_DIR / "web" / "data"
WEB_VIDEOS_DIR = ROOT_DIR / "web" / "assets" / "videos"
WEB_AUDIO_DIR = ROOT_DIR / "web" / "assets" / "audio"

CATALOG_PATH = MANIFEST_DIR / "sessions_catalog.json"

DRIVE_FOLDERS = {
    "uk": "1UCoI3WuPBG0nMlJp7Pt19GrYvk8ZdraZ",
    "us": "10rJ-f_3XXUisLLvGYiLr7vlTx23ObUqS",
    "videos": "1S6-rYwfrgh6jtP_HXFkZ-c3_F-P-Sd1E",
}


def run_gdrive(args, retries=5):
    """Run gdrive CLI with exponential backoff on rate limits."""
    cmd = ["gdrive"] + args
    for attempt in range(retries):
        proc = subprocess.run(cmd, capture_output=True, text=True)
        if proc.returncode == 0:
            return proc.stdout
        err = (proc.stderr or "") + (proc.stdout or "")
        if "RATE_LIMIT_EXCEEDED" in err or "rateLimitExceeded" in err or "429" in err:
            wait = min(60, 4 * (2 ** attempt))
            print(f"  [Rate limit] 等待 {wait} 秒後重試 ({attempt + 1}/{retries})...", flush=True)
            time.sleep(wait)
            continue
        raise RuntimeError(f"gdrive 失敗: {' '.join(cmd)}\n{err.strip()}")
    raise RuntimeError(f"gdrive 重試次數已滿: {' '.join(cmd)}")


def load_json(path, default=None):
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {} if default is None else default


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def ensure_parent_manifests():
    MANIFEST_DIR.mkdir(parents=True, exist_ok=True)
    for key, filename in [("uk", "uk_folders.json"), ("us", "us_folders.json"), ("videos", "videos.json")]:
        p = MANIFEST_DIR / filename
        if not p.exists():
            print(f"正在列出 Google Drive {key} 目錄...", flush=True)
            out = run_gdrive(["readonly", "ls", DRIVE_FOLDERS[key], "--max", "0", "--json"])
            p.write_text(out, encoding="utf-8")


def cmd_index(args):
    ensure_parent_manifests()
    catalog = load_json(CATALOG_PATH, {"uk": {}, "us": {}})
    accents = ["uk", "us"] if args.accent == "both" else [args.accent]

    for accent in accents:
        folders = load_json(MANIFEST_DIR / f"{accent}_folders.json", [])
        folders = sorted(folders, key=lambda x: x["name"])
        catalog.setdefault(accent, {})

        total = len(folders)
        for i, folder in enumerate(folders, 1):
            name = folder["name"]
            if name in catalog[accent] and not args.force:
                continue
            print(f"[{accent.upper()} {i}/{total}] 索引 {name} ...", flush=True)
            out = run_gdrive(["readonly", "ls", folder["id"], "--max", "0", "--json"])
            files = json.loads(out)
            catalog[accent][name] = {
                "folderId": folder["id"],
                "files": [
                    {"id": f["id"], "name": f["name"], "size": int(f.get("size") or 0)}
                    for f in sorted(files, key=lambda x: x["name"])
                ],
            }
            save_json(CATALOG_PATH, catalog)
            time.sleep(args.delay)

    print(f"索引完成！清單已存至 {CATALOG_PATH}")
    cmd_export_web_data(args)


def parse_session_files(files):
    """Split a session's .fsb files into (promptAudioName, practiceWords[])."""
    stems = [Path(f["name"]).stem for f in files if f["name"].lower().endswith(".fsb")]
    # Prompt file pattern: <spelling>in<keyword>, e.g., aincage, brinbread, dgeinhedge
    # Usually the only file containing "in" that matches spelling+in+keyword (often longest or starts with target)
    prompt = None
    words = []
    # Heuristic: detect prompt file by checking if stem matches <1-3 letters>in<word> and isn't a normal short word
    # More reliably, we match against known 92 prompt names if available, otherwise fallback heuristic.
    for s in stems:
        if s in KNOWN_PROMPTS:
            prompt = s
        else:
            words.append(s)

    if prompt is None and stems:
        # Fallback: first stem containing 'in' with length >= 6
        candidates = [s for s in stems if "in" in s and len(s) >= 6]
        if candidates:
            prompt = candidates[0]
            words = [s for s in stems if s != prompt]

    return prompt, sorted(words)


# All 92 exact promptAudioNames (<spelling>in<keyword>)
KNOWN_PROMPTS = {
    "chinchurch", "ckintrack", "flinflag", "gingate", "hinhouse", "owintown", "shinshed", "slinslide",
    "swinswing", "thrinthirone", "thrinthone", "thrinthrone", "zinzoo",
    "arincar", "clinclip", "dindart", "nkinplank", "pinpin", "sinsack", "scrinscrew", "spinspade",
    "sprinspring", "squinsquare", "vinvan", "xinbox",
    "ewindew", "ooinmoon", "sminsmoke", "sninsnow",
    "kinking", "minman", "prinprince", "quinqueen", "twintwin", "yinbaby",
    "ainbat", "awinpaw", "crincrab", "frinfrog", "gringrub", "irinbird", "oindog", "owincrow",
    "rinrat", "winwing", "whinwhale",
    "aincage", "aiinstain", "binbed", "finfan", "glinglass", "iinbin", "iinpipe", "jinjug",
    "linlamp", "oainsoap", "ooinbook", "oyintoy", "phinphone", "tintable", "uinflute",
    "ayinbay", "dgeinhedge", "ntinmint", "oiinsoil", "ouinsprout", "plinplant", "sinrose",
    "stinstick", "strinstream", "trintree",
    "blinblanket", "cincap", "drindress", "earinpearl", "gingem", "kninknitting", "nginring",
    "scinscarf", "skinskir", "skinskirt",
    "eainhead", "earintear", "eeinfeet", "ighinthigh", "ninnose", "ndinhand",
    "auinsauce", "brinbread", "einegg", "eainbean", "oinbone", "orincorn", "uinnut", "yinyolk",
}


def cmd_export_web_data(args):
    catalog = load_json(CATALOG_PATH, {"uk": {}, "us": {}})
    source = catalog.get("uk") or catalog.get("us") or {}
    if not source:
        print("尚未建立 sessions_catalog.json，請先執行 index。", file=sys.stderr)
        return

    by_prompt = {}
    total_words = 0
    for session_name, info in sorted(source.items()):
        m = re.search(r"(\d+)", session_name)
        session_num = int(m.group(1)) if m else 0
        prompt, words = parse_session_files(info.get("files", []))
        if prompt:
            by_prompt[prompt] = {
                "sessionNumber": session_num,
                "sessionFolder": session_name,
                "promptAudioName": prompt,
                "words": words,
            }
            total_words += len(words)

    # Also scan locally downloaded webm videos so the frontend knows what's available
    local_videos = []
    if WEB_VIDEOS_DIR.exists():
        local_videos = sorted([p.name for p in WEB_VIDEOS_DIR.glob("*.webm")])

    payload = {
        "sessionCount": len(by_prompt),
        "totalWords": total_words,
        "sessionsByPrompt": by_prompt,
        "localVideos": local_videos,
    }
    out_path = WEB_DATA_DIR / "drive_words.json"
    save_json(out_path, payload)
    print(f"已產出 {out_path}（{len(by_prompt)} 課、共 {total_words} 個練習單字、{len(local_videos)} 支本機影片）")


def cmd_download_videos(args):
    ensure_parent_manifests()
    videos = load_json(MANIFEST_DIR / "videos.json", [])
    WEB_VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

    count = 0
    for i, v in enumerate(videos, 1):
        out_file = WEB_VIDEOS_DIR / v["name"]
        if out_file.exists() and out_file.stat().st_size > 0:
            continue
        if args.limit and count >= args.limit:
            break
        print(f"[Video {i}/{len(videos)}] 下載 {v['name']} ...", flush=True)
        run_gdrive(["readonly", "download", v["id"], "--out", str(out_file)])
        count += 1
        time.sleep(0.15)

    print(f"嘴型影片下載完成（本次新增 {count} 支）。")
    if CATALOG_PATH.exists():
        cmd_export_web_data(args)


def convert_fsb_to_ogg(fsb_path: Path, ogg_path: Path) -> bool:
    """Convert an FSB5 (Vorbis) file to browser-playable .ogg."""
    ogg_path.parent.mkdir(parents=True, exist_ok=True)

    # Method 1: python-fsb5 (direct FSB5 Vorbis -> Ogg rebuild)
    try:
        import fsb5  # type: ignore

        fsb = fsb5.load(fsb_path.read_bytes())
        if fsb.samples:
            rebuilt = fsb.rebuild_sample(fsb.samples[0])
            ogg_path.write_bytes(rebuilt)
            return True
    except ImportError:
        pass
    except Exception as e:
        print(f"  [fsb5 轉換警告] {fsb_path.name}: {e}", flush=True)

    # Method 2: vgmstream-cli + ffmpeg
    vgm = shutil.which("vgmstream-cli")
    ffmpeg = shutil.which("ffmpeg")
    if vgm and ffmpeg:
        tmp_wav = ogg_path.with_suffix(".tmp.wav")
        try:
            subprocess.run([vgm, "-o", str(tmp_wav), str(fsb_path)], check=True, capture_output=True)
            subprocess.run(
                [ffmpeg, "-y", "-i", str(tmp_wav), "-c:a", "libvorbis", "-q:a", "4", str(ogg_path)],
                check=True,
                capture_output=True,
            )
            return True
        finally:
            if tmp_wav.exists():
                tmp_wav.unlink()

    return False


def parse_session_range(spec: str):
    if spec == "all":
        return set(range(1, 93))
    result = set()
    for part in spec.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-", 1)
            result.update(range(int(a), int(b) + 1))
        elif part:
            result.add(int(part))
    return result


def cmd_sync_audio(args):
    if not CATALOG_PATH.exists():
        print("尚未建立 sessions_catalog.json，請先執行 index。", file=sys.stderr)
        sys.exit(1)

    catalog = load_json(CATALOG_PATH)
    target_sessions = parse_session_range(args.sessions)
    accents = ["uk", "us"] if args.accent == "both" else [args.accent]

    converted = 0
    failed = 0

    for accent in accents:
        accent_map = catalog.get(accent, {})
        for session_name, info in sorted(accent_map.items()):
            m = re.search(r"(\d+)", session_name)
            s_num = int(m.group(1)) if m else 0
            if s_num not in target_sessions:
                continue

            files = info.get("files", [])
            print(f"[{accent.upper()} {session_name}] 處理 {len(files)} 個音檔...", flush=True)
            for f in files:
                if not f["name"].lower().endswith(".fsb"):
                    continue
                stem = Path(f["name"]).stem
                ogg_out = WEB_AUDIO_DIR / accent / session_name / f"{stem}.ogg"
                if ogg_out.exists() and ogg_out.stat().st_size > 0:
                    continue

                fsb_local = CACHE_FSB_DIR / accent / session_name / f["name"]
                if not fsb_local.exists():
                    fsb_local.parent.mkdir(parents=True, exist_ok=True)
                    run_gdrive(["readonly", "download", f["id"], "--out", str(fsb_local)])
                    time.sleep(0.1)

                ok = convert_fsb_to_ogg(fsb_local, ogg_out)
                if ok:
                    converted += 1
                else:
                    failed += 1
                    if failed == 1:
                        print(
                            "\n[提示] 無法將 .fsb 轉成 .ogg！請安裝以下任一種轉檔工具：\n"
                            "  方案 A（推薦）：pip install python-fsb5\n"
                            "  方案 B：安裝 vgmstream-cli 與 ffmpeg 並加入 PATH\n",
                            file=sys.stderr,
                        )
                        return

    print(f"音檔同步與轉檔完成！本次成功轉換 {converted} 個 .ogg。")


def main():
    parser = argparse.ArgumentParser(description="Phonics Tree Google Drive 素材同步與 FSB5 轉檔工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_idx = sub.add_parser("index", help="建立全部 92 課音檔與單字索引")
    p_idx.add_argument("--accent", choices=["uk", "us", "both"], default="uk")
    p_idx.add_argument("--delay", type=float, default=0.25, help="每個資料夾之間的延遲秒數（避免限流）")
    p_idx.add_argument("--force", action="store_true", help="強制重新抓取所有資料夾")
    p_idx.set_defaults(func=cmd_index)

    p_exp = sub.add_parser("export-web-data", help="產出 web/data/drive_words.json")
    p_exp.set_defaults(func=cmd_export_web_data)

    p_vid = sub.add_parser("download-videos", help="下載全部 368 支 WebM 嘴型影片")
    p_vid.add_argument("--limit", type=int, default=0, help="限制本次下載數量（0 = 全部）")
    p_vid.set_defaults(func=cmd_download_videos)

    p_aud = sub.add_parser("sync-audio", help="下載 .fsb 並轉檔成 .ogg")
    p_aud.add_argument("--accent", choices=["uk", "us", "both"], default="uk")
    p_aud.add_argument("--sessions", default="1-3", help="課別範圍，例如 1-3、1,2,5 或 all")
    p_aud.set_defaults(func=cmd_sync_audio)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
