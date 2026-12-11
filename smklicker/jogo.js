'use strict';
/* =====================================================================
   SMKlicker 4.0 · MOTOR DO JOGO
   ===================================================================== */
const CHAVE_SAVE = 'smklicker_v4';
const CHAVE_ANTIGA = 'smklicker_save';
const DEBUG = /[?&]debug/.test(location.search);

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/"/g, '&quot;');
const UPG = Object.fromEntries(MELHORIAS.map(m => [m.id, m]));
const CONQ = Object.fromEntries(CONQUISTAS.map(c => [c.id, c]));
const ARR = Object.fromEntries(ARRANHADOR.map(a => [a.id, a]));

// ---------------------------------------------------------------------
// ESTADO
// ---------------------------------------------------------------------
function estadoNovo() {
    return {
        nome: 'Padaria do Gatinho',
        paes: 0, run: 0, totalAntes: 0,
        paesClique: 0, paesCliqueTotal: 0, cliques: 0, cliquesTotal: 0,
        qtd: Object.fromEntries(CARGOS.map(c => [c.id, 0])),
        maxQtd: Object.fromEntries(CARGOS.map(c => [c.id, 0])),
        upg: new Set(), liberados: new Set(), conq: new Set(), arr: new Set(),
        bigodesTotal: 0, bigodesGastos: 0, vidas: 0, ppsUltimaVida: 0,
        borboletas: 0, borbFugiu: 0, revoadaPegas: 0, noveloRecorde: 0, comboMaxAtingido: 0,
        vendas: 0, segundos: 0, segundosVida: 0,
        inicioTotal: Date.now(), inicioVida: Date.now(),
        flags: {},
        opcoes: { notacao: 'curta', animacoes: true, negra: true },
        ultimoSave: Date.now()
    };
}
let E = estadoNovo();
const total = () => E.totalAntes + E.run;
const bigodesBanco = () => E.bigodesTotal - E.bigodesGastos;

// estado que não é salvo
let efeitos = [];             // buffs ativos {id, titulo, icone, fim, dur, pps, clique, cargo}
let combo = 0;                // 0..1
let modoVenda = false, modoQtd = 1;
let proxBorb = 0, novelo = null, revoada = null;
let ultimoClique = Date.now();
let pausado = false;          // na tela de renascimento
let precisaLoja = true, precisaCasa = true;

// ---------------------------------------------------------------------
// NÚMEROS
// ---------------------------------------------------------------------
const CURTOS = ['', 'mil', 'mi', 'bi', 'tri', 'qa', 'qi', 'sx', 'sp', 'oc', 'no', 'dc', 'ud', 'dd', 'td', 'qad', 'qid', 'sxd', 'spd', 'ocd', 'nod', 'vg'];
const LONGOS = ['', 'mil', 'milhões', 'bilhões', 'trilhões', 'quatrilhões', 'quintilhões', 'sextilhões', 'septilhões', 'octilhões', 'nonilhões', 'decilhões', 'undecilhões', 'duodecilhões', 'tredecilhões', 'quatuordecilhões', 'quindecilhões', 'sexdecilhões', 'septendecilhões', 'octodecilhões', 'novendecilhões', 'vigintilhões'];
function fmt(n, dec = 0, longo = false) {
    if (!isFinite(n)) return '∞';
    if (n < 0) return '-' + fmt(-n, dec, longo);
    if (n < 1e6) {
        const d = n < 10 ? Math.max(dec, n % 1 ? 1 : 0) : n < 1000 ? dec : 0;
        return n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
    }
    if (E.opcoes.notacao === 'cientifica') { const ex = Math.floor(Math.log10(n)); return `${(n / Math.pow(10, ex)).toFixed(3).replace('.', ',')}e${ex}`; }
    const ex = Math.floor(Math.log10(n) / 3);
    if (ex >= CURTOS.length) { const e2 = Math.floor(Math.log10(n)); return `${(n / Math.pow(10, e2)).toFixed(3).replace('.', ',')}e${e2}`; }
    const v = n / Math.pow(10, ex * 3);
    const txt = v.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    let nome = (longo ? LONGOS : CURTOS)[ex];
    if (longo && v < 2 && ex >= 2) nome = nome.replace('lhões', 'lhão');
    return `${txt} ${nome}`;
}
function fmtTempo(ms) {
    let s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600); s %= 3600; const m = Math.floor(s / 60); s %= 60;
    if (d) return `${d}d ${h}h`; if (h) return `${h}h ${m}min`; if (m) return `${m}min ${s}s`; return `${s}s`;
}

// ---------------------------------------------------------------------
// EFEITOS DO ARRANHADOR E DOS UPGRADES
// ---------------------------------------------------------------------
const temArr = id => E.arr.has(id);
const arrMax = (ef, padrao) => ARRANHADOR.reduce((v, a) => E.arr.has(a.id) && a.efeito === ef ? Math.max(v, a.valor) : v, padrao);
const arrSoma = ef => ARRANHADOR.reduce((v, a) => E.arr.has(a.id) && a.efeito === ef ? v + a.valor : v, 0);
const arrProd = ef => ARRANHADOR.reduce((v, a) => E.arr.has(a.id) && a.efeito === ef ? v * a.valor : v, 1);
const borbProd = ef => [...E.upg].reduce((v, id) => { const u = UPG[id]; return u.efeito.borb === ef || (ef !== 'freqvida' && u.efeito.borb === 'freqvida' && (ef === 'freq' || ef === 'vida')) ? v * u.efeito.valor : v; }, 1);

const descCargo = () => arrMax('descCargo', 0);
const descUpg = () => arrMax('descUpg', 0);
const pctVenda = () => arrMax('venda', VENDA_BASE);
const comboMax = () => arrMax('combo', 2);
const pctOffline = () => arrMax('offline', 0.10);
const horasOffline = () => arrMax('offlineHoras', 24);
const porBigode = () => arrMax('bigode', 0.01) * (temArr('tr5') ? 2 : 1);
const freqBorb = () => borbProd('freq') * arrProd('freq');
const vidaBorb = () => borbProd('vida') * arrProd('vida');
const durBorb = () => borbProd('dur') * arrProd('dur');

// ---------------------------------------------------------------------
// CÁLCULO DA PRODUÇÃO
// ---------------------------------------------------------------------
let C = {};
function calcular() {
    const multCargo = {}, bonusCargo = {};
    CARGOS.forEach(c => { multCargo[c.id] = 1; bonusCargo[c.id] = 0; });
    let receitas = 1, globalMom = 1, multClique = 1, cliquePps = 0, coleira = 0;
    const recMult = arrMax('receitas', 1);
    E.upg.forEach(id => {
        const u = UPG[id], ef = u.efeito;
        if (ef.cargo) multCargo[ef.cargo] *= ef.mult;
        if (ef.treino) bonusCargo[ef.treino] += 0.01 * Math.floor(E.qtd.amassador / 5);
        if (ef.parceria) { const [a, b] = ef.parceria; bonusCargo[a] += 0.01 * E.qtd[b]; bonusCargo[b] += 0.0002 * E.qtd[a]; }
        if (ef.receita) receitas *= 1 + ef.receita * recMult;
        if (ef.global) globalMom *= ef.global;
        if (ef.clique) multClique *= ef.clique;
        if (ef.cliquePps) cliquePps += ef.cliquePps;
        if (ef.coleira) coleira += ef.coleira;
    });
    // efeitos ativos
    let buffPps = 1, buffClique = 1;
    efeitos.forEach(b => {
        if (b.pps) buffPps *= b.pps;
        if (b.clique) buffClique *= b.clique;
        if (b.cargo) multCargo[b.cargo] *= 1 + 0.08 * E.qtd[b.cargo];
    });
    const porCargo = {};
    let base = 0;
    CARGOS.forEach(c => {
        const v = c.pps * E.qtd[c.id] * multCargo[c.id] * (1 + bonusCargo[c.id]);
        porCargo[c.id] = v; base += v;
    });
    const fBigode = 1 + E.bigodesTotal * porBigode();
    const ronrom = E.conq.size;
    const fRonrom = 1 + ronrom * coleira * arrProd('ronrom');
    const fArr = 1 + arrSoma('pps') + arrSoma('ppsClique');
    const fixo = receitas * globalMom * fBigode * fRonrom * fArr;
    const ppsSemBuff = base * fixo;
    const pps = ppsSemBuff * buffPps;
    cliquePps += arrSoma('cliquePps');
    const cliqueBase = (1 * multClique * arrProd('cliqueMult') * (1 + arrSoma('clique') + arrSoma('ppsClique')) + pps * cliquePps) * buffClique;
    C = { porCargo, multCargo, bonusCargo, base, receitas, globalMom, fBigode, fRonrom, fArr, fixo, ppsSemBuff, pps, buffPps, buffClique, cliqueBase, cliquePps, ronrom, coleira, multClique };
}
const valorClique = () => C.cliqueBase * (1 + (comboMax() - 1) * combo);

