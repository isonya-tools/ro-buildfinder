// 全ツール共通の読み(yomi.js / yomi.json)で、ひらがな・カタカナ検索ができるようにする。読めないときは元の名前一致だけで動く
(function () {
	'use strict';
	if (window.ROYomi) window.ROYomi.load();
	window.roNameHit = function (name, q) {
		return String(name).includes(q) || !!(q && window.ROYomi && window.ROYomi.match(String(name), q));
	};
	if (window.TomSelect && !window.TomSelect.prototype.__roYomi) {
		const proto = window.TomSelect.prototype, search = proto.search;
		proto.__roYomi = true;
		proto.search = function (query) {
			if (!this.settings.score) {
				this.settings.score = function (q) {
					const base = this.getScoreFunction(q), label = this.settings.labelField;
					return item => base(item) || (q && window.ROYomi && window.ROYomi.match(String(item[label]), q) ? 0.01 : 0);
				};
			}
			return search.call(this, query);
		};
	}
})();
