'use strict';
/* =====================================================================
   Jogo dos 100 · motor do jogo
   As fases ficam em fases.js (FASES), uma por dia.
   ===================================================================== */
const CHAVE_SAVES = 'jogo100_saves_v2';
const CHAVE_TEMA = 'jogo100_tema';
const VIDAS = 3;
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DATAS = Object.keys(FASES).sort();
const PRIMEIRA = DATAS[0], ULTIMA = DATAS[DATAS.length - 1];

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function lerJSON(chave, padrao) { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch (e) { return padrao; } }
function gravarJSON(chave, v) { try { localStorage.setItem(chave, JSON.stringify(v)); } catch (e) { } }

// ---------------- Datas ----------------
const doisDig = n => String(n).padStart(2, '0');
const isoDe = d => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`;
const hojeISO = () => isoDe(new Date());
const dataBR = iso => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
function diaAnterior(iso) { const [a, m, d] = iso.split('-').map(Number); return isoDe(new Date(a, m - 1, d - 1)); }

// ---------------- Comparação de respostas ----------------
// Tudo vira "chave": sem acento, minúsculo, sem pontuação, sem artigos e com plural/feminino simplificados.
const LIGACAO = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas', 'pra', 'pro', 'para', 'com', 'ao', 'aos', 'se', 'eu', 'ele', 'ela', 'meu', 'minha', 'seu', 'sua']);
function normalizar(t) {
    return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/ç/g, 'c').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function raiz(p) {
    if (p.length > 4 && /(oes|aes)$/.test(p)) p = p.slice(0, -3) + 'ao';
    else if (p.length > 4 && p.endsWith('ns')) p = p.slice(0, -2) + 'm';
    else if (p.length > 3 && p.endsWith('s')) p = p.slice(0, -1);
    if (p.length > 4 && /[aei]r$/.test(p)) p = p.slice(0, -1);        // verbos: ficar → fica
    if (p.length > 3 && /[aoei]$/.test(p)) p = p.slice(0, -1);
    return p;
}
const palavras = t => normalizar(t).split(' ').filter(p => p && !LIGACAO.has(p)).map(raiz);
const chave = t => palavras(t).join(' ');
const semLigacao = t => normalizar(t).split(' ').filter(p => p && !LIGACAO.has(p)).join(' ');
// Palavras genéricas que sozinhas não contam como acerto ("fazer", "ver"...)
const GENERICAS = new Set(['fazer', 'faz', 'ver', 've', 'ir', 'vai', 'tomar', 'toma', 'ter', 'tem', 'dar', 'da', 'ficar', 'fica', 'pegar', 'pega', 'usar', 'usa', 'sair', 'sai', 'coisa', 'algo', 'muito', 'mais', 'bem', 'todo', 'tudo', 'outro', 'outra'].map(raiz));

// distância de edição (com troca de letras vizinhas)
function distancia(a, b, limite) {
    if (Math.abs(a.length - b.length) > limite) return limite + 1;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        let menor = Infinity;
        for (let j = 1; j <= b.length; j++) {
            const c = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            menor = Math.min(menor, d[i][j]);
        }
        if (menor > limite) return limite + 1;
    }
    return d[a.length][b.length];
}
const tolerancia = n => n <= 3 ? 0 : n <= 7 ? 1 : 2;
const parecido = (a, b) => a === b || distancia(a, b, tolerancia(Math.min(a.length, b.length))) <= tolerancia(Math.min(a.length, b.length));

// formas aceitas de uma resposta: o texto, as partes separadas por "/" e as outras formas cadastradas
function formasDe(r) {
    const lista = [r[0], ...r[0].split(/\s*\/\s*|\s+-\s+/), ...(r[2] || [])];
    const vistas = new Set();
    return lista.map(t => ({ k: chave(t), n: semLigacao(t) })).filter(f => f.k && !vistas.has(f.k) && vistas.add(f.k));
}
// nota do palpite para uma resposta: 4 exato, 3 com erro de digitação, 2 palpite contém a resposta, 1 palavra-chave da resposta
function notaPalpite(palpite, formas) {
    const cp = chave(palpite); if (!cp) return 0;
    const pp = cp.split(' '), np = semLigacao(palpite);
    let melhor = 0;
    for (const { k: f, n } of formas) {
        if (cp === f) return 4;
        if (parecido(cp, f) || parecido(np, n)) { melhor = Math.max(melhor, 3); continue; }
        const pf = f.split(' ');
        // o palpite tem todas as palavras da resposta (ex.: "comer muita farofa" → "farofa")
        if (pf.every(w => pp.includes(w)) && pf.some(w => w.length >= 3 && !GENERICAS.has(w))) melhor = Math.max(melhor, 2);
        // o palpite é uma palavra importante da resposta (ex.: "fogos" → "ver os fogos")
        else if (pp.length === 1 && pf.length > 1 && pp[0].length >= 4 && !GENERICAS.has(pp[0]) && pf.some(w => w === pp[0] || (w.length >= 6 && parecido(pp[0], w)))) melhor = Math.max(melhor, 1);
    }
    return melhor;
}

// ---------------- Saves ----------------
let saves = lerJSON(CHAVE_SAVES, {});
localStorage.removeItem('jogoDos100_allSaves');     // saves das fases de teste antigas
function novoSave(data) { return { data, achadas: [], erros: [], dicas: {}, totalDicas: 0, status: 'jogando' }; }
function pontosDe(s) { const f = FASES[s.data]; return s.achadas.reduce((t, i) => t + f.r[i][1], 0); }
function salvar() { saves[S.data] = S; gravarJSON(CHAVE_SAVES, saves); }

// ---------------- Telas e modais ----------------
function mudarTela(nome) {
    document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === 'tela-' + nome));
    document.body.dataset.tela = nome;
    if (nome === 'menu') atualizarMenu();
    window.scrollTo(0, 0);
}
const abrirModal = id => $(id).classList.add('aberto');
const fecharModal = id => $(id).classList.remove('aberto');
let timerToast = null;
function toast(texto, tipo = '') {
    const t = $('toast'); t.textContent = texto; t.className = 'toast visivel ' + tipo;
    clearTimeout(timerToast); timerToast = setTimeout(() => t.classList.remove('visivel'), 1800);
}
function aplicarTema(t) { document.documentElement.dataset.theme = t; gravarJSON(CHAVE_TEMA, t); }

// ---------------- Menu ----------------
function estatisticas() {
    const fins = Object.values(saves).filter(s => FASES[s.data] && s.status !== 'jogando');
    const pts = fins.map(pontosDe);
    let seq = 0, d = hojeISO();
    if (!(saves[d] && saves[d].status !== 'jogando')) d = diaAnterior(d);
    while (saves[d] && saves[d].status !== 'jogando') { seq++; d = diaAnterior(d); }
    return { jogados: fins.length, seq, media: pts.length ? Math.round(pts.reduce((a, b) => a + b, 0) / pts.length) : 0, melhor: pts.length ? Math.max(...pts) : 0 };
}
function atualizarMenu() {
    const hoje = hojeISO();
    const temHoje = !!FASES[hoje];
    $('hoje-data').textContent = temHoje ? dataBR(hoje) : (hoje < PRIMEIRA ? 'Em breve' : 'Fim da temporada');
    $('hoje-rotulo').textContent = temHoje ? `Desafio de hoje · #${DATAS.indexOf(hoje) + 1}` : 'Desafio de hoje';
    const s = saves[hoje];
    const st = $('hoje-status');
    if (!temHoje) { st.textContent = 'Novas perguntas em breve!'; st.className = 'status'; }
    else if (!s) { st.textContent = 'Ainda não jogado'; st.className = 'status'; }
    else if (s.status === 'jogando') { st.textContent = `Em andamento · ${pontosDe(s)}/100`; st.className = 'status jogando'; }
    else { st.textContent = `${s.status === 'venceu' ? '🏆 Completo' : '✅ Terminado'} · ${pontosDe(s)}/100`; st.className = 'status ' + s.status; }
    $('btn-jogar').innerHTML = !temHoje ? '<i class="fa-regular fa-calendar"></i> Calendário'
        : s && s.status !== 'jogando' ? '<i class="fa-solid fa-eye"></i> Ver resultado' : s ? '<i class="fa-solid fa-play"></i> Continuar' : '<i class="fa-solid fa-play"></i> Jogar';
    const e = estatisticas();
    $('st-jogados').textContent = e.jogados; $('st-seq').textContent = e.seq; $('st-media').textContent = e.media; $('st-melhor').textContent = e.melhor;
}

