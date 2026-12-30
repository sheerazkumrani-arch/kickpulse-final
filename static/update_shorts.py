"""Adds new YouTube Shorts to the top of shorts.json. Existing entries are never changed."""
import json, re, sys, time, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=UCQvg8cbS3tRqJRS6Kd8mRVw"
NS = {"a": "http://www.w3.org/2005/Atom",
      "yt": "http://www.youtube.com/xml/schemas/2015",
      "m": "http://search.yahoo.com/mrss/"}

def read_feed(xml):
    for e in ET.fromstring(xml).findall("a:entry", NS):
        link = e.find("a:link", NS).get("href", "")
        if "/shorts/" not in link:          # skip long videos
            continue
        item = {"id": e.findtext("yt:videoId", namespaces=NS),
                "title": e.findtext("a:title", namespaces=NS)}
        text = e.findtext("m:group/m:description", default="", namespaces=NS)
        slugs = re.findall(r"kickpulse-final\.vercel\.app/articles/([a-z0-9-]+)", text)
        if slugs:                           # article link in the description
            item["articles"] = list(dict.fromkeys(slugs))
        yield item

def main(path, xml):
    data = json.loads(path.read_text(encoding="utf-8"))
    known = {s["id"] for s in data["shorts"]}
    new = [s for s in read_feed(xml) if s["id"] not in known]
    if new:
        data["shorts"] = new + data["shorts"]
        path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(new)} new short(s) added")

def fetch_feed(tries=5, wait=20):
    """YouTube's feed can fail for a short time, so try a few times before giving up."""
    request = urllib.request.Request(FEED, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(1, tries + 1):
        try:
            return urllib.request.urlopen(request, timeout=30).read()
        except OSError as error:
            print(f"Feed attempt {attempt}/{tries} failed: {error}")
            if attempt == tries:
                raise
            time.sleep(wait)

if __name__ == "__main__":
    main(Path(sys.argv[1]), fetch_feed())
