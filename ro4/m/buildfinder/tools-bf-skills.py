"""スキルの説明 bf-skills.json を、アイテムDB(ro_db.sqlite の skill 表＝公式ツールの内容)から作り直す.
同じ日本語名のスキルが複数あるときは、今の bf-skills.json と同じコードのものを使う。DBに無い名前は今の内容を残す。
使い方: python tools-bf-skills.py <ro_db.sqlite>
"""
import json, os, sqlite3, sys

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bf-skills.json")
s = json.load(open(path, encoding="utf-8"))
db = sqlite3.connect("file:" + sys.argv[1].replace("\\", "/") + "?mode=ro", uri=True)
add = upd = 0
for code, jname, q, m, t, d, e, cast in db.execute("select name,jname,require,max_lv,type,content,effect,cast_json from skill order by name"):
	key = "".join((jname or "").split())
	if not key or (key in s and s[key]["c"] != code): continue
	c = json.loads(cast or "{}")
	n = {"c": code, "q": q or "", "m": m or "", "t": t or "", "d": d or "", "e": e or "",
		"lv": c.get("スキルLv") or [], "cf": c.get("固定詠唱時間"), "cv": c.get("変動詠唱時間"), "ct": c.get("再使用待機時間"), "dl": c.get("スキルディレイ")}
	# 段落の空行だけの違いは、今の行分けを残す
	if key in s and "".join(s[key]["e"].split()) == "".join(n["e"].split()): n["e"] = s[key]["e"]
	if key not in s: add += 1
	elif s[key] != n: upd += 1
	else: continue
	s[key] = n
json.dump(s, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("追加", add, "更新", upd, "合計", len(s))
