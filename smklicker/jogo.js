'use strict';
/* =====================================================================
   SMKlicker · MOTOR DO JOGO
   O conteúdo (produtores, melhorias, etc.) fica em dados.js.
   ===================================================================== */
const VERSAO = '3.0';
const CHAVE_SAVE = 'smklicker_save';
const FATOR_PRECO = 1.15;

// ---------------- Estado ----------------
const E = {
    smkoins: 0, totalSessao: 0, totalGeral: 0,
    cliques: 0, ganhosClique: 0, compradosTotal: 0,
    inicioSessao: Date.now(), inicioTotal: Date.now(),
    editzBanco: 0, editzTotais: 0, ascensoes: 0, douradas: 0, miojo: 0,
    vendas: 0, aberturas: 0, segundos: 0, perdidas: 0, virais: 0, comboMax: 0, quebrado: 0,
    qtd: {}, melhorias: new Set(), conquistas: new Set(), habilidades: new Set(),
    ultimoSave: Date.now()
};
PRODUTORES.forEach(p => E.qtd[p.id] = 0);
const buffs = [];              // { id, titulo, alvo, mult, fim, dur }
let modoCompra = 1;            // 1, 10, 100 ou 'max'
let vendendo = false;          // modo de venda da loja
let combo = 0, ultimoClique = 0; // combo de cliques (0 a 100)
let C = {};                    // cache dos cálculos
const $ = id => document.getElementById(id);
const PROD = Object.fromEntries(PRODUTORES.map(p => [p.id, p]));
const MELH = Object.fromEntries(MELHORIAS.map(m => [m.id, m]));
const HAB = Object.fromEntries(HABILIDADES.map(h => [h.id, h]));
const ehToque = () => window.matchMedia('(hover: none)').matches;
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function iconeHtml(ic, cls = '') {
    return /\.(png|gif|jpe?g|webp)$/i.test(ic) ? `<span class="ic ${cls}" style="background-image:url('${esc(ic)}')"></span>` : `<span class="ic emoji ${cls}">${esc(ic)}</span>`;
}