// ---------------------------------------------------------------------
// PREÇOS, COMPRA E VENDA
// ---------------------------------------------------------------------
function precoCargo(c, n = 1, q = E.qtd[c.id]) {
    const F = FATOR_PRECO;
    return c.custo * Math.pow(F, q) * (Math.pow(F, n) - 1) / (F - 1) * (1 - descCargo());
}
function maxCompravel(c) {
    const F = FATOR_PRECO, p0 = c.custo * Math.pow(F, E.qtd[c.id]) * (1 - descCargo());
    return Math.max(0, Math.floor(Math.log(E.paes * (F - 1) / p0 + 1) / Math.log(F)));
}
function valorVenda(c, n) {
    const F = FATOR_PRECO, q = E.qtd[c.id]; n = Math.min(n, q); if (n <= 0) return 0;
    return c.custo * (1 - descCargo()) * (Math.pow(F, q) - Math.pow(F, q - n)) / (F - 1) * pctVenda();
}
function qtdDoModo(c) {
    if (modoVenda) return modoQtd === 'max' ? E.qtd[c.id] : Math.min(modoQtd, E.qtd[c.id]);
    return modoQtd === 'max' ? Math.max(1, maxCompravel(c)) : modoQtd;
}
function comprarCargo(id) {
    const c = CARGO[id], n = qtdDoModo(c);
    if (modoVenda) {
        if (n <= 0) return;
        const tinha = Object.values(E.qtd).reduce((a, b) => a + b, 0);
        E.paes += valorVenda(c, n); E.qtd[id] -= n; E.vendas += n;
        if (tinha >= 50 && Object.values(E.qtd).every(v => v === 0)) especial('vendeu_tudo');
    } else {
        const p = precoCargo(c, n); if (E.paes < p || n <= 0) return;
        E.paes -= p; E.qtd[id] += n; E.maxQtd[id] = Math.max(E.maxQtd[id], E.qtd[id]);
        som('compra');
    }
    calcular(); precisaLoja = true; precisaCasa = true; atualizarLoja();
}
const precoUpg = u => u.custo * (1 - descUpg());
function reqOk(u) {
    const r = u.req;
    if (r.cargo && E.qtd[r.cargo] < r.qtd) return false;
    if (r.cargo2 && E.qtd[r.cargo2] < r.qtd2) return false;
    if (r.cliques && E.cliques < r.cliques) return false;
    if (r.paesClique && E.paesClique < r.paesClique) return false;
    if (r.run && E.run < r.run) return false;
    if (r.conquistas && E.conq.size < r.conquistas) return false;
    if (r.borboletas && E.borboletas < r.borboletas) return false;
    return true;
}
function verificarLiberacoes() {
    let mudou = false;
    MELHORIAS.forEach(u => { if (!E.upg.has(u.id) && !E.liberados.has(u.id) && reqOk(u)) { E.liberados.add(u.id); mudou = true; } });
    if (mudou) precisaLoja = true;
}
function comprarUpg(id) {
    const u = UPG[id]; if (!u || E.upg.has(id) || !E.liberados.has(id)) return;
    const p = precoUpg(u); if (E.paes < p) return;
    E.paes -= p; E.upg.add(id); E.liberados.delete(id);
    som('upgrade'); esconderTooltip();
    if (['m_miojo1', 'm_miojo2', 'm_miojo3', 'm_miojo4', 'm_miojo5'].every(x => E.upg.has(x))) especial('miojo_buy');
    calcular(); precisaLoja = true; atualizarLoja();
}
function comprarTudo() {
    const lista = [...E.liberados].map(id => UPG[id]).sort((a, b) => precoUpg(a) - precoUpg(b));
    for (const u of lista) { if (E.paes >= precoUpg(u)) { E.paes -= precoUpg(u); E.upg.add(u.id); E.liberados.delete(u.id); } else break; }
    calcular(); precisaLoja = true; atualizarLoja(); som('upgrade');
}

// ---------------------------------------------------------------------
// CLIQUE NO GATINHO
// ---------------------------------------------------------------------
function clicarGatinho(ev) {
    let vezes = 1;
    const chDupla = arrMax('dupla', 0);
    if (chDupla && Math.random() < chDupla) vezes = temArr('pa7') && Math.random() < 0.3 ? 3 : 2;
    combo = Math.min(1, combo + 0.025);
    if (combo >= 1 && !E.flags.combo_max) especial('combo_max');
    const v = valorClique() * vezes;
    E.paes += v; E.run += v; E.paesClique += v; E.paesCliqueTotal += v;
    E.cliques++; E.cliquesTotal++; ultimoClique = Date.now();
    // aqui só entra conta: o visual é juntado e desenhado em efeitosDoClique(), senão um autoclicker trava a página
    visual.valor += v; visual.vezes = Math.max(visual.vezes, vezes);
    visual.x = ev && ev.clientX ? ev.clientX : 0; visual.y = ev && ev.clientY ? ev.clientY : 0;
    if (E.cliques % 150 === 0 && Date.now() - ultimaReacao > 10000) { ultimaReacao = Date.now(); chatReacao('clique'); }
}
const visual = { valor: 0, vezes: 1, x: 0, y: 0, ultimo: 0 };
const MAX_FLUTUANTES = 24;
let ultimaReacao = 0, animGatinho = null;
// chamada uma vez por quadro: no máximo ~12 efeitos por segundo, somando os cliques do intervalo
function efeitosDoClique() {
    const agora = performance.now();
    if (!visual.valor || agora - visual.ultimo < 80) return;
    const { valor, vezes } = visual, x = visual.x || innerWidth / 2, y = visual.y || innerHeight / 2;
    visual.valor = 0; visual.vezes = 1; visual.ultimo = agora;
    if (animGatinho) animGatinho.cancel();
    animGatinho = $('gatinho').firstElementChild.animate([{ transform: 'none' }, { transform: 'scale(.93, .9) translateY(6px)', offset: 0.4 }, { transform: 'none' }], { duration: 160, easing: 'ease' });
    som('clique');
    if ($('flutuantes').childElementCount >= MAX_FLUTUANTES) return;
    flutuar(`+${fmt(valor, 1)}${vezes > 1 ? ` ×${vezes}` : ''}`, x, y, vezes > 1 ? 'dupla' : '');
    if (E.opcoes.animacoes) migalha(x, y);
}
function flutuar(txt, x, y, cls = '') {
    const d = document.createElement('div'); d.className = `flutua ${cls}`; d.textContent = txt;
    d.style.left = `${x + (Math.random() * 40 - 20)}px`; d.style.top = `${y - 20}px`;
    $('flutuantes').appendChild(d); setTimeout(() => d.remove(), 1000);
}
function migalha(x, y) {
    const d = document.createElement('div'); d.className = 'migalha'; d.textContent = Math.random() < 0.15 ? '🥐' : '🍞';
    const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 70;
    d.style.left = `${x}px`; d.style.top = `${y}px`;
    d.style.setProperty('--dx', `${Math.cos(ang) * dist}px`); d.style.setProperty('--dy', `${Math.sin(ang) * dist - 40}px`);
    $('flutuantes').appendChild(d); setTimeout(() => d.remove(), 800);
}