// ---------------- Partida ----------------
let F = null, S = null, formas = [];
function abrirDia(data) {
    if (!FASES[data] || data > hojeISO()) return toast('Esse dia ainda não está disponível.');
    F = FASES[data]; S = saves[data] || novoSave(data);
    formas = F.r.map(formasDe);
    fecharModal('modal-calendario'); fecharModal('modal-fim');
    mudarTela('jogo');
    $('jogo-data').innerHTML = `<i class="fa-regular fa-calendar"></i> ${dataBR(data)}${data === hojeISO() ? ' · Hoje' : ''}`;
    $('pergunta').textContent = F.p;
    renderQuadro(); renderErros(); renderPlacar();
    $('palpite').value = '';
    if (S.status !== 'jogando') setTimeout(() => mostrarFim(), 350);
    else if (matchMedia('(pointer: fine)').matches) $('palpite').focus();
}

function textoDica(texto, nivel) {
    let primeira = true;
    return [...texto].map(c => {
        if (c === ' ') return ' ';
        if (!/[\p{L}\p{N}]/u.test(c)) return c;
        if (nivel >= 2 && primeira) { primeira = false; return c; }
        primeira = false; return '_';
    }).join('');
}
function renderQuadro(novo = -1) {
    const acabou = S.status !== 'jogando';
    $('quadro').innerHTML = F.r.map((r, i) => {
        const achada = S.achadas.includes(i), nivel = S.dicas[i] || 0;
        const cls = achada ? 'achada' : acabou ? 'perdida' : 'oculta';
        const texto = achada || acabou ? esc(r[0]) : nivel ? `<span class="dica">${esc(textoDica(r[0], nivel))}</span>` : '<span class="interrogacao">? ? ?</span>';
        return `<li class="linha ${cls}${i === novo ? ' nova' : ''}" style="--pct:${r[1]}%">
            <span class="num">${i + 1}</span><span class="texto">${texto}</span>
            <span class="pts">${achada || acabou ? r[1] : ''}</span></li>`;
    }).join('');
}
function renderErros() {
    $('erros').hidden = !S.erros.length;
    $('erros-lista').innerHTML = S.erros.map(e => `<span class="chip-erro"><i class="fa-solid fa-xmark"></i> ${esc(e)}</span>`).join('');
}
function renderPlacar() {
    const vivas = VIDAS - S.erros.length;
    $('vidas').innerHTML = Array.from({ length: VIDAS }, (_, i) => `<i class="fa-solid fa-heart ${i < vivas ? '' : 'perdida'}"></i>`).join('');
    $('pontos').textContent = pontosDe(S);
    $('dicas-txt').textContent = S.totalDicas ? S.totalDicas : '';
    const acabou = S.status !== 'jogando';
    $('form-palpite').classList.toggle('travado', acabou);
    $('palpite').disabled = acabou; $('btn-dica').disabled = acabou;
    $('btn-desistir').hidden = acabou;
    $('aviso').textContent = acabou ? '' : `${S.achadas.length} de ${F.r.length} respostas`;
}

