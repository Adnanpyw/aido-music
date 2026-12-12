"""Sahte yt-dlp — testler için. `python -m yt_dlp ...` çağrılarını taklit eder.
Yalnızca AİDO testlerinde PYTHONPATH ile devreye girer; gerçek ağa çıkmaz."""
import json
import sys

VERSION = "2024.01.01"


def _search(q):
    return {
        "_type": "playlist",
        "entries": [
            {
                "id": "vid00000001",
                "title": "Sahte Şarkı 1",
                "uploader": "Sahte Kanal",
                "duration": 61,
            },
            {
                "id": "vid00000002",
                "title": "Sahte Şarkı 2",
                "channel": "Başka Kanal",
                "duration": 125.4,
            },
            {"title": "kanal sonucu, id yok"},
        ],
    }


def _video(vid):
    return {
        "id": vid,
        "title": "Sahte Video",
        "formats": [
            {"url": "https://cdn.example/audio139.m4a", "vcodec": "none", "acodec": "mp4a", "ext": "m4a", "abr": 48, "mimeType": "audio/mp4"},
            {"url": "https://cdn.example/audio140.m4a", "vcodec": "none", "acodec": "mp4a", "ext": "m4a", "abr": 128, "mimeType": "audio/mp4"},
            {"url": "https://cdn.example/audio251.webm", "vcodec": "none", "acodec": "opus", "ext": "webm", "abr": 160, "mimeType": "audio/webm"},
            {"url": "https://cdn.example/prog18.mp4", "vcodec": "avc1", "acodec": "mp4a", "ext": "mp4", "height": 360, "mimeType": "video/mp4"},
            {"url": "https://cdn.example/prog22.mp4", "vcodec": "avc1", "acodec": "mp4a", "ext": "mp4", "height": 720, "mimeType": "video/mp4"},
            {"url": "https://cdn.example/prog22b.mp4", "vcodec": "avc1", "acodec": "mp4a", "ext": "mp4", "height": 720, "mimeType": "video/mp4"},
            {"url": "https://cdn.example/vid136.mp4", "vcodec": "avc1", "acodec": "none", "ext": "mp4", "height": 720, "mimeType": "video/mp4"},
            {"url": "https://cdn.example/vid137.mp4", "vcodec": "avc1", "acodec": "none", "ext": "mp4", "height": 1080, "mimeType": "video/mp4"},
            {"vcodec": "avc1", "acodec": "none", "ext": "mp4", "height": 2160},
        ],
    }


def main(argv):
    if "--version" in argv:
        print(VERSION)
        return 0
    if "-J" in argv or "--dump-single-json" in argv:
        target = argv[-1]
        if "search" in target or target.startswith("ytsearch"):
            print(json.dumps(_search(target)))
        else:
            vid = target.split("v=")[-1]
            print(json.dumps(_video(vid)))
        return 0
    print("{}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