// ---------------------------------------------------------------------
// BORBOLETA DOURADA
// ---------------------------------------------------------------------
function agendarBorboleta() {
    const s = (240 + Math.random() * 480) / freqBorb();
    proxBorb = Date.now() + (DEBUG ? 4000 : s * 1000);
}
function criarBorboleta(opc = {}) {
    const negra = !opc.elo && UPG.b_negra && E.upg.has('b_negra') && E.opcoes.negra && Math.random() < 0.3;
    const b = document.createElement('button');
    b.className = `borboleta-dourada${negra ? ' negra' : ''}${opc.elo ? ' elo' : ''}`;
    b.setAttribute('aria-label', negra ? 'Borboleta Negra' : 'Borboleta Dourada');
    b.innerHTML = `<span>${negra ? '🖤' : '🦋'}</span>`;
    const area = document.body.getBoundingClientRect();
    b.style.left = `${8 + Math.random() * (area.width - 110)}px`;
    b.style.top = `${80 + Math.random() * (innerHeight - 200)}px`;
    const vida = (opc.elo ? 3 : 12) * vidaBorb() * 1000;
    const timer = setTimeout(() => { b.classList.add('fugindo'); setTimeout(() => b.remove(), 600); if (opc.elo) fimNovelo(); else { E.borbFugiu++; if (E.borbFugiu >= 7) especial('perdeu7'); chatReacao('perdeu'); } }, vida);
    b.onclick = ev => { clearTimeout(timer); b.remove(); if (opc.elo) eloNovelo(ev); else pegarBorboleta(negra, ev); };
    $('borboletas').appendChild(b);
}
function sortearEfeito(negra) {
    const sorte = E.upg.has('b_sorte') ? 0.5 : 1;
    const lista = EFEITOS_BORBOLETA.map(e => {
        let p = negra ? e.pesoNegra : e.peso;
        if (e.ruim) p *= sorte;
        if (e.id === 'revoada') p *= arrMax('revoada', 1);
        if (e.id === 'zoomies' && !CARGOS.some(c => E.qtd[c.id] > 0)) p = 0;
        if (e.id === 'novelo' && novelo) p = 0;
        if (e.id === 'revoada' && revoada) p = 0;
        return [e, p];
    }).filter(([, p]) => p > 0);
    let r = Math.random() * lista.reduce((s, [, p]) => s + p, 0);
    for (const [e, p] of lista) { r -= p; if (r <= 0) return e; }
    return lista[0][0];
}
function pegarBorboleta(negra, ev) {
    E.borboletas++;
    const e = sortearEfeito(negra);
    const forte = temArr('bo8');
    const x = ev.clientX, y = ev.clientY;
    let texto = e.texto;
    if (e.tipo === 'buff') {
        let pps = e.pps; if (e.id === 'ronronada' && forte) pps = 8;
        addEfeito({ id: e.id, titulo: e.titulo, dur: e.dur * (e.ruim ? 1 : durBorb()), pps, clique: e.clique });
        if (e.id === 'ronronada' && pps !== 6) texto = `Produção x${pps} por ${Math.round(e.dur * durBorb())} segundos.`;
    } else if (e.tipo === 'fornada') {
        const m = borbProd('fornada') * (forte ? 1.5 : 1);
        const ganho = Math.min(E.paes * 0.12 * m, C.ppsSemBuff * 720 * m * C.buffPps) + 13;
        ganhar(ganho); texto = `+${fmt(ganho)} pãezinhos!`; flutuar(`+${fmt(ganho)}`, x, y, 'ouro');
        E.flags.fornadas = (E.flags.fornadas || 0) + 1;
    } else if (e.tipo === 'zoomies') {
        const donos = CARGOS.filter(c => E.qtd[c.id] > 0); const c = donos[Math.floor(Math.random() * donos.length)];
        addEfeito({ id: 'zoomies', titulo: `💨 Zoomies: ${c.plural}`, dur: e.dur * durBorb(), cargo: c.id });
        texto = `${c.plural} enlouqueceram! +${fmt(8 * E.qtd[c.id])}% de produção deles por ${Math.round(e.dur * durBorb())} s.`;
    } else if (e.tipo === 'novelo') {
        novelo = { elos: 0, total: 0 }; setTimeout(() => criarBorboleta({ elo: true }), 700);
    } else if (e.tipo === 'revoada') {
        iniciarRevoada(e.dur * durBorb());
    } else if (e.tipo === 'perda') {
        const perda = Math.min(E.paes * 0.05, C.ppsSemBuff * 900); E.paes -= perda; texto = `Perdeu ${fmt(perda)} pãezinhos.`;
        flutuar(`-${fmt(perda)}`, x, y, 'ruim');
    }
    if (e.id === 'boladepelo') especial('bola_pelo');
    banner(e.titulo, texto, e.ruim ? 'ruim' : negra ? 'negra' : '');
    chatReacao(e.id);
    som(e.ruim ? 'ruim' : 'borboleta');
    if (efeitos.some(b => b.id === 'ronronada') && efeitos.some(b => b.id === 'patada')) especial('ronronada_patada');
    if (!opcEloAtivo() && Math.random() < arrMax('gemea', 0)) setTimeout(() => criarBorboleta(), 1500);
    calcular(); verificarLiberacoes();
}
const opcEloAtivo = () => !!novelo;
function addEfeito(b) {
    efeitos = efeitos.filter(x => x.id !== b.id);
    b.fim = Date.now() + b.dur * 1000; efeitos.push(b); calcular();
}
function ganhar(v) { E.paes += v; E.run += v; }
function eloNovelo(ev) {
    if (!novelo) return;
    novelo.elos++;
    const v = Math.min(C.ppsSemBuff * 60 * Math.pow(3, novelo.elos - 1) + 7 * Math.pow(7, novelo.elos), E.paes * 0.5 + 1e3, C.ppsSemBuff * 6 * 3600 + 1e4);
    ganhar(v); novelo.total += v; E.noveloRecorde = Math.max(E.noveloRecorde, novelo.elos);
    flutuar(`🧶 +${fmt(v)}`, ev.clientX, ev.clientY, 'ouro');
    if (novelo.elos >= 10) especial('novelo10');
    som('borboleta');
    if (Math.random() < 0.1 + 0.04 * novelo.elos) return fimNovelo();
    setTimeout(() => criarBorboleta({ elo: true }), 400);
}
function fimNovelo() {
    if (!novelo) return;
    banner('🧶 O novelo acabou!', `${novelo.elos} elos · +${fmt(novelo.total)} pãezinhos no total.`);
    novelo = null;
}
function iniciarRevoada(dur) {
    revoada = { fim: Date.now() + dur * 1000, pegas: 0 };
    const gerar = () => {
        if (!revoada || Date.now() > revoada.fim) { if (revoada) banner('🦋 Fim da Revoada', `Você pegou ${revoada.pegas} borboletinhas.`); revoada = null; return; }
        const b = document.createElement('button'); b.className = 'borboletinha'; b.textContent = '🦋';
        b.style.left = `${Math.random() * (innerWidth - 40)}px`; b.style.setProperty('--dur', `${2.5 + Math.random() * 2}s`);
        b.onclick = ev => { b.remove(); const v = C.ppsSemBuff * (2 + Math.random() * 6) + 5; ganhar(v); revoada.pegas++; E.revoadaPegas++; flutuar(`+${fmt(v)}`, ev.clientX, ev.clientY, 'ouro'); if (revoada.pegas >= 30) especial('revoada30'); };
        $('borboletas').appendChild(b); setTimeout(() => b.remove(), 4800);
        setTimeout(gerar, 180 + Math.random() * 250);
    };
    gerar();
}