function palpitar(texto) {
    if (!S || S.status !== 'jogando') return;
    texto = texto.trim().slice(0, 40);
    if (!chave(texto)) return;
    const cp = chave(texto);
    if (S.erros.some(e => chave(e) === cp)) { toast('Você já tentou isso!', 'info'); return; }
    // melhor resposta para o palpite (as ainda escondidas têm prioridade no empate)
    let alvo = -1, nota = 0;
    F.r.forEach((r, i) => {
        const n = notaPalpite(texto, formas[i]);
        const ganha = n > nota || (n === nota && n > 0 && S.achadas.includes(alvo) && !S.achadas.includes(i));
        if (ganha) { alvo = i; nota = n; }
    });
    if (alvo >= 0 && S.achadas.includes(alvo)) { toast('Essa você já descobriu!', 'info'); return; }
    if (alvo >= 0) {
        S.achadas.push(alvo);
        renderQuadro(alvo);
        toast(`✅ ${F.r[alvo][0]} · +${F.r[alvo][1]}`, 'bom');
        if (S.achadas.length === F.r.length) S.status = 'venceu';
    } else {
        S.erros.push(texto);
        renderErros();
        $('form-palpite').classList.remove('tremer'); void $('form-palpite').offsetWidth; $('form-palpite').classList.add('tremer');
        const vivas = VIDAS - S.erros.length;
        toast(vivas > 0 ? `❌ Não está no quadro · ${vivas} ${vivas === 1 ? 'vida' : 'vidas'}` : '💀 Acabaram as vidas!', 'ruim');
        if (vivas <= 0) S.status = 'perdeu';
    }
    salvar(); renderPlacar();
    if (S.status !== 'jogando') { renderQuadro(); setTimeout(mostrarFim, 900); }
}

