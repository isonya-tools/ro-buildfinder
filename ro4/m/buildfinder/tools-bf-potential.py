"""スキル欄の「潜在解放」用データ bf-potential.json を作る.
元はエンチャントDBの data.json（sk: スキル→関係する潜在系エンチャ、desc: 説明文）と、先に作った bf-desc.json（整えた説明）。
固定詠唱(f)・CT(c)に関係するものだけ、分けて持つ。s は効果に要るセット相手（「豪傑とセット」なら豪傑）。
使い方: python3 tools-bf-potential.py [data.json]
"""
import json, os, re, sys, unicodedata

src = sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/enchant-db/v2/site/data.json"
d = json.load(open(src, encoding="utf-8"))
here = os.path.dirname(os.path.abspath(__file__))
prev = json.load(open(os.path.join(here, "bf-potential.json"), encoding="utf-8"))
nums = lambda s: sorted(re.findall(r"\d+(?:\.\d+)?|変動詠唱", unicodedata.normalize("NFKC", s)))
def tidy(name, desc):
	"""今の整えた文と数値が同じならそのまま。違う・新しいものは公式の文を使う"""
	old = prev["en"].get(name, {}).get("d", "")
	if old and nums(old) == nums(desc): return old
	desc = re.sub(r"\n?―{3,}\n?", "\n", desc).strip("\n")
	return re.sub(r" - (\d)", r" -\1", desc.replace(" + ", " +"))
sk, en = {}, {}
for name, v in d["sk"].items():
	got = {key: [n for n in (v.get(key) or [[]])[0] if isinstance(n, str)] for key in ("f", "c")}
	if not got["f"] and not got["c"]: continue
	sk[re.sub(r"\s+", "", name)] = got
	for n in got["f"] + got["c"]:
		if n in en: continue
		desc = tidy(n, d["desc"].get(n, ""))
		partners = []
		for head, rest in re.findall(r"\x02(.*?)とセット：\x03?([^\n]*)", desc):
			head = head.strip()
			if head == "次のどれか": partners = [rest.replace("\x03", "").split("／")[0].strip()]
			else: partners = [x.strip() for x in head.split("＋")]
			break
		if not partners:
			m = re.search(r"((?:\[[^\]]+\]、?)+)と共に装備時", desc)
			if m: partners = re.findall(r"\[([^\]]+)\]", m.group(1))
		en[n] = {"d": desc, "s": partners}
json.dump({"sk": sk, "en": en}, open(os.path.join(here, "bf-potential.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(sk), "skills", len(en), "enchants")