// ---------------------------------------------------------------------
// CONQUISTAS
// ---------------------------------------------------------------------
function especial(id) { E.flags[id] = true; verificarConquistas(); }
function condOk(c) {
    const k = c.cond;
    if (k.total) return total() >= k.total;
    if (k.pps) return C.pps >= k.pps;
    if (k.cargo) return E.qtd[k.cargo] >= k.qtd;
    if (k.cliques) return E.cliquesTotal >= k.cliques;
    if (k.paesClique) return E.paesCliqueTotal >= k.paesClique;
    if (k.borboletas) return E.borboletas >= k.borboletas;
    if (k.upgrades) return E.upg.size >= k.upgrades;
    if (k.cargosTotal) return Object.values(E.qtd).reduce((a, b) => a + b, 0) >= k.cargosTotal;
    if (k.umDeCada) return CARGOS.every(c => E.qtd[c.id] > 0);
    if (k.vidas) return E.vidas >= k.vidas;
    if (k.bigodes) return E.bigodesTotal >= k.bigodes;
    if (k.especial) return !!E.flags[k.especial];
    return false;
}
function verificarConquistas() {
    // condições especiais que dependem do estado
    if (Date.now() - ultimoClique > 3600e3) E.flags.parado = true;
    if (new Date().getHours() === 0) E.flags.meia_noite = true;
    if (E.run >= 1e6 && CARGOS.every(c => c.id === 'amassador' || E.qtd[c.id] === 0) && E.qtd.amassador > 0) E.flags.um_so = true;
    if (E.run >= 1e9 && E.cliques <= 15) E.flags.sem_clique = true;
    if (ARRANHADOR.every(a => E.arr.has(a.id))) E.flags.arranhador_tudo = true;
    let nova = null;
    CONQUISTAS.forEach(c => { if (!E.conq.has(c.id) && condOk(c)) { E.conq.add(c.id); nova = c; toast(c); } });
    if (nova) { calcular(); verificarLiberacoes(); }
}
function toast(c) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<span class="toast-ico">${fig(c)}</span><div><small>Conquista${c.secreta ? ' secreta' : ''}! +1 Ronrom</small><strong>${c.nome}</strong></div>`;
    $('toasts').appendChild(t); setTimeout(() => t.classList.add('sai'), 4200); setTimeout(() => t.remove(), 4800);
    som('conquista');
}

// ---------------------------------------------------------------------
// SETE VIDAS (prestígio)
// ---------------------------------------------------------------------
const bigodesPossiveis = (t = total()) => Math.floor(Math.pow(t / 1e12, 0.3));
const bigodesParaGanhar = () => Math.max(0, bigodesPossiveis() - E.bigodesTotal);
const producaoParaBigode = n => Math.pow(n, 1 / 0.3) * 1e12;   // total produzido que rende o n-ésimo Bigode
const nBigodes = n => `${fmt(n)} Bigode${n === 1 ? '' : 's'}`;

async function renascer() {
    const ganho = bigodesParaGanhar();
    if (ganho <= 0) return;
    const ok = await confirmar('🐈‍⬛ Gastar uma vida?',
        `Você perde os pãezinhos, cargos e upgrades desta vida, mas ganha <strong class="ouro">+${nBigodes(ganho)}</strong>. Cada Bigode dá +${fmt(porBigode() * 100, 1)}% de produção para sempre e pode ser gasto no Arranhador Celestial.<br><br>Conquistas, Bigodes e o Arranhador ficam.`, 'Renascer');
    if (!ok) return;
    E.ppsUltimaVida = C.ppsSemBuff;
    E.bigodesTotal += ganho; E.vidas++;
    E.totalAntes += E.run; E.run = 0; E.paes = 0; E.paesClique = 0; E.cliques = 0;
    CARGOS.forEach(c => { E.qtd[c.id] = 0; });
    E.upg = new Set(); E.liberados = new Set(); efeitos = []; combo = 0; novelo = null; revoada = null;
    E.inicioVida = Date.now(); E.segundosVida = 0;
    document.querySelectorAll('.borboleta-dourada,.borboletinha').forEach(b => b.remove());
    pausado = true; E.flags.renascendo = true;
    calcular(); verificarConquistas();
    document.body.classList.add("renascendo"); atualizarTopo(); precisaLoja = true; precisaCasa = true;
    abrirArranhador(true);
    salvar();
}
function comecarVida() {
    // bônus de começo de vida
    const n = Math.max(0, ...ARRANHADOR.filter(a => a.efeito === 'cesta' && E.arr.has(a.id)).map(a => a.valor));
    const dar = (ids, q) => ids.forEach(id => { E.qtd[id] = Math.max(E.qtd[id], q); E.maxQtd[id] = Math.max(E.maxQtd[id], E.qtd[id]); });
    const ids = CARGOS.map(c => c.id);
    if (n >= 1) dar(['amassador'], 10);
    if (n >= 2) { dar(['ronronador'], 10); dar(['derrubador'], 5); }
    if (n >= 3) dar(ids.slice(0, 5), 25);
    if (n >= 4) dar(ids.slice(0, 8), 50);
    if (temArr('ce3')) PATINHAS.forEach(p => E.upg.add(p.id));
    if (temArr('ce5')) CARGOS.forEach(c => E.upg.add(`${c.id}_1`));
    if (temArr('pr5') && E.ppsUltimaVida > 0) { E.paes += E.ppsUltimaVida * 420; }
    pausado = false; E.flags.renascendo = false; document.body.classList.remove('renascendo');
    E.ultimoSave = Date.now();
    calcular(); verificarLiberacoes(); precisaLoja = true; precisaCasa = true;
    fecharModal('modal-arranhador');
    banner('🐱 Nova vida!', `Vida nº ${E.vidas + 1}. ${E.bigodesTotal ? `${nBigodes(E.bigodesTotal)} dando +${fmt(E.bigodesTotal * porBigode() * 100, 1)}% de produção.` : ''}`);
    salvar();
}
function nosLiberados(a) { return !a.req || a.req.every(r => E.arr.has(r)); }
function comprarNo(id) {
    const a = ARR[id]; if (!pausado || !a || E.arr.has(id) || !nosLiberados(a) || bigodesBanco() < a.custo) return;
    E.bigodesGastos += a.custo; E.arr.add(id); som('upgrade');
    calcular(); verificarConquistas(); desenharArranhador(); precisaLoja = true; salvar();
}

// ---------------------------------------------------------------------
// LOOP PRINCIPAL
// ---------------------------------------------------------------------
let ultimoTick = Date.now(), acumSeg = 0, acumSave = 0, acumChat = 0, acumNoticia = 0;
function tick() {
    const agora = Date.now();
    const dt = Math.min((agora - ultimoTick) / 1000, 3600); ultimoTick = agora;
    if (pausado) return;
    // efeitos que acabaram
    const antes = efeitos.length; efeitos = efeitos.filter(b => b.fim > agora); if (efeitos.length !== antes) calcular();
    ganhar(C.pps * dt);
    // combo esfria
    combo = Math.max(0, combo - dt * (0.12 / arrMax('comboLento', 1)));
    // borboleta
    if (agora >= proxBorb) { criarBorboleta(); agendarBorboleta(); }
    acumSeg += dt; acumSave += dt; acumChat += dt; acumNoticia += dt;
    if (acumSeg >= 1) { E.segundos += Math.floor(acumSeg); E.segundosVida += Math.floor(acumSeg); acumSeg %= 1; verificarLiberacoes(); verificarConquistas(); }
    if (acumSave >= 30) { acumSave = 0; salvar(); }
    if (acumChat >= 3.5 + Math.random() * 3) { acumChat = 0; chatAleatorio(); }
    if (acumNoticia >= 11) { acumNoticia = 0; trocarNoticia(); }
    atualizarTopo();
}
let ultimaLoja = 0;
function frame() {
    efeitosDoClique();
    if (Date.now() - ultimaLoja > 250) { ultimaLoja = Date.now(); atualizarLoja(); if (precisaCasa) desenharCasa(); else atualizarCasa(); }
    requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------
// INTERFACE
// ---------------------------------------------------------------------
const txt = (el, t) => { if (el.textContent !== t) el.textContent = t; };
let ultimoTitulo = 0;
function atualizarTopo() {
    txt($('paes'), fmt(Math.floor(E.paes), 0, true));
    txt($('pps'), fmt(C.pps, 1));
    txt($('por-clique'), fmt(valorClique(), 1));
    txt($('nome-padaria'), E.nome);
    if (Date.now() - ultimoTitulo > 1000) { ultimoTitulo = Date.now(); document.title = `${fmt(Math.floor(E.paes))} pãezinhos · SMKlicker`; }
    // combo
    $('combo-barra').style.width = `${combo * 100}%`;
    txt($('combo-txt'), `Combo x${(1 + (comboMax() - 1) * combo).toFixed(2).replace('.', ',')}`);
    // efeitos
    const agora = Date.now();
    if (efeitos.length || $('efeitos').childElementCount) $('efeitos').innerHTML = efeitos.map(b => {
        const rest = Math.max(0, (b.fim - agora) / 1000), pct = rest / b.dur * 100;
        const val = b.pps ? `×${fmt(b.pps, 1)} produção` : b.clique ? `×${b.clique} clique` : b.cargo ? `+${fmt(8 * E.qtd[b.cargo])}%` : '';
        return `<div class="efeito${b.pps && b.pps < 1 ? ' ruim' : ''}"><strong>${b.titulo}</strong><small>${val} · ${Math.ceil(rest)}s</small><i style="width:${pct}%"></i></div>`;
    }).join('');
    if (!pausado && $('modal-arranhador').classList.contains('aberto')) atualizarBigodes();
    // aviso de bigodes
    const g = bigodesParaGanhar();
    $('aviso-vidas').hidden = g <= 0;
    if (g > 0) $('aviso-vidas').textContent = `+${fmt(g)}`;
}

function fig(x, cls = '') {
    return x.img ? `<img src="${x.img}" alt="" loading="lazy"${cls ? ` class="${cls}"` : ''}>` : x.icone;
}
function iconeHtml(u, extra = '') {
    if (u.img) return `<span class="ico ${extra}" style="--cor:${u.cor || '#888'}"><img src="${u.img}" alt="" loading="lazy"></span>`;
    const marca = u.marca ? `<em>${u.marca}</em>` : u.icone2 ? `<em>${u.icone2}</em>` : u.nivel ? `<em class="num">${u.nivel}</em>` : '';
    return `<span class="ico ${extra}" style="--cor:${u.cor || '#888'}"><b>${u.icone}</b>${marca}</span>`;
}

function visivelCargo(c, i) {
    if (i === 0 || E.maxQtd[c.id] > 0 || E.qtd[c.id] > 0) return 'sim';
    if (total() >= c.custo * 0.6) return 'sim';
    const ant = CARGOS[i - 1];
    if (!ant || E.qtd[ant.id] > 0 || E.maxQtd[ant.id] > 0 || total() >= ant.custo * 0.6) return 'misterio';
    return 'nao';
}
let estruturaLoja = '';
function atualizarLoja() {
    // --- upgrades disponíveis ---
    const lista = [...E.liberados].map(id => UPG[id]).sort((a, b) => precoUpg(a) - precoUpg(b));
    const chave = lista.map(u => u.id).join(',') + '|' + CARGOS.map((c, i) => visivelCargo(c, i)).join('');
    if (precisaLoja || chave !== estruturaLoja) {
        estruturaLoja = chave; precisaLoja = false;
        $('grade-upgrades').innerHTML = lista.length ? lista.map(u => `<button class="upg" data-id="${u.id}" aria-label="${esc(u.nome)}">${iconeHtml(u)}</button>`).join('')
            : '<p class="vazio">Nenhum upgrade disponível ainda. Continue amassando!</p>';
        $('qtd-upgrades').textContent = lista.length || '';
        $('btn-comprar-tudo').hidden = lista.length < 2;
        $('lista-cargos').innerHTML = CARGOS.map((c, i) => {
            const v = visivelCargo(c, i); if (v === 'nao') return '';
            if (v === 'misterio') return `<div class="cargo misterio"><span class="cargo-ico">❓</span><div class="cargo-info"><strong>???</strong><small class="preco">🍞 ${fmt(c.custo * (1 - descCargo()))}</small></div></div>`;
            return `<button class="cargo" data-id="${c.id}"><span class="cargo-ico">${c.img ? `<img src="${c.img}" alt="">` : c.icone}</span><div class="cargo-info"><strong>${c.nome}</strong><small class="preco"></small></div><span class="cargo-qtd"></span></button>`;
        }).join('');
    }
    document.querySelectorAll('#grade-upgrades .upg').forEach(b => b.classList.toggle('caro', E.paes < precoUpg(UPG[b.dataset.id])));
    document.querySelectorAll('#lista-cargos .cargo[data-id]').forEach(b => {
        const c = CARGO[b.dataset.id], n = qtdDoModo(c);
        const preco = modoVenda ? valorVenda(c, n) : precoCargo(c, n);
        b.classList.toggle('caro', modoVenda ? n <= 0 : E.paes < preco);
        b.classList.toggle('vendendo', modoVenda);
        txt(b.querySelector('.preco'), `${modoVenda ? '💰 +' : '🍞 '}${fmt(preco)}${n > 1 ? ` (×${n})` : ''}`);
        txt(b.querySelector('.cargo-qtd'), String(E.qtd[c.id] || ''));
    });
    $('btn-comprar-tudo').disabled = !lista.length || E.paes < precoUpg(lista[0]);
}

function desenharCasa() {
    precisaCasa = false;
    const donos = CARGOS.filter(c => E.qtd[c.id] > 0);
    const cabem = Math.min(40, Math.ceil(($('casa').clientWidth || 300) / 23));   // cada gato é uma animação: não desenha os que ficam cortados
    $('casa').innerHTML = donos.length ? donos.map(c => `
        <div class="andar" data-id="${c.id}" style="--i:${c.ordem}">
            <div class="andar-cab"><span>${fig(c, 'mini')} ${c.plural}</span><small></small></div>
            <div class="andar-gatos">${`<i>${fig(c)}</i>`.repeat(Math.min(E.qtd[c.id], cabem))}</div>
        </div>`).join('') : '<div class="casa-vazia"><img src="img/gatinho.png" alt=""><p>O servidor ainda está vazio.<br>Amasse pãozinho e contrate o primeiro <strong>Amassador</strong>!</p></div>';
    atualizarCasa();
}
const pctTxt = v => { const p = C.pps ? v / C.pps * 100 : 0; return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };
function atualizarCasa() {
    document.querySelectorAll('#casa .andar').forEach(a => {
        const id = a.dataset.id, v = C.porCargo[id] * C.fixo * C.buffPps;
        txt(a.querySelector('small'), `${E.qtd[id]} · ${fmt(v, 1)}/s · ${pctTxt(v)}`);
    });
}

// tooltip
let tipAtual = null;
function mostrarTooltip(el, html) {
    const t = $('tooltip'); t.innerHTML = html; t.style.display = 'block';
    const r = el.getBoundingClientRect(), tw = t.offsetWidth, th = t.offsetHeight;
    let x = r.left - tw - 12, y = r.top;
    if (x < 8) x = Math.min(innerWidth - tw - 8, r.right + 12);
    if (innerWidth < 760) { x = (innerWidth - tw) / 2; y = r.bottom + 10; if (y + th > innerHeight - 70) y = r.top - th - 10; }
    y = Math.max(8, Math.min(y, innerHeight - th - 8));
    t.style.left = `${x}px`; t.style.top = `${y}px`;
}
function esconderTooltip() { $('tooltip').style.display = 'none'; tipAtual = null; }
function htmlUpg(u, comprado = false) {
    const p = precoUpg(u);
    return `<div class="tip-cab">${iconeHtml(u)}<div><strong>${u.nome}</strong><small>${{ cargo: `Nível ${u.nivel} · ${CARGO[u.efeito.cargo]?.nome || ''}`, treino: 'Treinamento', parceria: 'Parceria entre cargos', patinha: 'Patinha (clique)', receita: 'Receita de Pãozinho', coleira: 'Coleira (Ronrom)', borboleta: 'Borboleta Dourada', momento: '🎬 Momento da Live' }[u.grupo]}</small></div></div>
        <p>${u.desc}</p>${comprado ? '<p class="tip-ok">✔ Comprado</p>' : `<p class="tip-preco ${E.paes >= p ? 'ok' : ''}">🍞 ${fmt(p)}</p>`}`;
}
function htmlCargo(c) {
    const q = E.qtd[c.id], cada = q ? C.porCargo[c.id] / q * C.fixo * C.buffPps : c.pps * C.fixo * C.buffPps;
    const tot = C.porCargo[c.id] * C.fixo * C.buffPps;
    return `<div class="tip-cab"><span class="ico" style="--cor:#6b7cff">${c.img ? fig(c) : `<b>${c.icone}</b>`}</span><div><strong>${c.nome}</strong><small>Você tem ${q}</small></div></div>
        <p class="tip-desc">"${c.desc}"</p>
        <ul class="tip-lista"><li>Cada um produz <b>${fmt(cada, 1)}</b>/s</li>${q ? `<li>Todos produzem <b>${fmt(tot, 1)}</b>/s (${C.pps ? Math.round(tot / C.pps * 100) : 0}% do total)</li>` : ''}
        ${C.bonusCargo[c.id] ? `<li>Bônus de treino e parcerias: <b>+${fmt(C.bonusCargo[c.id] * 100, 1)}%</b></li>` : ''}</ul>`;
}

// modais
function abrirModal(id) { $(id).classList.add('aberto'); esconderTooltip(); }
function fecharModal(id) { if (id === 'modal-arranhador' && pausado) return; $(id).classList.remove('aberto'); }
let resolverConfirmacao = null;
function confirmar(titulo, texto, botao = 'Confirmar') {
    $('confirm-titulo').innerHTML = titulo; $('confirm-texto').innerHTML = texto; $('confirm-ok').textContent = botao;
    abrirModal('modal-confirmacao');
    return new Promise(r => { resolverConfirmacao = r; });
}
function responderConfirmacao(v) { fecharModal('modal-confirmacao'); if (resolverConfirmacao) resolverConfirmacao(v); resolverConfirmacao = null; }
function banner(titulo, texto, cls = '') {
    const b = $('banner'); b.className = `banner mostra ${cls}`; b.innerHTML = `<strong>${titulo}</strong><span>${texto}</span>`;
    clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('mostra'), 4500);
}

// --- Arranhador ---
function abrirArranhador(renascendo = false) {
    $('arr-renascer').hidden = renascendo;
    $('arr-comecar').hidden = !renascendo;
    $('modal-arranhador').classList.toggle('renascendo', renascendo);
    desenharArranhador();
    abrirModal('modal-arranhador');
}
// quanto rende renascer agora e quanto falta para o próximo (roda com a janela aberta)
function atualizarBigodes() {
    if (!$('arr-ganho-n')) return;   // página antiga em cache
    const g = bigodesParaGanhar(), prox = Math.max(bigodesPossiveis(), E.bigodesTotal) + 1;
    const de = producaoParaBigode(prox - 1), ate = producaoParaBigode(prox);
    txt($('arr-ganho-n'), `+${nBigodes(g)}`);
    $('arr-ganho-n').classList.toggle('ouro', g > 0);
    txt($('arr-falta'), `${fmt(Math.max(0, ate - total()))} pãezinhos`);
    $('arr-barra').style.width = `${Math.min(100, Math.max(0, (total() - de) / (ate - de) * 100))}%`;
    $('btn-renascer').disabled = g <= 0;
}
function desenharArranhador() {
    $('arr-banco').textContent = fmt(bigodesBanco());
    const rot = $('arr-banco-rotulo'), expl = $('arr-explica') || {};
    if (rot) rot.textContent = pausado ? 'Bigodes para gastar' : 'Bigodes guardados';
    expl.innerHTML = pausado ? 'Gaste seus Bigodes nos nós abaixo, de baixo para cima. Quando terminar, comece a nova vida.'
        : 'Os nós só podem ser comprados <strong>ao renascer</strong>. Renascer troca os pãezinhos, cargos e upgrades desta vida por <strong>Bigodes</strong>: cada um dá produção para sempre, mesmo depois de gasto.';
    $('arr-total').textContent = `${nBigodes(E.bigodesTotal)} no total · +${fmt(E.bigodesTotal * porBigode() * 100, 1)}% de produção · ${E.vidas} vida${E.vidas === 1 ? '' : 's'} gasta${E.vidas === 1 ? '' : 's'}`;
    atualizarBigodes();
    // árvore: 7 colunas, até 11 linhas (de baixo pra cima)
    const W = 7, H = 11, cw = 100 / W, lh = 100 / H;
    const pos = a => [(a.col + 0.5) * cw, 100 - (a.lin + 0.5) * lh];
    let linhas = '';
    ARRANHADOR.forEach(a => (a.req || []).forEach(r => {
        const [x1, y1] = pos(a), [x2, y2] = pos(ARR[r]);
        const ativo = E.arr.has(a.id) && E.arr.has(r);
        linhas += `<line x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%" class="${ativo ? 'ativa' : E.arr.has(r) ? 'meia' : ''}"/>`;
    }));
    const nos = ARRANHADOR.map(a => {
        const [x, y] = pos(a), tem = E.arr.has(a.id), lib = nosLiberados(a), pode = pausado && !tem && lib && bigodesBanco() >= a.custo;
        return `<button class="no ${tem ? 'tem' : lib ? (pode ? 'pode' : 'lib') : 'trancado'}${a.id === 'tr5' ? ' lendario' : ''}" data-no="${a.id}" style="left:${x}%;top:${y}%" aria-label="${esc(a.nome)}">${fig(a)}</button>`;
    }).join('');
    const cab = GALHOS.map((gl, i) => gl.nome ? `<span style="left:${(i + 0.5) * cw}%">${gl.icone} ${gl.nome}</span>` : '').join('');
    $('arvore').innerHTML = `<div class="galhos">${cab}</div><svg class="linhas" preserveAspectRatio="none">${linhas}</svg>${nos}`;
}
function htmlNo(a) {
    const tem = E.arr.has(a.id), lib = nosLiberados(a);
    const reqTxt = !lib ? `<p class="tip-trava">🔒 Precisa de: ${a.req.filter(r => !E.arr.has(r)).map(r => ARR[r].nome).join(', ')}</p>` : '';
    return `<div class="tip-cab"><span class="ico" style="--cor:#f2c94c">${a.img ? fig(a) : `<b>${a.icone}</b>`}</span><div><strong>${a.nome}</strong><small>Arranhador Celestial</small></div></div>
        <p>${a.desc}</p>${reqTxt}${tem ? '<p class="tip-ok">✔ Comprado</p>' : `<p class="tip-preco ${pausado && bigodesBanco() >= a.custo && lib ? 'ok' : ''}">〰️ ${fmt(a.custo)} Bigode${a.custo > 1 ? 's' : ''}</p>${pausado ? '' : '<p class="tip-trava">Só dá para comprar ao renascer.</p>'}`}`;
}

