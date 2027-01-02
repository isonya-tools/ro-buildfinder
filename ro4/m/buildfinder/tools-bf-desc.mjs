// 検索結果のマウスオーバー説明 bf-desc.json を作る
// e: エンチャント（カードID→説明。エンチャントDBの整理済みの説明 data.json の desc、無ければアイテムDB）
// c: カード（カードID→説明。アイテムDB ro_db.sqlite の公式説明を整形）
// i: 装備（アイテムID→説明。エンチャントDBの xd、無ければアイテムDB）
// どれにも無いものは画面側でらとりおの性能データから文章を作る
// 今の bf-desc.json と文字の中身が同じものは、今の行分けのまま残す。公式側に見つからないものも今の内容を残す
// 使い方: node ro4/m/buildfinder/tools-bf-desc.mjs <data.json> <xd.json> <ro_db.sqlite>
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { ItemObjNew } from "../../../engine/equip/item.dat.js";
import { CardObjNew } from "../../../engine/equip/card.dat.js";
import { CARD_KIND_ENCHANT } from "../../../engine/const/EnumCardKind.js";

const file = new URL("bf-desc.json", import.meta.url);
const D = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const XD = D.xd || JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const rows = new DatabaseSync(process.argv[4], { readOnly: true }).prepare("SELECT id, name, desc FROM item WHERE desc IS NOT NULL AND desc <> '' ORDER BY id").all();
const prev = JSON.parse(fs.readFileSync(file, "utf8"));

// 表記の揺れを寄せる（空白・全角英数・スロット表記）
const slotNorm = (s) => String(s).normalize("NFKC").replace(/\s+/g, "").replace(/[＜<>＞]/g, "");
const norm = (s) => slotNorm(String(s).normalize("NFKC").trim().replace(/\[\d\]$/, ""));
// 中身の比較用（空白・区切り線・見出し用の制御文字を除く）
const bare = (s) => String(s).normalize("NFKC").replace(/[\s\x02\x03\x05―─§／/]/g, "");

// エンチャントは今の内容が「精錬値1ごと：」のように整えた文なので、数値と「変動詠唱」の数が同じなら中身も同じとみなす
const facts = (s) => (String(s).normalize("NFKC").match(/\d+(?:\.\d+)?|変動詠唱/g) || []).sort().join();

/** DBの説明（1行1効果、「―――」区切り、§ の後ろが性能欄）→ 画面用。最初の塊が数値を含まない文章なら紹介文として薄く出す */
function fmt(t) {
	const [body, ...spec] = t.split(/\n?§\n?/);
	const secs = body.split(/\n?―{3,}\n?/).map((s) => s.trim()).filter(Boolean)
		.map((s) => s.replace(/ \+ /g, " +").replace(/ - (\d)/g, " -$1"));
	if (secs.length > 1 && !/[+\-%]|\d/.test(secs[0])) secs[0] = secs[0].split("\n").map((l) => l.startsWith("\x05") ? l : "\x05" + l).join("\n");
	return secs.join("\n") + (spec.length ? "\n§\n" + spec.join("\n").trim() : "");
}

const byName = new Map(), bySlot = new Map(), byId = new Map();
for (const x of rows) {
	byId.set(x.id, x);
	if (!bySlot.has(slotNorm(x.name))) bySlot.set(slotNorm(x.name), x);
	if (!byName.has(norm(x.name))) byName.set(norm(x.name), x);
}
const isCard = (x) => /系列\s*:\s*カード/.test(x.desc);
const isEnch = (x) => /系列\s*:\s*エンチャント/.test(x.desc);
const descByName = new Map(Object.entries(D.desc).map(([k, v]) => [norm(k), v]));
const idsByName = new Map(Object.entries(D.ids).map(([k, v]) => [norm(k), v]));
const ridByName = new Map(D.items.filter((x) => x.rid).flatMap((x) => [x.n, ...(x.v || [])].map((n) => [norm(n), x.rid])));

const out = { e: {}, c: {}, i: {}, o: { e: {}, c: {}, i: {} } }; // o: らとりおのID→公式ツールのID（ページへのリンク用）
const stat = { e: [0, 0, 0, 0], c: [0, 0, 0, 0], i: [0, 0, 0, 0] }; // 同じ・更新・新規・説明なし
const log = [];
function put(k, id, name, t, oid) {
	const p = prev[k][id];
	const link = oid ?? prev.o[k][id];
	if (link) out.o[k][id] = link;
	if (!t && !p) { stat[k][3]++; return; }
	const same = p && (!t || bare(p) === bare(t) || (k === "e" && facts(p) === facts(t)));
	out[k][id] = same ? p : t;
	stat[k][same ? 0 : p ? 1 : 2]++;
	if (!same) log.push(`${k} ${id} ${name}\n  前 ${JSON.stringify(p ?? "")}\n  後 ${JSON.stringify(t)}`);
}
for (const c of CardObjNew) {
	if (!c || !c[0] || !c[2] || c[2] === "0" || c[2] === "(カードなし)") continue;
	const id = c[0], k = norm(c[2]);
	if (c[1] === CARD_KIND_ENCHANT) {
		const f = byName.get(k);
		put("e", id, c[2], fmt(descByName.get(k) ?? (f && isEnch(f) ? f.desc : "")), idsByName.get(k));
	} else {
		let f = byId.get(prev.o.c[id]) ?? byName.get(k + "カード") ?? byName.get(k);
		if (f && !isCard(f)) f = null;
		put("c", id, c[2], f && fmt(f.desc), f?.id);
	}
}
for (const x of ItemObjNew) {
	if (!x || !x[0] || !x[8] || x[8] === "0" || /装備なし$/.test(x[8])) continue;
	const k = norm(x[8]);
	const oid = prev.o.i[x[0]] ?? ridByName.get(k);
	let f = oid ? byId.get(oid) : bySlot.get(slotNorm(x[8])) ?? byName.get(k);
	if (f && (isCard(f) || isEnch(f))) f = null;
	put("i", x[0], x[8], fmt(XD[String(oid)] ?? f?.desc ?? ""), oid ?? f?.id);
}
fs.writeFileSync(file, JSON.stringify(out));
if (process.argv[5]) fs.writeFileSync(process.argv[5], log.join("\n") + "\n");
for (const k of ["e", "c", "i"]) console.log(k, `同じ${stat[k][0]} 更新${stat[k][1]} 新規${stat[k][2]} 説明なし${stat[k][3]} リンク${Object.keys(out.o[k]).length}`);