// ---------------- Números ----------------
const NOMES_GRANDES = ['milhão', 'bilhão', 'trilhão', 'quatrilhão', 'quintilhão', 'sextilhão', 'septilhão', 'octilhão', 'nonilhão', 'decilhão', 'undecilhão', 'duodecilhão', 'tredecilhão', 'quatuordecilhão', 'quindecilhão', 'sexdecilhão', 'septendecilhão', 'octodecilhão', 'novendecilhão', 'vigintilhão'];
const ABREV = ['mi', 'bi', 'tri', 'quatri', 'quint', 'sext', 'sept', 'oct', 'non', 'dec', 'undec', 'duodec', 'tredec', 'quatuord', 'quind', 'sexd', 'septend', 'octod', 'novend', 'vigint'];
function fmt(n, casas = 0) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 1e6) return n.toLocaleString('pt-BR', { maximumFractionDigits: n < 100 ? casas : 0 });
    const ex = Math.min(Math.floor(Math.log10(n) / 3) - 2, NOMES_GRANDES.length - 1);
    const v = n / Math.pow(10, (ex + 2) * 3);
    const nome = v < 2 ? NOMES_GRANDES[ex] : NOMES_GRANDES[ex].replace('ão', 'ões');
    return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${nome}`;
}
function fmtC(n) { // curto, para preços
    if (n < 1e6) return Math.ceil(n).toLocaleString('pt-BR');
    const ex = Math.min(Math.floor(Math.log10(n) / 3) - 2, ABREV.length - 1);
    return `${(n / Math.pow(10, (ex + 2) * 3)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${ABREV[ex]}`;
}
function fmtTempo(ms) {
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    if (d) return `${d}d ${h}h`; if (h) return `${h}h ${m}min`; if (m) return `${m}min ${s % 60}s`; return `${s}s`;
}

// ---------------- Habilidades (Tabuleiro) ----------------
function temHab(id) { return E.habilidades.has(id); }
function somaHab(efeito) { return HABILIDADES.filter(h => h.efeito === efeito && temHab(h.id)).reduce((a, h) => a + h.valor, 0); }
function maxHab(efeito, padrao) { return HABILIDADES.filter(h => h.efeito === efeito && temHab(h.id)).reduce((a, h) => Math.max(a, h.valor), padrao); }

// ---------------- Cálculos ----------------
function recalcular() {
    const multProd = {}; PRODUTORES.forEach(p => multProd[p.id] = 1);
    let multGlobal = 1, multClique = 1, cliqueSpsPct = 0, hypePct = 0, cliquePorProd = 0;
    const sinergias = [];
    E.melhorias.forEach(id => {
        const m = MELH[id]; if (!m) return;
        const forca = m.poder || 2;
        if (m.tipo === 'global') multGlobal *= forca;
        else if (m.tipo === 'estrutura' && multProd[m.alvo] !== undefined) multProd[m.alvo] *= forca;
        else if (m.tipo === 'clique') { if (m.poder) multClique *= m.poder; else cliqueSpsPct += 0.01; }
        else if (m.tipo === 'hype') hypePct += m.poder;
        else if (m.tipo === 'cliqueProd') cliquePorProd += m.poder;
        else if (m.tipo === 'sinergia') sinergias.push(m);
    });
    sinergias.forEach(m => { if (multProd[m.alvo] !== undefined) multProd[m.alvo] *= 1 + m.poder / 100 * (E.qtd[m.fonte] || 0); });
    PRODUTORES.forEach(p => multProd[p.id] *= multBuffProd(p.id));
    const hypeFator = 1 + E.conquistas.size * hypePct / 100 * maxHab('hype', 1);
    const editzFator = 1 + E.editzTotais * maxHab('editz', 0.01);
    const habFator = 1 + somaHab('sps');
    const porProd = {}; let base = 0;
    PRODUTORES.forEach(p => { porProd[p.id] = E.qtd[p.id] * p.sps * multProd[p.id]; base += porProd[p.id]; });
    const fatorFinal = multGlobal * hypeFator * editzFator * habFator;
    PRODUTORES.forEach(p => porProd[p.id] *= fatorFinal);
    const sps = base * fatorFinal;
    const totalProd = PRODUTORES.reduce((a, p) => a + E.qtd[p.id], 0);
    C = { multProd, multGlobal, multClique, cliquePorProd, totalProd, cliqueSpsPct: cliqueSpsPct + somaHab('cliqueSps'), hypeFator, editzFator, habFator, porProd, spsBase: base, sps, fatorFinal };
}
function multBuff(alvo) { return buffs.filter(b => b.alvo === alvo).reduce((a, b) => a * b.mult, 1); }
function multBuffProd(id) { return buffs.filter(b => b.alvo === 'prod:' + id).reduce((a, b) => a * b.mult, 1); }
function comboMaximo() { return maxHab('combo', 2); }
function multCombo() { return 1 + combo / 100 * (comboMaximo() - 1); }
function spsAtual() { return C.sps * multBuff('sps'); }
function valorClique() {
    return ((1 + C.cliquePorProd * C.totalProd) * C.multClique + spsAtual() * C.cliqueSpsPct) * (1 + somaHab('clique')) * multBuff('clique') * multCombo();
}
function descontoProd() { return 1 - somaHab('desconto'); }
function custoProd(p, n = 1, q = E.qtd[p.id]) {
    return p.custo * Math.pow(FATOR_PRECO, q) * (Math.pow(FATOR_PRECO, n) - 1) / (FATOR_PRECO - 1) * descontoProd();
}
function maxCompravel(p) {
    const c0 = p.custo * Math.pow(FATOR_PRECO, E.qtd[p.id]) * descontoProd();
    return Math.max(0, Math.floor(Math.log(1 + E.smkoins * (FATOR_PRECO - 1) / c0) / Math.log(FATOR_PRECO)));
}
function qtdDaCompra(p) {
    if (vendendo) return modoCompra === 'max' ? E.qtd[p.id] : Math.min(modoCompra, E.qtd[p.id]);
    return modoCompra === 'max' ? Math.max(1, maxCompravel(p)) : modoCompra;
}
function pctVenda() { return maxHab('venda', 0.25); }
function valorVenda(p, n) { return n > 0 ? custoProd(p, n, E.qtd[p.id] - n) * pctVenda() : 0; }
function custoMelhoria(m) { return m.custo * (1 - somaHab('descontoMelhoria')); }

function ganhar(v, deClique) {
    E.smkoins += v; E.totalSessao += v; E.totalGeral += v;
    if (deClique) E.ganhosClique += v;
}

// ---------------- Desbloqueios ----------------
function melhoriaDisponivel(m) {
    if (E.melhorias.has(m.id)) return false;
    if (m.reqUpg && !E.melhorias.has(m.reqUpg)) return false;
    if (m.tipo === 'estrutura') return E.qtd[m.alvo] >= (m.reqQtd || 1);
    if (m.tipo === 'sinergia') return E.qtd[m.alvo] >= (m.reqQtd || 1) && E.qtd[m.fonte] >= (m.reqQtd || 1);
    if (m.reqTotal && E.totalSessao < m.reqTotal) return false;
    if (m.reqCliques && E.cliques < m.reqCliques) return false;
    if (m.reqCliqueGanhos && E.ganhosClique < m.reqCliqueGanhos) return false;
    if (m.reqConquistas && E.conquistas.size < m.reqConquistas) return false;
    if (m.reqDouradas && E.douradas < m.reqDouradas) return false;
    return true;
}
function produtorVisivel(i) { return i === 0 || E.qtd[PRODUTORES[i].id] > 0 || E.qtd[PRODUTORES[i - 1].id] > 0; }

function condicaoConquista(c) {
    const [tipo, v] = c.req || [];
    if (!tipo) return false;
    if (tipo.startsWith('est:')) return (E.qtd[tipo.slice(4)] || 0) >= v;
    const valores = {
        cliques: E.cliques, sps: spsAtual(), spsEst: C.sps, douradas: E.douradas, ascensoes: E.ascensoes, total: E.totalGeral, miojo: E.miojo,
        combo: E.comboMax, vendas: E.vendas, aberturas: E.aberturas, tempo: E.segundos, quebrado: E.quebrado, perdidas: E.perdidas, virais: E.virais,
        comboBuff: buffs.some(b => b.id === 'raid') && buffs.some(b => b.id === 'hypetrain') ? 1 : 0,
        todos: PRODUTORES.every(p => E.qtd[p.id] > 0) ? 1 : 0
    };
    return (valores[tipo] || 0) >= v;
}
function checarConquistas() {
    let nova = false;
    CONQUISTAS.forEach(c => {
        if (E.conquistas.has(c.id) || !condicaoConquista(c)) return;
        E.conquistas.add(c.id); nova = true;
        toast(`${iconeHtml(c.icone, 'mini')}<div><small>Conquista desbloqueada!</small><strong>${esc(c.nome)}</strong></div>`, 'conquista');
    });
    if (nova) { recalcular(); renderLoja(); }
}

// ---------------- Ações ----------------
function clicar(ev) {
    const agora = performance.now();
    combo = Math.min(100, combo + (agora - ultimoClique < 600 ? 3 : 1)); ultimoClique = agora;
    if (combo >= 100 && !E.comboMax) { E.comboMax = 1; checarConquistas(); }
    const v = valorClique();
    ganhar(v, true); E.cliques++;
    const btn = $('borboleta');
    btn.classList.remove('pulso'); void btn.offsetWidth; btn.classList.add('pulso');
    const r = btn.getBoundingClientRect();
    const x = ev && ev.clientX ? ev.clientX : r.left + r.width / 2, y = ev && ev.clientY ? ev.clientY : r.top + r.height / 2;
    numeroFlutuante(`+${fmtC(v)}`, x, y, combo >= 100 ? 'flut-combo' : '');
    if (Math.random() < 0.004) reacaoChat('clique');
    if (E.cliques % 25 === 0) checarConquistas();
    atualizarContador();
}
function numeroFlutuante(txt, x, y, cls = '') {
    const box = $('flutuantes');
    if (box.childElementCount > 40) box.firstElementChild.remove();
    const el = document.createElement('span');
    el.className = 'flut ' + cls; el.textContent = txt;
    el.style.left = (x + (Math.random() * 30 - 15)) + 'px'; el.style.top = (y - 10) + 'px';
    box.appendChild(el);
    setTimeout(() => el.remove(), 1000);
}
function comprarProdutor(id) {
    if (vendendo) return venderProdutor(id);
    const p = PROD[id]; const n = qtdDaCompra(p); const custo = custoProd(p, n);
    if (E.smkoins < custo) return;
    E.smkoins -= custo; E.qtd[id] += n; E.compradosTotal += n;
    recalcular(); checarConquistas(); renderLoja(); renderSala(); atualizarContador();
}
function venderProdutor(id) {
    const p = PROD[id]; const n = qtdDaCompra(p); if (n <= 0) return;
    const valor = valorVenda(p, n);
    E.qtd[id] -= n; E.smkoins += valor; E.vendas += n;
    recalcular(); checarConquistas(); renderLoja(); renderSala(); atualizarContador();
}
function comprarTodasMelhorias() {
    let n = 0;
    for (;;) {
        const m = MELHORIAS.filter(melhoriaDisponivel).sort((a, b) => custoMelhoria(a) - custoMelhoria(b))[0];
        if (!m || E.smkoins < custoMelhoria(m)) break;
        E.smkoins -= custoMelhoria(m); E.melhorias.add(m.id); n++; recalcular();
    }
    if (!n) return toast('Nenhuma melhoria cabe no bolso agora.');
    toast(`✨<div><small>Compra em massa</small><strong>${n} melhoria${n > 1 ? 's' : ''} comprada${n > 1 ? 's' : ''}</strong></div>`);
    checarConquistas(); renderLoja(); renderSala(); atualizarContador();
}
function mudarVenda(v) {
    vendendo = v;
    document.querySelectorAll('.modo-acao button').forEach(b => b.classList.toggle('ativo', (b.dataset.v === '1') === v));
    $('col-loja').classList.toggle('vendendo', v);
    renderLoja();
}
function comprarMelhoria(id) {
    const m = MELH[id]; if (!m || !melhoriaDisponivel(m)) return;
    const custo = custoMelhoria(m); if (E.smkoins < custo) return;
    E.smkoins -= custo; E.melhorias.add(id);
    recalcular(); fecharDetalhe(); esconderTooltip();
    toast(`${iconeHtml(m.icone, 'mini')}<div><small>Melhoria comprada</small><strong>${esc(m.nome)}</strong></div>`);
    checarConquistas(); renderLoja(); renderSala(); atualizarContador();
}
function mudarModoCompra(m) {
    modoCompra = m;
    document.querySelectorAll('.modo-qtd button').forEach(b => b.classList.toggle('ativo', String(b.dataset.m) === String(m)));
    renderLoja();
}

// ---------------- Borboleta Dourada ----------------
let proximaDourada = Date.now() + (150 + Math.random() * 150) * 1000;
function intervaloDourada() {
    const freq = (E.melhorias.has('notificacao') ? 2 : 1) * (1 + somaHab('freqDourada'));
    return (300 + Math.random() * 600) * 1000 / freq;  // 5 a 15 minutos
}
function surgirDourada() {
    const el = document.createElement('button');
    el.className = 'dourada'; el.title = 'Borboleta Dourada! Clique!'; el.setAttribute('aria-label', 'Borboleta Dourada');
    el.style.left = (8 + Math.random() * 80) + 'vw'; el.style.top = (12 + Math.random() * 65) + 'vh';
    el.addEventListener('click', e => { e.stopPropagation(); pegarDourada(el); });
    document.body.appendChild(el);
    setTimeout(() => { if (el.isConnected) { el.classList.add('sumindo'); E.perdidas++; reacaoChat('perdeu'); setTimeout(() => el.remove(), 600); } }, 13000 * maxHab('vidaDourada', 1));
}
function sortearEvento() {
    const total = EVENTOS_DOURADOS.reduce((a, e) => a + e.chance, 0);
    let r = Math.random() * total;
    for (const e of EVENTOS_DOURADOS) { if ((r -= e.chance) <= 0) return e; }
    return EVENTOS_DOURADOS[0];
}
function pegarDourada(el, forcar) {
    const r = el.getBoundingClientRect(); el.remove();
    if (!forcar) E.douradas++;
    const ev = forcar ? EVENTOS_DOURADOS.find(e => e.id === forcar) : sortearEvento();
    reacaoChat(ev.id);
    if (ev.tipo === 'especial') {
        const donos = PRODUTORES.filter(p => E.qtd[p.id] >= 10);
        if (!donos.length) return pegarDourada.call(null, el, 'raid');
        const p = donos[Math.floor(Math.random() * donos.length)];
        const mult = 1 + E.qtd[p.id] * 0.1;
        const dur = ev.dur * (E.melhorias.has('clipador') ? 2 : 1) * (1 + somaHab('durDourada'));
        buffs.push({ id: 'especial', titulo: `${p.icone} ${p.nome} em alta`, alvo: 'prod:' + p.id, mult, fim: Date.now() + dur * 1000, dur: dur * 1000 });
        banner(`📈 ${p.nome} em alta!`, `${ev.texto} (${E.qtd[p.id]}): ${p.nome} produz x${fmt(mult, 1)} por ${Math.round(dur)}s.`);
        recalcular();
    } else if (ev.tipo === 'ganho') {
        E.virais++;
        const valor = (Math.min(E.smkoins * ev.percBanco, spsAtual() * 60 * ev.minutosSps) + 13) * maxHab('sorte', 1) * (E.melhorias.has('top1_semana') ? 1.5 : 1);
        ganhar(valor);
        banner(ev.titulo, `${ev.texto} +${fmt(valor)} SMKoins`);
        numeroFlutuante(`+${fmtC(valor)}`, r.left + r.width / 2, r.top, 'dourado');
    } else {
        const dur = ev.dur * (E.melhorias.has('clipador') ? 2 : 1) * (1 + somaHab('durDourada'));
        const existente = buffs.find(b => b.id === ev.id);
        if (existente) existente.fim = Date.now() + dur * 1000;
        else buffs.push({ id: ev.id, titulo: ev.titulo, alvo: ev.alvo, mult: ev.mult, fim: Date.now() + dur * 1000, dur: dur * 1000, ruim: !!ev.ruim });
        if (ev.id === 'miojo') E.miojo++;
        banner(ev.titulo, ev.texto, ev.ruim ? 'ruim' : '');
    }
    checarConquistas(); renderBuffs(); atualizarContador();
}
function renderBuffs() {
    const agora = Date.now();
    let mudou = false;
    for (let i = buffs.length - 1; i >= 0; i--) if (buffs[i].fim <= agora) { buffs.splice(i, 1); mudou = true; }
    if (mudou) recalcular();
    $('buffs').innerHTML = buffs.map(b => {
        const pct = Math.max(0, (b.fim - agora) / b.dur * 100);
        return `<div class="buff ${b.ruim ? 'ruim' : ''}" title="${esc(b.titulo)}"><span>${esc(b.titulo)} <b>x${fmt(b.mult, 1)}</b></span><small>${Math.ceil((b.fim - agora) / 1000)}s</small><i style="width:${pct}%"></i></div>`;
    }).join('');
}

// ---------------- O Tabuleiro (reset / prestígio) ----------------
function editzPossiveis(total = E.totalGeral) { return Math.floor(Math.cbrt(total / 1e12)); }
function editzParaGanhar() { return Math.max(0, editzPossiveis() - E.editzTotais); }
function faltaProximoEditz() { return Math.pow(editzPossiveis() + 1, 3) * 1e12 - E.totalGeral; }
function abrirTabuleiro() { renderTabuleiro(); abrirModal('modal-tabuleiro'); }
function renderTabuleiro() {
    const ganho = editzParaGanhar();
    $('tab-editz').textContent = fmt(E.editzBanco);
    $('tab-bonus').textContent = `+${fmt(E.editzTotais * maxHab('editz', 0.01) * 100, 1)}% de SPS (${fmt(E.editzTotais)} Editz no total)`;
    $('tab-ganho').innerHTML = ganho > 0
        ? `Se desligar a live agora você ganha <strong>+${fmt(ganho)} Editz</strong>.`
        : `Ainda não dá Editz. Faltam <strong>${fmt(faltaProximoEditz())}</strong> SMKoins produzidos (no total) para o próximo.`;
    $('btn-ascender').disabled = ganho <= 0;
    $('arvore').innerHTML = HABILIDADES.map(h => {
        const comprado = temHab(h.id);
        const liberado = !h.req || h.req.every(r => temHab(r));
        const pode = !comprado && liberado && E.editzBanco >= h.custo;
        const reqTxt = !liberado ? `Requer: ${h.req.filter(r => !temHab(r)).map(r => HAB[r].nome).join(' + ')}` : '';
        return `<button class="hab ${comprado ? 'comprada' : ''} ${pode ? 'pode' : ''} ${!liberado ? 'travada' : ''}" ${comprado || !pode ? 'disabled' : ''} onclick="comprarHabilidade('${h.id}')">
            <span class="hab-ic">${liberado ? esc(h.icone) : '🔒'}</span>
            <strong>${esc(h.nome)}</strong><small>${esc(h.desc)}</small>
            <em>${comprado ? '✔ Comprada' : reqTxt || `${fmt(h.custo)} Editz`}</em></button>`;
    }).join('');
}
function comprarHabilidade(id) {
    const h = HAB[id]; if (!h || temHab(id) || E.editzBanco < h.custo || (h.req && !h.req.every(r => temHab(r)))) return;
    E.editzBanco -= h.custo; E.habilidades.add(id);
    recalcular(); renderTabuleiro(); renderLoja(); atualizarContador(); salvar();
    toast(`<span class="ic emoji mini">${esc(h.icone)}</span><div><small>Habilidade do Tabuleiro</small><strong>${esc(h.nome)}</strong></div>`, 'conquista');
}
async function ascender() {
    const ganho = editzParaGanhar(); if (ganho <= 0) return;
    const ok = await confirmar('🌌 Desligar a live e ascender?', `Você perde os SMKoins, produtores e melhorias desta live, mas ganha <strong>+${fmt(ganho)} Editz</strong> (cada um dá +1% de SPS para sempre). Conquistas e habilidades ficam.`, 'Desligar a live');
    if (!ok) return;
    fecharModal('modal-tabuleiro');
    document.body.classList.add('desligando');
    setTimeout(() => {
        E.editzBanco += ganho; E.editzTotais += ganho; E.ascensoes++;
        E.smkoins = 0; E.totalSessao = 0; E.inicioSessao = Date.now();
        PRODUTORES.forEach(p => E.qtd[p.id] = 0);
        E.melhorias.clear(); buffs.length = 0; combo = 0;
        if (temHab('p_8')) { E.qtd.lurkers = 10; E.qtd.mods = 5; }
        recalcular(); checarConquistas(); salvar();
        document.body.classList.remove('desligando'); document.body.classList.add('ligando');
        setTimeout(() => document.body.classList.remove('ligando'), 700);
        renderTudo(); abrirTabuleiro();
        banner('🌌 Nova live!', `+${fmt(ganho)} Editz. Use-os nas habilidades do Tabuleiro.`);
    }, 1100);
}

// ---------------- Salvar / carregar ----------------
function dadosSave() {
    return {
        versao: 2, smkoins: E.smkoins, totalSessao: E.totalSessao, totalGeral: E.totalGeral, cliques: E.cliques, ganhosClique: E.ganhosClique,
        compradosTotal: E.compradosTotal, inicioSessao: E.inicioSessao, inicioTotal: E.inicioTotal, editzBanco: E.editzBanco, editzTotais: E.editzTotais,
        ascensoes: E.ascensoes, douradas: E.douradas, miojo: E.miojo, vendas: E.vendas, aberturas: E.aberturas, segundos: E.segundos,
        perdidas: E.perdidas, virais: E.virais, comboMax: E.comboMax, quebrado: E.quebrado, qtd: E.qtd, melhorias: [...E.melhorias], conquistas: [...E.conquistas],
        habilidades: [...E.habilidades], ultimoSave: Date.now()
    };
}
function salvar(manual) {
    try { localStorage.setItem(CHAVE_SAVE, JSON.stringify(dadosSave())); E.ultimoSave = Date.now(); if (manual) toast('💾 Jogo salvo!'); }
    catch (e) { console.warn('Falha ao salvar', e); }
}
function aplicarSave(s) {
    const num = v => Number.isFinite(+v) ? +v : 0;
    if (s.versao === 2) {
        Object.assign(E, {
            smkoins: num(s.smkoins), totalSessao: num(s.totalSessao), totalGeral: num(s.totalGeral), cliques: num(s.cliques), ganhosClique: num(s.ganhosClique),
            compradosTotal: num(s.compradosTotal), inicioSessao: num(s.inicioSessao) || Date.now(), inicioTotal: num(s.inicioTotal) || Date.now(),
            editzBanco: num(s.editzBanco), editzTotais: num(s.editzTotais), ascensoes: num(s.ascensoes), douradas: num(s.douradas), miojo: num(s.miojo),
            vendas: num(s.vendas), aberturas: num(s.aberturas), segundos: num(s.segundos), perdidas: num(s.perdidas), virais: num(s.virais),
            comboMax: num(s.comboMax), quebrado: num(s.quebrado),
            ultimoSave: num(s.ultimoSave) || Date.now()
        });
        PRODUTORES.forEach(p => E.qtd[p.id] = Math.max(0, Math.floor(num(s.qtd && s.qtd[p.id]))));
        E.melhorias = new Set((s.melhorias || []).filter(id => MELH[id]));
        E.conquistas = new Set((s.conquistas || []).filter(id => CONQUISTAS.some(c => c.id === id)));
        E.habilidades = new Set((s.habilidades || []).filter(id => HAB[id]));
        return;
    }
    // Save da versão antiga (1.x)
    Object.assign(E, {
        smkoins: num(s.smkoins), totalSessao: num(s.smkoinsGanhosSessao), totalGeral: num(s.smkoinsDesdeOInicio) || num(s.smkoins),
        cliques: num(s.cliquesTotais), ganhosClique: num(s.smkoinsPorCliqueTotais), compradosTotal: num(s.estruturasCompradasTotais),
        inicioSessao: num(s.tempoDeJogoSessao) || Date.now(), inicioTotal: num(s.tempoDeJogoTotal) || Date.now(),
        editzBanco: num(s.editzBanco), editzTotais: num(s.editzTotais), ultimoSave: Date.now()
    });
    (s.estruturas || []).forEach(x => { if (x && PROD[x.id]) E.qtd[x.id] = Math.max(0, Math.floor(num(x.qtd))); });
    (s.upgrades || []).forEach(x => { if (x && x.comprado && MELH[x.id]) E.melhorias.add(x.id); });
    (s.conquistas || []).forEach(x => { if (x && x.atingido) E.conquistas.add(x.id); });
    (s.prestigeUpgrades || []).forEach(x => { if (x && x.comprado && HAB[x.id]) E.habilidades.add(x.id); });
}
function carregar() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(CHAVE_SAVE)); } catch (e) { }
    if (s && typeof s === 'object') aplicarSave(s);
    E.aberturas++;
    recalcular();
    // Ganhos enquanto estava fora
    const fora = (Date.now() - E.ultimoSave) / 1000;
    if (s && fora > 60 && C.sps > 0) {
        const pct = maxHab('offline', 0.10);
        const seg = Math.min(fora, 7 * 86400);
        const ganho = C.sps * seg * pct;
        ganhar(ganho);
        $('offline-texto').innerHTML = `Você ficou fora por <strong>${fmtTempo(fora * 1000)}</strong>. A live seguiu rodando no VOD e rendeu <strong>+${fmt(ganho)} SMKoins</strong> (${Math.round(pct * 100)}% da produção).`;
        $('offline-dica').style.display = pct < 0.35 ? '' : 'none';
        setTimeout(() => abrirModal('modal-offline'), 400);
    }
}
function exportarSave() {
    salvar();
    const txt = btoa(unescape(encodeURIComponent(JSON.stringify(dadosSave()))));
    $('save-texto').value = txt; $('save-texto').select();
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('📋 Código do save copiado!'), () => { });
}
async function importarSave() {
    const txt = $('save-texto').value.trim(); if (!txt) return toast('Cole o código do save na caixa.');
    let s; try { s = JSON.parse(decodeURIComponent(escape(atob(txt)))); } catch (e) { return toast('Código de save inválido.'); }
    if (!(await confirmar('Importar save?', 'O progresso atual será substituído.', 'Importar'))) return;
    localStorage.setItem(CHAVE_SAVE, JSON.stringify(s)); location.reload();
}
async function apagarTudo() {
    if (!(await confirmar('🗑️ Apagar TODO o progresso?', 'Isso apaga tudo, inclusive Editz, conquistas e habilidades. Não dá para desfazer!', 'Apagar tudo'))) return;
    salvarAoSair = false; localStorage.removeItem(CHAVE_SAVE); location.reload();
}

// ---------------- Interface ----------------
function atualizarContador() {
    $('smkoins').textContent = fmt(Math.floor(E.smkoins));
    const s = spsAtual();
    $('sps').textContent = fmt(s, 1);
    $('sps').parentElement.classList.toggle('turbo', multBuff('sps') > 1);
    $('sps').parentElement.classList.toggle('lento', multBuff('sps') < 1);
    $('por-clique').textContent = fmt(valorClique(), 1);
    const mc = multCombo();
    $('combo-barra').style.width = combo + '%';
    $('combo-txt').textContent = `Combo x${mc.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    $('combo').classList.toggle('ativo', combo > 0); $('combo').classList.toggle('cheio', combo >= 100);
    document.title = `${fmtC(E.smkoins)} SMKoins · SMKlicker`;
    // disponibilidade na loja
    document.querySelectorAll('#lista-produtores .produtor').forEach(el => {
        const p = PROD[el.dataset.id]; if (!p) return;
        const n = qtdDaCompra(p), custo = vendendo ? valorVenda(p, n) : custoProd(p, n);
        el.classList.toggle('pode', vendendo ? n > 0 : E.smkoins >= custo);
        const pr = el.querySelector('.preco'); const novo = fmtC(custo);
        if (pr && pr.textContent !== novo) pr.textContent = novo;
        if (modoCompra === 'max' || vendendo) { const q = el.querySelector('.qtd-compra'); if (q) q.textContent = `x${n}`; }
        const bar = el.querySelector('.prod-progresso'); if (bar) bar.style.width = (vendendo ? 0 : Math.min(100, E.smkoins / custo * 100)) + '%';
    });
    document.querySelectorAll('#grade-melhorias .melhoria').forEach(el => {
        const m = MELH[el.dataset.id]; if (m) el.classList.toggle('pode', E.smkoins >= custoMelhoria(m));
    });
    if (modalAberto('modal-tabuleiro')) $('btn-ascender').disabled = editzParaGanhar() <= 0;
    $('aviso-editz').hidden = editzParaGanhar() <= 0;
}

function renderLoja() {
    // Melhorias disponíveis (mais baratas primeiro)
    const disp = MELHORIAS.filter(melhoriaDisponivel).sort((a, b) => custoMelhoria(a) - custoMelhoria(b));
    $('qtd-melhorias').textContent = disp.length ? `${disp.length}` : '';
    $('btn-comprar-todas').hidden = disp.length < 2;
    $('grade-melhorias').innerHTML = disp.length
        ? disp.map(m => `<button class="melhoria ${m.clipe ? 'clipe' : ''}" data-id="${m.id}" onclick="tocarMelhoria('${m.id}')" onmouseenter="tooltipMelhoria('${m.id}', event)" onmouseleave="esconderTooltip()" aria-label="${esc(m.nome)}">${iconeHtml(m.icone)}</button>`).join('')
        : '<p class="vazio">Nenhuma melhoria por enquanto. Continue comprando produtores!</p>';
    // Produtores
    let html = '', mostrouMisterio = false;
    PRODUTORES.forEach((p, i) => {
        if (produtorVisivel(i)) {
            const n = qtdDaCompra(p), preco = vendendo ? valorVenda(p, n) : custoProd(p, n);
            const rende = E.qtd[p.id] ? `${fmtC(C.porProd[p.id])}/s` : '';
            html += `<button class="produtor" data-id="${p.id}" onclick="comprarProdutor('${p.id}')" onmouseenter="tooltipProdutor('${p.id}', event)" onmouseleave="esconderTooltip()">
                <span class="prod-ic">${esc(p.icone)}</span>
                <span class="prod-info"><strong>${esc(p.nome)}</strong><span class="prod-preco">${vendendo ? '💰 +' : '🦋 '}<span class="preco">${fmtC(preco)}</span>${n > 1 || modoCompra === 'max' || vendendo ? ` <span class="qtd-compra">x${n}</span>` : ''}${rende ? `<span class="prod-rende">${rende}</span>` : ''}</span><small class="prod-desc">${esc(p.desc)}</small></span>
                <span class="prod-qtd">${E.qtd[p.id]}</span><i class="prod-progresso"></i></button>`;
        } else if (!mostrouMisterio) {
            mostrouMisterio = true;
            html += `<div class="produtor misterio"><span class="prod-ic">❔</span><span class="prod-info"><strong>???</strong><span class="prod-preco">🦋 ${fmtC(custoProd(p, 1))}</span></span></div>`;
        }
    });
    $('lista-produtores').innerHTML = html;
    atualizarContador();
}

function renderSala() {
    const total = C.sps || 1;
    const linhas = PRODUTORES.filter(p => E.qtd[p.id] > 0).map(p => {
        const q = E.qtd[p.id], pct = C.porProd[p.id] / total * 100;
        return `<div class="sala-linha"><div class="sala-topo"><span>${esc(p.icone)} <strong>${esc(p.nome)}</strong> · ${q}</span><span>${fmtC(C.porProd[p.id])}/s · ${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</span></div>
            <div class="sala-faixa">${esc(p.icone).repeat(Math.min(q, 36))}${q > 36 ? `<em>+${q - 36}</em>` : ''}</div><i class="sala-barra" style="width:${Math.max(1, pct)}%"></i></div>`;
    });
    $('sala-lista').innerHTML = linhas.length ? linhas.join('') : '<p class="vazio">A live ainda está vazia. Clique na borboleta e contrate seus primeiros Lurkers!</p>';
    const hype = (C.hypeFator - 1) * 100;
    $('sala-hype').innerHTML = `🏆 ${E.conquistas.size}/${CONQUISTAS.length} conquistas${hype > 0 ? ` · Hype do chat <b>+${fmt(hype, 1)}%</b>` : ''}${E.editzTotais ? ` · 🌌 Editz <b>+${fmt((C.editzFator - 1) * 100, 1)}%</b>` : ''}`;
}

function renderTudo() { recalcular(); renderLoja(); renderSala(); renderBuffs(); atualizarContador(); }

// ---------------- Tooltip / detalhe ----------------
function textoMelhoria(m) {
    const custo = custoMelhoria(m);
    return `<div class="tt-cab">${iconeHtml(m.icone)}<div><strong>${esc(m.nome)}</strong><small>${m.clipe ? '🎬 Momento clássico · ' : ''}${{ global: 'Global', estrutura: PROD[m.alvo] ? PROD[m.alvo].nome : 'Produtor', clique: 'Clique', cliqueProd: 'Clique', hype: 'Hype', dourada: 'Borboleta Dourada', sinergia: 'Sinergia' }[m.tipo] || ''}</small></div></div>
        <p>${esc(m.desc)}</p><div class="tt-preco ${E.smkoins >= custo ? 'ok' : ''}">🦋 ${fmt(custo)}</div>`;
}
function textoProdutor(p) {
    const q = E.qtd[p.id], cada = q ? C.porProd[p.id] / q : p.sps * C.multProd[p.id] * C.fatorFinal;
    return `<div class="tt-cab"><span class="ic emoji">${esc(p.icone)}</span><div><strong>${esc(p.nome)}</strong><small>Você tem ${q}</small></div></div>
        <p>${esc(p.desc)}</p><ul><li>Cada um produz <b>${fmt(cada, 1)}</b>/s</li>${q ? `<li>Total: <b>${fmt(C.porProd[p.id], 1)}</b>/s (${(C.porProd[p.id] / (C.sps || 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da live)</li>` : ''}</ul>`;
}
function posicionarTooltip(ev) {
    const t = $('tooltip'), w = t.offsetWidth, h = t.offsetHeight;
    let x = ev.clientX - w - 16, y = ev.clientY - 10;
    if (x < 8) x = ev.clientX + 16;
    y = Math.min(Math.max(8, y), innerHeight - h - 8);
    t.style.left = x + 'px'; t.style.top = y + 'px';
}
function tooltipMelhoria(id, ev) { if (ehToque()) return; const t = $('tooltip'); t.innerHTML = textoMelhoria(MELH[id]); t.style.display = 'block'; posicionarTooltip(ev); }
function tooltipProdutor(id, ev) { if (ehToque()) return; const t = $('tooltip'); t.innerHTML = textoProdutor(PROD[id]); t.style.display = 'block'; posicionarTooltip(ev); }
function esconderTooltip() { $('tooltip').style.display = 'none'; }
function tocarMelhoria(id) {
    if (!ehToque()) return comprarMelhoria(id);
    const m = MELH[id];
    $('detalhe-corpo').innerHTML = textoMelhoria(m);
    $('detalhe-comprar').onclick = () => comprarMelhoria(id);
    $('detalhe-comprar').disabled = E.smkoins < custoMelhoria(m);
    abrirModal('modal-detalhe');
}
function fecharDetalhe() { fecharModal('modal-detalhe'); }

// ---------------- Modais / avisos ----------------
function abrirModal(id) { $(id).classList.add('aberto'); esconderTooltip(); }
function fecharModal(id) { $(id).classList.remove('aberto'); }
function modalAberto(id) { return $(id).classList.contains('aberto'); }
let resolverConfirmacao = null;
function confirmar(titulo, html, botao = 'Confirmar') {
    $('confirm-titulo').textContent = titulo; $('confirm-texto').innerHTML = html; $('confirm-ok').textContent = botao;
    abrirModal('modal-confirmacao');
    return new Promise(r => resolverConfirmacao = r);
}
function responderConfirmacao(v) { fecharModal('modal-confirmacao'); if (resolverConfirmacao) resolverConfirmacao(v); resolverConfirmacao = null; }
function toast(html, tipo = '') {
    const box = $('toasts'); const el = document.createElement('div');
    el.className = 'toast ' + tipo; el.innerHTML = html; box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(() => { el.classList.add('saindo'); setTimeout(() => el.remove(), 400); }, 3800);
}
function banner(titulo, texto, tipo = '') {
    const b = $('banner'); b.className = 'banner mostrar ' + tipo;
    b.innerHTML = `<strong>${esc(titulo)}</strong><span>${esc(texto)}</span>`;
    clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('mostrar'), 4200);
}

function abrirConquistas() {
    const grupos = [['🖱️ Cliques', c => c.req[0] === 'cliques'], ['⚡ Produção', c => c.req[0] === 'sps' || c.req[0] === 'spsEst' || c.req[0] === 'total'],
        ['🏗️ Produtores', c => c.req[0].startsWith('est:')], ['✨ Especiais', c => !['cliques', 'sps', 'spsEst', 'total'].includes(c.req[0]) && !c.req[0].startsWith('est:')]];
    $('conq-resumo').textContent = `${E.conquistas.size} de ${CONQUISTAS.length} (${Math.floor(E.conquistas.size / CONQUISTAS.length * 100)}%) · cada uma aumenta o Hype do chat`;
    $('conq-grupos').innerHTML = grupos.map(([nome, f]) => {
        const lista = CONQUISTAS.filter(f);
        return `<h4>${nome} <small>${lista.filter(c => E.conquistas.has(c.id)).length}/${lista.length}</small></h4><div class="grade-conq">${lista.map(c => {
            const ok = E.conquistas.has(c.id);
            return `<div class="conq ${ok ? 'ok' : ''}" tabindex="0" title="${ok ? esc(c.nome + ' — ' + c.desc) : '??? — ' + esc(c.desc)}" onclick="mostrarConquista('${c.id}')">${ok ? iconeHtml(c.icone) : '<span class="ic emoji">❔</span>'}</div>`;
        }).join('')}</div>`;
    }).join('');
    const compradas = MELHORIAS.filter(m => E.melhorias.has(m.id));
    $('melh-resumo').textContent = `${compradas.length} de ${MELHORIAS.length} melhorias compradas nesta live`;
    $('melh-compradas').innerHTML = compradas.map(m => `<div class="conq ok" title="${esc(m.nome + ' — ' + m.desc)}">${iconeHtml(m.icone)}</div>`).join('') || '<p class="vazio">Nenhuma ainda.</p>';
    $('conq-detalhe').textContent = 'Toque numa conquista para ver o que ela pede.';
    abrirModal('modal-conquistas');
}
function mostrarConquista(id) {
    const c = CONQUISTAS.find(x => x.id === id), ok = E.conquistas.has(id);
    $('conq-detalhe').innerHTML = `<strong>${ok ? esc(c.nome) : '???'}</strong> · ${esc(c.desc)} ${ok ? '✅' : '🔒'}`;
}
function abrirEstatisticas() {
    const linhas = [
        ['SMKoins no banco', fmt(E.smkoins)], ['Produzidos nesta live', fmt(E.totalSessao)], ['Produzidos desde sempre', fmt(E.totalGeral)],
        ['SMKoins por segundo', fmt(spsAtual(), 1)], ['SMKoins por clique', fmt(valorClique(), 1)], ['Cliques na borboleta', fmt(E.cliques)],
        ['Ganhos com cliques', fmt(E.ganhosClique)], ['Produtores comprados', fmt(E.compradosTotal)], ['Borboletas Douradas pegas', fmt(E.douradas)],
        ['Borboletas que fugiram', fmt(E.perdidas)], ['Produtores vendidos', fmt(E.vendas)], ['Vezes que abriu o jogo', fmt(E.aberturas)],
        ['Lives encerradas (resets)', fmt(E.ascensoes)], ['Editz (total)', fmt(E.editzTotais)], ['Duração desta live', fmtTempo(Date.now() - E.inicioSessao)],
        ['Tempo jogando (com a aba aberta)', fmtTempo(E.segundos * 1000)], ['Versão', VERSAO]
    ];
    $('stats-lista').innerHTML = linhas.map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
    abrirModal('modal-stats');
}

// ---------------- Plantão (notícias) ----------------
let ultimaNoticia = -1;
function proximaNoticia() {
    const pool = NOTICIAS.map((n, i) => [n, i]).filter(([n]) => !n.min || E.totalGeral >= n.min);
    let escolha; do { escolha = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && escolha[1] === ultimaNoticia);
    ultimaNoticia = escolha[1];
    const el = $('noticia'), caixa = el.parentElement;
    el.textContent = escolha[0].t;
    const dist = el.scrollWidth + caixa.clientWidth;
    el.style.setProperty('--de', caixa.clientWidth + 'px');
    el.style.setProperty('--ate', -el.scrollWidth + 'px');
    el.style.animation = 'none'; void el.offsetWidth;
    el.style.animation = `letreiro ${Math.max(14, dist / 45)}s linear 1`;
}

// ---------------- Chat da live (simulado) ----------------
let proximoChat = 0;
function reacaoChat(tipo) {
    const lista = (tipo && CHAT.reacoes[tipo]) || CHAT.geral;
    const autor = CHAT.nomes[Math.floor(Math.random() * CHAT.nomes.length)];
    let txt = lista[Math.floor(Math.random() * lista.length)];
    if (!tipo && Math.random() < 0.25 && E.qtd) {
        const meus = PRODUTORES.filter(p => E.qtd[p.id] > 0);
        if (meus.length) { const p = meus[Math.floor(Math.random() * meus.length)]; txt = CHAT.sobre[Math.floor(Math.random() * CHAT.sobre.length)].replace('{p}', p.nome).replace('{n}', E.qtd[p.id]); }
    }
    const box = $('chat'); if (!box) return;
    const el = document.createElement('div'); el.className = 'chat-msg' + (tipo ? ' destaque' : '');
    el.innerHTML = `<b style="color:${autor[1]}">${esc(autor[0])}</b>${autor[2] ? `<span class="selo">${autor[2]}</span>` : ''}<span>${esc(txt)}</span>`;
    box.appendChild(el);
    while (box.children.length > 40) box.firstElementChild.remove();
    box.scrollTop = box.scrollHeight;
}

// ---------------- Navegação (celular) ----------------
function mudarAba(aba) {
    document.body.dataset.aba = aba;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === aba));
    if (aba !== 'sala') scrollTo(0, 0);
    if (aba === 'sala') { renderSala(); $('chat').scrollTop = 1e9; }
}

// ---------------- Loop principal ----------------
let ultimoTick = performance.now(), contaTick = 0, salvarAoSair = true;
function tick() {
    const agora = performance.now();
    const dt = Math.min(1, (agora - ultimoTick) / 1000); ultimoTick = agora;
    ganhar(spsAtual() * dt);
    if (!document.hidden) E.segundos += dt;
    if (agora - ultimoClique > 1200 && combo > 0) combo = Math.max(0, combo - 40 * dt);
    if (E.totalSessao >= 1e6 && E.smkoins < 1 && !E.quebrado) { E.quebrado = 1; checarConquistas(); }
    contaTick++;
    atualizarContador();
    if (contaTick % 10 === 0) {
        const antes = buffs.length; renderBuffs();
        if (buffs.length !== antes) atualizarContador();
        if (Date.now() >= proximaDourada) { surgirDourada(); proximaDourada = Date.now() + intervaloDourada(); }
        checarConquistas();
        if (contaTick % 50 === 0) { renderLoja(); if (document.body.dataset.aba === 'sala' || innerWidth > 900) renderSala(); }
        if (contaTick % 300 === 0) salvar();
        if (Date.now() >= proximoChat) { reacaoChat(); proximoChat = Date.now() + 2500 + Math.random() * 4500; }
    }
}

function iniciar() {
    carregar();
    renderTudo(); checarConquistas(); proximaNoticia();
    mudarAba('live');
    const b = $('borboleta');
    b.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); clicar(e); } });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clicar(); } });
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('mousedown', e => { if (e.target === m && m.id !== 'modal-confirmacao') fecharModal(m.id); }));
    document.addEventListener('mousemove', e => { if ($('tooltip').style.display === 'block') posicionarTooltip(e); });
    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); salvar(true); }
        if (e.key === 'Escape') document.querySelectorAll('.modal.aberto').forEach(m => m.id !== 'modal-confirmacao' && fecharModal(m.id));
    });
    window.addEventListener('pagehide', () => { if (salvarAoSair) salvar(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && salvarAoSair) salvar(); });
    setInterval(tick, 100);
    $('noticia').addEventListener('animationend', () => setTimeout(proximaNoticia, 1500));
    for (let i = 0; i < 4; i++) reacaoChat();
}
document.addEventListener('DOMContentLoaded', iniciar);