// --- Conquistas ---
function abrirConquistas() {
    const grupos = {};
    CONQUISTAS.forEach(c => (grupos[c.grupo] = grupos[c.grupo] || []).push(c));
    const dica = temArr('ce7');
    $('conq-resumo').innerHTML = `<strong>${E.conq.size}</strong> de ${CONQUISTAS.length} conquistas · <strong>${E.conq.size} Ronrom</strong>${C.coleira ? ` = +${fmt(C.ronrom * C.coleira * arrProd('ronrom') * 100, 1)}% de produção` : ' (compre Coleiras para transformar Ronrom em produção)'}`;
    $('conq-grupos').innerHTML = Object.entries(grupos).map(([g, l]) => `<h4>${g} <small>${l.filter(c => E.conq.has(c.id)).length}/${l.length}</small></h4>
        <div class="grade-conq">${l.map(c => { const tem = E.conq.has(c.id); const oculto = c.secreta && !tem; return `<button class="conq ${tem ? 'tem' : ''}" data-conq="${c.id}">${oculto ? '❔' : fig(c)}</button>`; }).join('')}</div>`).join('');
    const comprados = [...E.upg].map(id => UPG[id]).sort((a, b) => a.custo - b.custo);
    $('melh-resumo').textContent = `${comprados.length} de ${MELHORIAS.length}`;
    $('melh-compradas').innerHTML = comprados.map(u => `<button class="upg comprado" data-comprado="${u.id}">${iconeHtml(u)}</button>`).join('');
    abrirModal('modal-conquistas');
    abrirConquistas.dica = dica;
}
function htmlConq(c) {
    const tem = E.conq.has(c.id);
    if (c.secreta && !tem) return `<div class="tip-cab"><span class="ico" style="--cor:#555"><b>❔</b></span><div><strong>???</strong><small>Conquista secreta</small></div></div><p>${temArr('ce7') ? `Dica: ${c.dica}` : 'Ainda é segredo.'}</p>`;
    return `<div class="tip-cab"><span class="ico" style="--cor:${tem ? '#f2c94c' : '#555'}">${c.img && (tem || !c.secreta) ? fig(c) : `<b>${c.secreta && !tem ? '❔' : c.icone}</b>`}</span><div><strong>${c.nome}</strong><small>${c.grupo}</small></div></div><p>${c.desc}</p>${tem ? '<p class="tip-ok">✔ Conquistada</p>' : ''}`;
}