function usarDica() {
    if (!S || S.status !== 'jogando') return;
    const ocultas = F.r.map((_, i) => i).filter(i => !S.achadas.includes(i));
    // primeiro mostra o tamanho de todas, depois a primeira letra; sempre das mais populares para as menos
    const alvo = ocultas.find(i => !S.dicas[i]) ?? ocultas.find(i => S.dicas[i] === 1);
    if (alvo === undefined) return toast('Não tem mais dicas para dar!', 'info');
    S.dicas[alvo] = (S.dicas[alvo] || 0) + 1; S.totalDicas++;
    salvar(); renderQuadro(); renderPlacar();
    toast(S.dicas[alvo] === 1 ? `💡 Tamanho da resposta ${alvo + 1}` : `💡 Primeira letra da resposta ${alvo + 1}`, 'info');
}
function desistir() {
    if (!S || S.status !== 'jogando') return;
    if (!confirm('Desistir e ver todas as respostas? Os pontos ficam como estão.')) return;
    S.status = 'perdeu'; S.desistiu = true; salvar();
    renderQuadro(); renderPlacar(); mostrarFim();
}

// ---------------- Fim ----------------
function gradeEmoji() {
    return F.r.map((_, i) => S.achadas.includes(i) ? (S.dicas[i] ? '🟨' : '🟩') : '⬛').join('');
}
function mostrarFim() {
    const pts = pontosDe(S), venceu = S.status === 'venceu';
    $('fim-emoji').textContent = venceu ? (S.erros.length || S.totalDicas ? '🏆' : '👑') : pts >= 60 ? '🔥' : pts >= 30 ? '👍' : '😅';
    $('fim-titulo').textContent = venceu ? (S.erros.length || S.totalDicas ? 'Quadro completo!' : 'Perfeito! Sem erros nem dicas!')
        : S.desistiu ? 'Você desistiu' : pts >= 60 ? 'Mandou bem!' : pts >= 30 ? 'Nada mal!' : 'Foi difícil hoje...';
    $('fim-pontos').textContent = pts;
    $('fim-grade').textContent = gradeEmoji();
    $('fim-vidas').textContent = '❤️'.repeat(VIDAS - S.erros.length) + '🖤'.repeat(S.erros.length);
    $('fim-dicas').textContent = S.totalDicas;
    $('fim-achadas').textContent = `${S.achadas.length}/${F.r.length}`;
    abrirModal('modal-fim');
}
function textoCompartilhar() {
    return `Jogo dos 100 · ${dataBR(S.data)}\n⭐ ${pontosDe(S)}/100 · ${'❤️'.repeat(VIDAS - S.erros.length)}${'🖤'.repeat(S.erros.length)} · 💡 ${S.totalDicas}\n${gradeEmoji()}\narthursmk.fun/jogodos100`;
}
async function compartilhar() {
    const texto = textoCompartilhar();
    try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: texto }); return; }
        await navigator.clipboard.writeText(texto); toast('Resultado copiado! Cole onde quiser.', 'bom');
    } catch (e) { if (e && e.name !== 'AbortError') prompt('Copie o resultado:', texto); }
}
function atualizarContagem() {
    const agora = new Date(), meia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
    const s = Math.max(0, Math.floor((meia - agora) / 1000));
    $('contagem').textContent = `${doisDig(Math.floor(s / 3600))}:${doisDig(Math.floor(s / 60) % 60)}:${doisDig(s % 60)}`;
}