// --- Estatísticas ---
function abrirEstatisticas() {
    calcular();
    const linhas = [
        ['Pãezinhos no banco', fmt(E.paes, 0, true)],
        ['Produzidos nesta vida', fmt(E.run, 0, true)],
        ['Produzidos em todas as vidas', fmt(total(), 0, true)],
        ['Produção por segundo', `${fmt(C.pps, 1)} (sem efeitos: ${fmt(C.ppsSemBuff, 1)})`],
        ['Valor do clique', fmt(valorClique(), 1)],
        ['Cliques (vida / total)', `${fmt(E.cliques)} / ${fmt(E.cliquesTotal)}`],
        ['Feitos clicando (vida / total)', `${fmt(E.paesClique)} / ${fmt(E.paesCliqueTotal)}`],
        ['Cargos', fmt(Object.values(E.qtd).reduce((a, b) => a + b, 0))],
        ['Upgrades comprados', `${E.upg.size} de ${MELHORIAS.length}`],
        ['Conquistas (Ronrom)', `${E.conq.size} de ${CONQUISTAS.length}`],
        ['Borboletas pegas / fugiram', `${fmt(E.borboletas)} / ${fmt(E.borbFugiu)}`],
        ['Maior Novelo', `${E.noveloRecorde} elos`],
        ['Vidas gastas', fmt(E.vidas)],
        ['Bigodes (total / no banco)', `${fmt(E.bigodesTotal)} / ${fmt(bigodesBanco())}`],
        ['Tempo nesta vida', fmtTempo(E.segundosVida * 1000)],
        ['Tempo jogado no total', fmtTempo(E.segundos * 1000)],
        ['Cargos vendidos', fmt(E.vendas)]
    ];
    const mult = [
        ['Receitas de Pãozinho', C.receitas], ['Momentos da Live', C.globalMom], ['Bigodes', C.fBigode], ['Ronrom (conquistas)', C.fRonrom], ['Arranhador Celestial', C.fArr], ['Efeitos ativos', C.buffPps]
    ];
    $('stats-lista').innerHTML = `<dl>${linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        <h4>Multiplicadores de produção</h4><dl>${mult.map(([k, v]) => `<dt>${k}</dt><dd>×${fmt(v, 2)}</dd>`).join('')}</dl>
        <button class="foto-real" onclick="especial('clicou_real')" title="Quem é esse?"><img src="img/gatinho-real.jpg" alt="O Gatinho de Terno original"><small>O Gatinho de Terno original 🎩</small></button>`;
    abrirModal('modal-stats');
}

// --- Opções ---
function abrirOpcoes() {
    $('op-nome').value = E.nome;
    $('op-notacao').value = E.opcoes.notacao;
    $('op-animacoes').checked = E.opcoes.animacoes;
    $('op-negra').checked = E.opcoes.negra;
    $('op-negra-linha').hidden = !E.upg.has('b_negra') && !E.flags.negraVista;
    $('op-som').checked = !!E.opcoes.som;
    abrirModal('modal-opcoes');
}
function salvarOpcoes() {
    const nome = $('op-nome').value.trim().slice(0, 40);
    if (nome && nome !== E.nome) { E.nome = nome; especial('nome_gato'); }
    E.opcoes.notacao = $('op-notacao').value;
    E.opcoes.animacoes = $('op-animacoes').checked;
    E.opcoes.negra = $('op-negra').checked;
    E.opcoes.som = $('op-som').checked;
    document.body.classList.toggle('sem-animacao', !E.opcoes.animacoes);
    precisaLoja = true; salvar();
}

// --- Chat e notícias ---
function chatMsg(nome, cor, selo, txt) {
    const ch = $('chat'); const d = document.createElement('div'); d.className = 'msg';
    d.innerHTML = `${selo ? `<span class="selo">${selo}</span>` : ''}<b style="color:${cor}">${nome}</b>: ${txt}`;
    ch.appendChild(d); while (ch.children.length > 40) ch.firstChild.remove(); ch.scrollTop = ch.scrollHeight;
}
const sorteio = l => l[Math.floor(Math.random() * l.length)];
function chatAleatorio() {
    const [n, cor, selo] = sorteio(CHAT.nomes);
    const donos = CARGOS.filter(c => E.qtd[c.id] > 0);
    let txt = sorteio(CHAT.geral);
    if (donos.length && Math.random() < 0.3) { const c = sorteio(donos); txt = sorteio(CHAT.sobre).replace('{n}', E.qtd[c.id]).replace('{p}', c.plural); }
    chatMsg(n, cor, selo, txt);
}
function chatReacao(tipo) {
    const l = CHAT.reacoes[tipo]; if (!l) return;
    for (let i = 0; i < 3; i++) setTimeout(() => { const [n, cor, selo] = sorteio(CHAT.nomes); chatMsg(n, cor, selo, sorteio(l)); }, i * 450);
}
function trocarNoticia() {
    const l = NOTICIAS.filter(n => !n.min || total() >= n.min);
    const el = $('noticia'); el.classList.remove('entra'); void el.offsetWidth;
    el.textContent = sorteio(l).t; el.classList.add('entra');
}

// --- Sons (bem simples, desligados por padrão) ---
let audio = null;
function som(tipo) {
    if (!E.opcoes.som) return;
    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const o = audio.createOscillator(), g = audio.createGain();
        const f = { clique: 520 + Math.random() * 80, compra: 660, upgrade: 880, borboleta: 990, conquista: 1175, ruim: 220 }[tipo] || 600;
        o.frequency.value = f; o.type = tipo === 'ruim' ? 'sawtooth' : 'triangle';
        g.gain.setValueAtTime(tipo === 'clique' ? 0.03 : 0.06, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.18);
        o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.2);
    } catch (e) { /* sem som */ }
}

// --- Abas no celular ---
function mudarAba(a) {
    document.body.dataset.aba = a;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === a));
    esconderTooltip();
}
function mudarModo(venda) { modoVenda = venda; document.querySelectorAll('.modo-acao button').forEach(b => b.classList.toggle('ativo', (b.dataset.v === '1') === venda)); precisaLoja = true; atualizarLoja(); }
function mudarQtd(q) { modoQtd = q; document.querySelectorAll('.modo-qtd button').forEach(b => b.classList.toggle('ativo', b.dataset.m === String(q))); atualizarLoja(); }