// ---------------- Calendário ----------------
let calMes, calAno;
function abrirCalendario() {
    const h = hojeISO() > ULTIMA ? ULTIMA : hojeISO() < PRIMEIRA ? PRIMEIRA : hojeISO();
    calAno = +h.slice(0, 4); calMes = +h.slice(5, 7) - 1;
    renderCalendario(); abrirModal('modal-calendario');
}
function renderCalendario() {
    $('cal-titulo').textContent = `${MESES[calMes]} ${calAno}`;
    const prefixo = `${calAno}-${doisDig(calMes + 1)}`;
    $('cal-ant').disabled = prefixo <= PRIMEIRA.slice(0, 7);
    $('cal-prox').disabled = prefixo >= ULTIMA.slice(0, 7) || prefixo >= hojeISO().slice(0, 7);
    const inicio = new Date(calAno, calMes, 1).getDay(), dias = new Date(calAno, calMes + 1, 0).getDate(), hoje = hojeISO();
    let html = '<span></span>'.repeat(inicio);
    for (let d = 1; d <= dias; d++) {
        const iso = `${prefixo}-${doisDig(d)}`, s = saves[iso];
        const livre = FASES[iso] && iso <= hoje;
        const cls = ['dia', iso === hoje ? 'hoje' : '', !livre ? 'bloqueado' : s ? s.status : 'livre'].join(' ');
        const titulo = !livre ? '' : s ? `${pontosDe(s)}/100 pontos` : 'Disponível';
        html += `<button class="${cls}" ${livre ? `data-dia="${iso}"` : 'disabled'} title="${titulo}">${d}${s && livre ? `<small>${pontosDe(s)}</small>` : ''}</button>`;
    }
    $('cal-grade').innerHTML = html;
}

// ---------------- Início ----------------
function iniciar() {
    aplicarTema(lerJSON(CHAVE_TEMA, 'dark'));
    $('btn-tema').onclick = () => aplicarTema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    $('btn-jogar').onclick = () => FASES[hojeISO()] ? abrirDia(hojeISO()) : abrirCalendario();
    $('btn-calendario').onclick = abrirCalendario;
    $('btn-como').onclick = () => abrirModal('modal-como');
    $('btn-voltar').onclick = () => mudarTela('menu');
    $('form-palpite').addEventListener('submit', e => { e.preventDefault(); const v = $('palpite').value; $('palpite').value = ''; palpitar(v); });
    $('btn-dica').onclick = usarDica;
    $('btn-desistir').onclick = desistir;
    $('btn-compartilhar').onclick = compartilhar;
    $('btn-ver-quadro').onclick = () => fecharModal('modal-fim');
    $('btn-fim-calendario').onclick = () => { fecharModal('modal-fim'); abrirCalendario(); };
    $('btn-fim-menu').onclick = () => { fecharModal('modal-fim'); mudarTela('menu'); };
    $('cal-ant').onclick = () => { if (--calMes < 0) { calMes = 11; calAno--; } renderCalendario(); };
    $('cal-prox').onclick = () => { if (++calMes > 11) { calMes = 0; calAno++; } renderCalendario(); };
    $('cal-grade').addEventListener('click', e => { const b = e.target.closest('[data-dia]'); if (b) abrirDia(b.dataset.dia); });
    document.querySelectorAll('[data-fechar]').forEach(b => b.onclick = () => fecharModal(b.dataset.fechar));
    document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) fecharModal(m.id); }));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal.aberto').forEach(m => fecharModal(m.id)); });
    setInterval(atualizarContagem, 1000); atualizarContagem();
    atualizarMenu();
}
iniciar();