// ---------------------------------------------------------------------
// SAVE
// ---------------------------------------------------------------------
function serializar() {
    return JSON.stringify(Object.assign({}, E, {
        upg: [...E.upg], liberados: [...E.liberados], conq: [...E.conq], arr: [...E.arr], versao: 4, ultimoSave: Date.now(),
        efeitos: efeitos.map(b => Object.assign({}, b)), proxBorb
    }));
}
let apagando = false;
function salvar(aviso = false) {
    if (apagando) return;
    try { localStorage.setItem(CHAVE_SAVE, serializar()); E.ultimoSave = Date.now(); if (aviso) banner('💾 Jogo salvo!', 'Tudo guardado neste navegador.'); }
    catch (e) { console.warn('Não deu para salvar', e); }
}
function aplicarSave(s) {
    const n = estadoNovo();
    const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
    Object.keys(n).forEach(k => {
        if (s[k] === undefined) return;
        if (n[k] instanceof Set) n[k] = new Set((s[k] || []).filter(id => (k === 'arr' ? ARR[id] : k === 'conq' ? CONQ[id] : UPG[id])));
        else if (typeof n[k] === 'number') n[k] = num(s[k]);
        else if (k === 'qtd' || k === 'maxQtd') CARGOS.forEach(c => { n[k][c.id] = Math.max(0, Math.floor(num((s[k] || {})[c.id]))); });
        else if (typeof n[k] === 'object') n[k] = Object.assign(n[k], s[k]);
        else n[k] = s[k];
    });
    E = n;
    const agora = Date.now();
    efeitos = (s.efeitos || []).filter(b => b && b.fim > agora);
    proxBorb = num(s.proxBorb) > agora ? s.proxBorb : 0;
}
function carregar() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(CHAVE_SAVE)); } catch (e) { s = null; }
    // saves convertidos da versão antiga vinham com Bigodes demais: recomeçam do zero
    if (s && s.flags && s.flags.migrado) { localStorage.removeItem(CHAVE_SAVE); s = null; E.flags.recomecou = true; }
    if (s) { aplicarSave(s); return 'ok'; }
    if (localStorage.getItem(CHAVE_ANTIGA)) { localStorage.removeItem(CHAVE_ANTIGA); E.flags.recomecou = true; }
    return E.flags.recomecou ? 'recomeco' : 'novo';
}
function exportarSave() {
    const txt = btoa(unescape(encodeURIComponent(serializar())));
    $('save-texto').value = txt; $('save-texto').select();
    try { navigator.clipboard.writeText(txt); banner('📤 Save copiado!', 'Cole em outro aparelho em Opções → Importar.'); } catch (e) { /* ok */ }
}
async function importarSave() {
    const txt = $('save-texto').value.trim(); if (!txt) return;
    let s; try { s = JSON.parse(decodeURIComponent(escape(atob(txt)))); } catch (e) { banner('❌ Código inválido', 'Confira se copiou o código inteiro.', 'ruim'); return; }
    if (!(await confirmar('📥 Importar save?', 'O progresso atual deste navegador será substituído.', 'Importar'))) return;
    aplicarSave(s); calcular(); precisaLoja = true; precisaCasa = true; salvar(); fecharModal('modal-opcoes'); banner('📥 Save importado!', `Bem-vindo de volta, ${E.nome}!`);
}
async function apagarTudo() {
    if (!(await confirmar('🗑️ Apagar tudo?', 'Isso apaga <strong>todo</strong> o progresso: vidas, Bigodes, conquistas e o Arranhador. Não dá para desfazer.', 'Apagar tudo'))) return;
    apagando = true; pausado = true;
    localStorage.removeItem(CHAVE_SAVE); localStorage.removeItem(CHAVE_ANTIGA);
    location.reload();
}

// ---------------------------------------------------------------------
// INÍCIO
// ---------------------------------------------------------------------
function ligarEventos() {
    $('gatinho').addEventListener('click', clicarGatinho);
    $('gatinho').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); clicarGatinho(); } });
    // loja: clique e tooltip
    const toque = matchMedia('(hover: none)').matches;
    const alvoTip = e => e.target.closest('[data-id],[data-no],[data-conq],[data-comprado]');
    const tipDe = el => el.dataset.no ? htmlNo(ARR[el.dataset.no]) : el.dataset.conq ? htmlConq(CONQ[el.dataset.conq]) : el.dataset.comprado ? htmlUpg(UPG[el.dataset.comprado], true)
        : CARGO[el.dataset.id] ? htmlCargo(CARGO[el.dataset.id]) : UPG[el.dataset.id] ? htmlUpg(UPG[el.dataset.id]) : '';
    document.addEventListener('mouseover', e => { if (toque) return; const el = alvoTip(e); if (!el) return; if (el !== tipAtual) { tipAtual = el; mostrarTooltip(el, tipDe(el)); } });
    document.addEventListener('mouseout', e => { if (toque) return; const el = alvoTip(e); if (el && !el.contains(e.relatedTarget)) esconderTooltip(); });
    document.addEventListener('click', e => {
        const el = alvoTip(e);
        if (!el) { if (!e.target.closest('#tooltip')) esconderTooltip(); return; }
        const precisaConfirmar = toque && (el.dataset.id && UPG[el.dataset.id] || el.dataset.no);
        if (el.dataset.conq || el.dataset.comprado || (precisaConfirmar && tipAtual !== el)) { tipAtual = el; mostrarTooltip(el, tipDe(el)); return; }
        if (el.dataset.no) { comprarNo(el.dataset.no); if (tipAtual) mostrarTooltip(el, tipDe(el)); return; }
        if (UPG[el.dataset.id]) comprarUpg(el.dataset.id);
        else if (CARGO[el.dataset.id]) { comprarCargo(el.dataset.id); if (!toque) { tipAtual = el; mostrarTooltip(el, tipDe(el)); } }
    });
    window.addEventListener('resize', () => { precisaCasa = true; });
    window.addEventListener('beforeunload', () => salvar());
    document.addEventListener('visibilitychange', () => { if (document.hidden) salvar(); });
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); salvar(true); } if (e.key === 'Escape') { document.querySelectorAll('.modal.aberto').forEach(m => fecharModal(m.id)); esconderTooltip(); } });
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && m.id !== 'modal-confirmacao') fecharModal(m.id); }));
}

function iniciar() {
    const r = carregar();
    document.body.classList.toggle('sem-animacao', !E.opcoes.animacoes);
    calcular(); verificarLiberacoes();
    // ganho offline
    if (r === 'ok') {
        const fora = Math.min((Date.now() - E.ultimoSave) / 1000, horasOffline() * 3600);
        if (fora > 60 && C.ppsSemBuff > 0) {
            const ganho = C.ppsSemBuff * fora * pctOffline();
            ganhar(ganho);
            $('offline-texto').innerHTML = `Você ficou fora por <strong>${fmtTempo(fora * 1000)}</strong>. Os gatinhos continuaram amassando e fizeram <strong>+${fmt(ganho)} pãezinhos</strong> (${Math.round(pctOffline() * 100)}% da produção).`;
            $('offline-dica').hidden = pctOffline() > 0.1;
            setTimeout(() => abrirModal('modal-offline'), 300);
        }
    } else if (r !== 'novo') {
        setTimeout(() => {
            $('boasvindas-texto').innerHTML = `O SMKlicker foi refeito do zero e virou a padaria do <strong>Gatinho de Terno</strong>! Como tudo mudou, todo mundo começa a nova versão do começo. Bora amassar pãozinho!`;
            abrirModal('modal-boasvindas');
        }, 300);
    } else setTimeout(() => abrirModal('modal-boasvindas'), 300);
    if (!proxBorb) agendarBorboleta();
    ligarEventos();
    if (E.flags.renascendo) { pausado = true; document.body.classList.add('renascendo'); setTimeout(() => { fecharModal('modal-offline'); abrirArranhador(true); }, 350); }
    trocarNoticia();
    for (let i = 0; i < 4; i++) chatAleatorio();
    calcular(); verificarConquistas(); atualizarTopo(); atualizarLoja(); desenharCasa();
    setInterval(tick, 100);
    requestAnimationFrame(frame);
    if (DEBUG) window.E_ = () => E;
}
iniciar();
