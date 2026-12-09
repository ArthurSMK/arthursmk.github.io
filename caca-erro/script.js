'use strict';
/* =====================================================================
   Caça-Erro · motor do jogo
   As perguntas ficam em perguntas.js (PERGUNTAS e CATEGORIAS).
   ===================================================================== */
const LETRAS = ['A', 'B', 'C', 'D'];
const CHAVE_OPCOES = 'cacaerro_opcoes';
const CHAVE_VISTAS = 'cacaerro_vistas';
const CHAVE_RECORDE = 'cacaerro_recorde';
const CHAVE_RECORDE_HC = 'cacaerro_recorde_hc';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('pt-BR');
function embaralhar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}
function lerJSON(chave, padrao) { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch (e) { return padrao; } }
function gravarJSON(chave, v) { try { localStorage.setItem(chave, JSON.stringify(v)); } catch (e) { } }

// ---------------- Áudio ----------------
const SONS = {
    musica: new Audio('musica-fundo.mp3'), tick: new Audio('tick.mp3'),
    vitoria: new Audio('vitoria.mp3'), derrota: new Audio('derrota.mp3')
};
SONS.musica.loop = true;
let opcoes = Object.assign({ musica: true, sfx: true, volume: 40, tema: 'dark', dif: 'normal' }, lerJSON(CHAVE_OPCOES, {}));
function aplicarVolume() {
    const v = opcoes.volume / 100;
    SONS.musica.volume = v * 0.25; SONS.tick.volume = v * 0.7; SONS.vitoria.volume = v * 0.7; SONS.derrota.volume = v * 0.7;
}
function tocar(nome) {
    if (!opcoes.sfx) return;
    const s = SONS[nome]; s.currentTime = 0; s.play().catch(() => { });
}
function pararSom(nome) { SONS[nome].pause(); SONS[nome].currentTime = 0; }
function atualizarMusica() {
    const noMenu = !['jogo'].includes(document.body.dataset.tela);
    if (opcoes.musica && noMenu && interagiu) SONS.musica.play().catch(() => { });
    else SONS.musica.pause();
}
let interagiu = false;
document.addEventListener('pointerdown', () => { if (!interagiu) { interagiu = true; atualizarMusica(); } }, { once: true });

function salvarOpcoes() {
    opcoes.musica = $('op-musica').checked; opcoes.sfx = $('op-sfx').checked; opcoes.volume = +$('op-volume').value;
    gravarJSON(CHAVE_OPCOES, opcoes); aplicarVolume(); atualizarMusica();
}
function aplicarTema(t) {
    opcoes.tema = t; document.documentElement.dataset.theme = t;
    marcarChip('op-tema', t); gravarJSON(CHAVE_OPCOES, opcoes);
}

// ---------------- Telas e modais ----------------
function mudarTela(nome) {
    document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === 'tela-' + nome));
    document.body.dataset.tela = nome;
    if (nome === 'menu') atualizarMenu();
    atualizarMusica();
}
function abrirModal(id) { $(id).classList.add('aberto'); }
function fecharModal(id) { $(id).classList.remove('aberto'); }
function alerta(texto, botoes = [['Entendi', null, true]]) {
    $('alerta-texto').innerHTML = texto;
    $('alerta-botoes').innerHTML = '';
    botoes.forEach(([rotulo, acao, primario]) => {
        const b = document.createElement('button');
        b.className = 'btn' + (primario ? ' btn-primario' : ''); b.textContent = rotulo;
        b.onclick = () => { fecharModal('modal-alerta'); if (acao) acao(); };
        $('alerta-botoes').appendChild(b);
    });
    abrirModal('modal-alerta');
}
function marcarChip(grupo, valor) {
    $(grupo).querySelectorAll('button').forEach(b => b.classList.toggle('ativo', b.dataset.v === String(valor)));
}
function valorChip(grupo) { const b = $(grupo).querySelector('button.ativo'); return b ? b.dataset.v : null; }
function ligarChips(grupo, aoMudar) {
    $(grupo).addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        marcarChip(grupo, b.dataset.v); if (aoMudar) aoMudar(b.dataset.v);
    });
}

function atualizarMenu() {
    $('info-total').textContent = PERGUNTAS.length;
    const r = lerJSON(CHAVE_RECORDE, null), rh = lerJSON(CHAVE_RECORDE_HC, null);
    $('info-recorde').textContent = r ? `${fmt(r.pontos)} pts (${r.nome})` : '—';
    $('info-recorde-hc').textContent = rh ? `${fmt(rh.pontos)} pts (${rh.nome})` : '—';
}

// ---------------- Configuração ----------------
let modo = 'solo';
let catsEscolhidas = new Set(Object.keys(CATEGORIAS).filter(c => c !== 'canal'));
let dificuldade = opcoes.dif === 'hardcore' ? 'hardcore' : 'normal';
// Normal usa as perguntas sem "dif"; Hardcore usa as de dif 2. As bônus valem nos dois.
const doNivel = p => dificuldade === 'hardcore' ? p.dif === 2 : !p.dif;
function trocarDificuldade(d, mudarTempo) {
    dificuldade = d; document.body.dataset.dif = d;
    marcarChip('dificuldade', d);
    if (mudarTempo) marcarChip('tempo-pergunta', d === 'hardcore' ? 15 : 20);
    opcoes.dif = d; gravarJSON(CHAVE_OPCOES, opcoes);
    renderCategorias(); atualizarResumo();
}
function abrirConfig(m) { trocarModo(m); mudarTela('config'); }
function trocarModo(m) {
    modo = m; document.body.dataset.modo = m;
    document.querySelectorAll('.abas button').forEach(b => b.classList.toggle('ativo', b.dataset.modo === m));
    $('config-titulo').textContent = m === 'solo' ? 'Partida solo' : 'Partida na live';
    atualizarResumo();
}
function renderCategorias() {
    $('categorias').innerHTML = Object.entries(CATEGORIAS).filter(([id]) => id !== 'canal').map(([id, c]) => {
        const n = PERGUNTAS.filter(p => p.cat === id && !p.bonus && doNivel(p)).length;
        return `<button data-cat="${id}" class="${catsEscolhidas.has(id) ? 'ativo' : ''}" style="--cor:${c.cor}">${c.icone} ${esc(c.nome)} <small>${n}</small></button>`;
    }).join('');
}
function todasCategorias() { catsEscolhidas = new Set(Object.keys(CATEGORIAS).filter(c => c !== 'canal')); renderCategorias(); atualizarResumo(); }
function atualizarResumo() {
    const n = +valorChip('qtd-perguntas'), k = +$('intervalo-bonus').value;
    const disp = PERGUNTAS.filter(p => !p.bonus && doNivel(p) && catsEscolhidas.has(p.cat)).length;
    const bonus = k ? Math.floor(n / k) : 0;
    $('resumo-partida').innerHTML = `${n} perguntas${bonus ? ` (${n - bonus} normais + ${bonus} 🦋 bônus)` : ''} · ${+valorChip('tempo-pergunta') ? valorChip('tempo-pergunta') + 's cada' : (modo === 'live' ? 'sem tempo (você fecha a votação)' : 'sem tempo')} · ${disp} perguntas${dificuldade === 'hardcore' ? ' 💀 hardcore' : ''} nas categorias escolhidas`;
}

// ---------------- Twitch ----------------
let canalConectado = '';
const participantes = new Set();          // quem falou no chat (para o duelo)
function conectarTwitch(canal) {
    if (typeof ComfyJS === 'undefined') { $('status-twitch').textContent = 'Não foi possível carregar a conexão com a Twitch.'; return false; }
    if (canalConectado === canal) return true;
    try { if (canalConectado) ComfyJS.Disconnect(); } catch (e) { }
    ComfyJS.Init(canal); canalConectado = canal;
    $('status-twitch').textContent = `Conectando ao chat de ${canal}...`;
    return true;
}
function prepararTwitch() {
    if (typeof ComfyJS === 'undefined') return;
    ComfyJS.onConnected = () => { $('status-twitch').innerHTML = `<span class="ok">●</span> Conectado ao chat de <b>${esc(canalConectado)}</b>`; };
    ComfyJS.onChat = (user, msg) => mensagemChat(user, msg);
    ComfyJS.onCommand = (user, cmd, msg) => mensagemChat(user, '!' + cmd + (msg ? ' ' + msg : ''));
}
function mensagemChat(user, texto) {
    participantes.add(user);
    const m = String(texto).trim().match(/^!?\s*([abcd])\s*$/i);
    const votou = m && votar(user, m[1].toUpperCase());
    balao(user, texto, votou);
}
function avatar(user) { return `https://decapi.me/twitch/avatar/${encodeURIComponent(String(user).toLowerCase())}`; }
const AVATAR_PADRAO = 'https://static-cdn.jtvnw.net/user-default-pictures-uv/aecdef45-0074-4b55-a0fb-ce55a1532050-profile_image-70x70.png';
function balao(user, texto, votou) {
    const box = $('baloes');
    const el = document.createElement('div');
    el.className = 'balao' + (votou ? ' voto' : '');
    // Com votos ocultos, a letra não aparece no balão
    const mostrar = votou && P && P.ocultos ? '✅ votou!' : texto;
    el.innerHTML = `<img src="${avatar(user)}" alt="" onerror="this.src='${AVATAR_PADRAO}'"><div><b>${esc(user)}</b><span>${esc(mostrar)}</span></div>`;
    box.appendChild(el);
    while (box.children.length > 4) box.firstElementChild.remove();
    setTimeout(() => el.remove(), 4500);
}

// ---------------- Partida ----------------
let P = null;          // estado da partida atual
let cronometro = null, autoAvanco = null;

function sortearPerguntas(n, intervaloBonus) {
    const vistas = new Set(lerJSON(CHAVE_VISTAS, []));
    const pegar = (pool, qtd) => {
        const novas = embaralhar(pool.filter(p => !vistas.has(p.id)));
        const velhas = embaralhar(pool.filter(p => vistas.has(p.id)));
        return [...novas, ...velhas].slice(0, qtd);
    };
    const qtdBonus = intervaloBonus ? Math.floor(n / intervaloBonus) : 0;
    const bonus = pegar(PERGUNTAS.filter(p => p.bonus), qtdBonus);
    const normais = pegar(PERGUNTAS.filter(p => !p.bonus && doNivel(p) && catsEscolhidas.has(p.cat)), n - bonus.length);
    const lista = [];
    let b = 0;
    const total = normais.length + bonus.length;
    for (let i = 1; lista.length < total; i++) {
        if (intervaloBonus && i % intervaloBonus === 0 && b < bonus.length) lista.push(bonus[b++]);
        else if (normais.length) lista.push(normais.shift());
        else lista.push(bonus[b++]);
    }
    return lista;
}

function iniciarPartida() {
    const n = +valorChip('qtd-perguntas'), tempo = +valorChip('tempo-pergunta'), intervalo = +$('intervalo-bonus').value;
    if (!catsEscolhidas.size) return alerta('Escolha pelo menos uma categoria.');
    const base = {
        modo, tempo, lista: sortearPerguntas(n, intervalo), i: -1,
        hc: dificuldade === 'hardcore',
        ajudas: dificuldade === 'hardcore' ? { '5050': false, tempo: false, pular: false } : { '5050': true, tempo: true, pular: true },
        pontos: 0, acertos: 0, sequencia: 0, melhorSeq: 0,
        jogadores: {}, coopAcertos: 0, historico: []
    };
    if (!base.lista.length) return alerta('Não há perguntas suficientes nas categorias escolhidas.');
    if (modo === 'solo') {
        base.nome = $('nome-jogador').value.trim() || 'Jogador 1';
        base.vidas = base.hc ? 3 : 0;
    } else {
        const canal = $('twitch-canal').value.trim().toLowerCase().replace(/^@/, '');
        if (!canal) return alerta('Digite o nome do canal da Twitch para conectar ao chat.');
        if (!conectarTwitch(canal)) return alerta('Não deu para carregar a conexão com a Twitch. Verifique a internet e recarregue a página.');
        base.modoLive = valorChip('modo-live');
        base.ocultos = $('votos-ocultos').checked;
        base.auto = $('avanco-auto').checked;
        if (base.modoLive === '1v1') {
            const lista = [...participantes];
            if (lista.length < 2) return alerta('Para o duelo, pelo menos <b>2 pessoas</b> precisam ter falado no chat depois que você abriu o jogo. Peça para o chat mandar uma mensagem e tente de novo.');
            base.duelo = embaralhar(lista).slice(0, 2);
        }
    }
    P = base;
    mudarTela('jogo');
    renderPlacar();
    $('alternativas').innerHTML = ''; $('revelacao').hidden = true;
    $('pergunta-texto').textContent = '';
    const intro = P.modo === 'live' && P.modoLive === '1v1'
        ? ['⚔️ Duelo sorteado', `${P.duelo[0]} vs ${P.duelo[1]}`]
        : P.modo === 'live' ? [P.hc ? '💀 Hardcore: o chat aguenta?' : 'O chat vai jogar!', `${P.lista.length} perguntas`]
            : [P.hc ? `💀 Hardcore · 3 vidas · boa sorte, ${P.nome}!` : `Boa sorte, ${P.nome}!`, `${P.lista.length} perguntas`];
    mostrarIntro(intro[1], intro[0], 'Pressione <kbd>Espaço</kbd> ou clique para começar');
}
function mostrarIntro(titulo, sub, dica) {
    $('intro-titulo').textContent = titulo; $('intro-sub').textContent = sub; $('intro-dica').innerHTML = dica;
    $('intro').hidden = false;
}
$('intro') && $('intro').addEventListener('click', () => { if (P && P.i === -1) { $('intro').hidden = true; proximaPergunta(); } });

function proximaPergunta() {
    if (!P) return;
    clearTimeout(autoAvanco); $('intro').hidden = true;
    P.i++;
    if (P.i >= P.lista.length || P.eliminado) return fimDeJogo();
    const q = P.lista[P.i];
    // embaralha as alternativas
    const alts = embaralhar(LETRAS.map(l => ({ texto: q.opcoes[l], falsa: l === q.falsa })));
    P.atual = { q, alts, certa: LETRAS[alts.findIndex(a => a.falsa)], aberta: true, inicio: Date.now(), votos: {}, contagem: { A: 0, B: 0, C: 0, D: 0 }, resposta: null, removidas: new Set() };
    P.restante = P.tempo;
    // marca como vista
    const vistas = lerJSON(CHAVE_VISTAS, []); if (!vistas.includes(q.id)) { vistas.push(q.id); gravarJSON(CHAVE_VISTAS, vistas); }

    const cat = CATEGORIAS[q.cat] || CATEGORIAS.games;
    $('rodada-txt').textContent = `${P.i + 1}/${P.lista.length}`;
    $('categoria-txt').innerHTML = `${cat.icone} ${esc(cat.nome)}`;
    $('categoria-txt').style.setProperty('--cor', cat.cor);
    $('pergunta').classList.toggle('bonus', !!q.bonus);
    $('pergunta-tag').textContent = q.bonus ? '🦋 BÔNUS · vale o dobro' : P.hc ? '💀 Hardcore · ache a FALSA' : 'Ache a FALSA';
    $('pergunta-texto').textContent = q.texto;
    $('pergunta').classList.remove('entrar'); void $('pergunta').offsetWidth; $('pergunta').classList.add('entrar');
    $('alternativas').innerHTML = alts.map((a, k) => `
        <button class="alt" data-l="${LETRAS[k]}" style="--atraso:${k * 70}ms" onclick="responderSolo('${LETRAS[k]}')">
            <span class="alt-letra">${LETRAS[k]}</span>
            <span class="alt-texto">${esc(a.texto)}</span>
            <span class="alt-votos so-live"><b>0</b><i></i></span>
        </button>`).join('');
    $('revelacao').hidden = true;
    $('qtd-votos').textContent = '0';
    document.body.classList.toggle('votos-ocultos', P.modo === 'live' && P.ocultos);
    renderAjudas(); renderPlacar();
    pararSom('tick');
    atualizarRelogio();
    clearInterval(cronometro);
    $('btn-fechar-votos').hidden = !(P.modo === 'live' && !P.tempo);
    if (!P.tempo) return;            // sem tempo: só fecha quando responder (ou o streamer fechar a votação)
    cronometro = setInterval(() => {
        P.restante = Math.max(0, P.restante - 0.1);
        atualizarRelogio();
        if (Math.abs(P.restante - 5) < 0.05) tocar('tick');
        if (P.restante <= 0) encerrarPergunta();
    }, 100);
}
function atualizarRelogio() {
    document.querySelector('.relogio').classList.toggle('sem-tempo', !P.tempo);
    if (!P.tempo) { $('tempo-barra').style.width = '100%'; $('tempo-txt').textContent = '∞'; return; }
    const pct = P.restante / P.tempo * 100;
    $('tempo-barra').style.width = pct + '%';
    $('tempo-txt').textContent = Math.ceil(P.restante);
    document.querySelector('.relogio').classList.toggle('urgente', P.restante <= 5 && P.atual && P.atual.aberta);
}

// pontos de um acerto: base 100 (x2 no bônus) + até 100 pela velocidade
function pontosAcerto(segundosUsados, bonus) {
    // sem tempo não tem bônus de velocidade
    const vel = P.tempo ? Math.max(0, 1 - segundosUsados / P.tempo) : 0;
    return Math.round((100 + 100 * vel) * (bonus ? 2 : 1) * (P.hc ? 1.5 : 1));
}
function multSequencia(seq) { return Math.min(2, 1 + 0.1 * Math.max(0, seq - 1)); }

function responderSolo(letra) {
    if (!P || P.modo !== 'solo' || !P.atual || !P.atual.aberta || P.atual.removidas.has(letra)) return;
    P.atual.resposta = letra;
    P.atual.tempoResposta = (Date.now() - P.atual.inicio) / 1000;
    document.querySelector(`.alt[data-l="${letra}"]`).classList.add('escolhida');
    encerrarPergunta();
}
function votar(user, letra) {
    if (!P || P.modo !== 'live' || !P.atual || !P.atual.aberta) return false;
    if (P.modoLive === '1v1' && !P.duelo.includes(user)) return false;
    if (P.atual.votos[user] || P.atual.removidas.has(letra)) return false;
    P.atual.votos[user] = { letra, t: (Date.now() - P.atual.inicio) / 1000 };
    P.atual.contagem[letra]++;
    renderVotos();
    // no duelo, encerra quando os dois votarem
    if (P.modoLive === '1v1' && P.duelo.every(u => P.atual.votos[u])) setTimeout(encerrarPergunta, 600);
    return true;
}
function renderVotos() {
    const total = Object.values(P.atual.contagem).reduce((a, b) => a + b, 0);
    $('qtd-votos').textContent = total;
    LETRAS.forEach(l => {
        const el = document.querySelector(`.alt[data-l="${l}"] .alt-votos`); if (!el) return;
        const n = P.atual.contagem[l], pct = total ? n / total * 100 : 0;
        el.querySelector('b').textContent = `${n} · ${Math.round(pct)}%`;
        el.querySelector('i').style.width = pct + '%';
    });
}

function usarAjuda(tipo) {
    if (!P || P.modo !== 'solo' || !P.atual.aberta || !P.ajudas[tipo]) return;
    P.ajudas[tipo] = false;
    if (tipo === '5050') {
        const verdadeiras = embaralhar(LETRAS.filter(l => l !== P.atual.certa)).slice(0, 2);
        verdadeiras.forEach(l => { P.atual.removidas.add(l); document.querySelector(`.alt[data-l="${l}"]`).classList.add('removida'); });
    } else if (tipo === 'tempo') {
        P.restante += 15; P.tempo = Math.max(P.tempo, P.restante);
    } else if (tipo === 'pular') {
        clearInterval(cronometro); P.atual.aberta = false;
        // troca por outra pergunta da mesma categoria que ainda não está na partida
        const usadas = new Set(P.lista.map(q => q.id));
        const nova = embaralhar(PERGUNTAS.filter(q => !usadas.has(q.id) && !!q.bonus === !!P.atual.q.bonus && (q.bonus || (catsEscolhidas.has(q.cat) && doNivel(q)))))[0];
        if (nova) P.lista[P.i] = nova; else P.lista.splice(P.i, 1);
        P.tempo = +valorChip('tempo-pergunta');
        P.i--; proximaPergunta(); return;
    }
    renderAjudas();
}
function renderAjudas() {
    ['5050', 'tempo', 'pular'].forEach(t => { const b = $('aj-' + t); b.disabled = !P.ajudas[t] || !P.atual || !P.atual.aberta || (t === 'tempo' && !P.tempo); b.classList.toggle('usada', !P.ajudas[t]); });
}

function encerrarPergunta() {
    const A = P.atual; if (!A || !A.aberta) return;
    A.aberta = false; clearInterval(cronometro); pararSom('tick'); $('btn-fechar-votos').hidden = true;
    P.tempo = +valorChip('tempo-pergunta');
    document.querySelector('.relogio').classList.remove('urgente');
    document.body.classList.remove('votos-ocultos');
    if (P.modo === 'live') renderVotos();
    document.querySelectorAll('.alt').forEach(el => {
        el.disabled = true;
        el.classList.add(el.dataset.l === A.certa ? 'certa' : 'errada');
    });
    const q = A.q;
    let html = '', bom = false;
    if (P.modo === 'solo') {
        if (A.resposta === A.certa) {
            P.sequencia++; P.melhorSeq = Math.max(P.melhorSeq, P.sequencia); P.acertos++;
            const ganho = Math.round(pontosAcerto(A.tempoResposta, q.bonus) * multSequencia(P.sequencia));
            P.pontos += ganho; bom = true;
            html = `<i class="fa-solid fa-circle-check"></i><div><b>${esc(fraseAcerto())}</b><span>+${fmt(ganho)} pontos${P.sequencia > 1 ? ` · 🔥 ${P.sequencia} seguidas (x${multSequencia(P.sequencia).toFixed(1).replace('.', ',')})` : ''}</span></div>`;
        } else {
            P.sequencia = 0;
            let vida = '';
            if (P.hc) {
                P.vidas--;
                if (P.vidas <= 0) { P.eliminado = true; vida = ' ☠️ Acabaram suas vidas!'; }
                else vida = ` 💔 Perdeu uma vida (${P.vidas === 1 ? 'resta 1' : `restam ${P.vidas}`}).`;
            }
            html = `<i class="fa-solid fa-circle-xmark"></i><div><b>${A.resposta ? esc(fraseErro()) : '⏰ O tempo acabou!'}</b><span>A falsa era a <b>${A.certa}</b>.${vida}</span></div>`;
        }
        P.historico.push({ q, ok: bom });
    } else if (P.modoLive === 'coop') {
        const total = Object.values(A.contagem).reduce((a, b) => a + b, 0);
        const max = Math.max(...Object.values(A.contagem));
        const empatadas = LETRAS.filter(l => A.contagem[l] === max);
        const escolha = total ? empatadas[Math.floor(Math.random() * empatadas.length)] : null;
        bom = escolha === A.certa;
        if (bom) { P.coopAcertos++; P.sequencia++; P.melhorSeq = Math.max(P.melhorSeq, P.sequencia); } else P.sequencia = 0;
        html = !total ? `<i class="fa-solid fa-ghost"></i><div><b>Ninguém votou...</b><span>A falsa era a <b>${A.certa}</b>.</span></div>`
            : bom ? `<i class="fa-solid fa-circle-check"></i><div><b>O CHAT ACERTOU!</b><span>A maioria foi na <b>${escolha}</b>${empatadas.length > 1 ? ' (desempate no sorteio)' : ''}.</span></div>`
                : `<i class="fa-solid fa-circle-xmark"></i><div><b>O CHAT ERROU!</b><span>A maioria foi na <b>${escolha}</b>, mas a falsa era a <b>${A.certa}</b>.</span></div>`;
        P.historico.push({ q, ok: bom });
    } else {
        const acertaram = [];
        Object.entries(A.votos).forEach(([user, v]) => {
            const j = P.jogadores[user] || (P.jogadores[user] = { pontos: 0, acertos: 0, seq: 0, melhorSeq: 0, tempoTotal: 0 });
            if (v.letra === A.certa) {
                j.seq++; j.melhorSeq = Math.max(j.melhorSeq, j.seq); j.acertos++; j.tempoTotal += v.t;
                const ganho = Math.round(pontosAcerto(v.t, q.bonus) * multSequencia(j.seq));
                j.pontos += ganho; acertaram.push([user, v.t]);
            } else j.seq = 0;
        });
        bom = acertaram.length > 0;
        const total = Object.keys(A.votos).length;
        acertaram.sort((a, b) => a[1] - b[1]);
        html = !total ? `<i class="fa-solid fa-ghost"></i><div><b>Ninguém votou...</b><span>A falsa era a <b>${A.certa}</b>.</span></div>`
            : bom ? `<i class="fa-solid fa-circle-check"></i><div><b>${acertaram.length} de ${total} acertaram!</b><span>⚡ Mais rápido: <b>${esc(acertaram[0][0])}</b> (${acertaram[0][1].toFixed(1).replace('.', ',')}s)</span></div>`
                : `<i class="fa-solid fa-circle-xmark"></i><div><b>Ninguém acertou essa!</b><span>A falsa era a <b>${A.certa}</b>.</span></div>`;
    }
    tocar(bom ? 'vitoria' : 'derrota');
    $('rev-resultado').className = 'rev-resultado ' + (bom ? 'bom' : 'ruim');
    $('rev-resultado').innerHTML = html;
    $('rev-explica').textContent = q.explica || 'Essa é a alternativa falsa.';
    $('btn-proxima').innerHTML = P.i + 1 >= P.lista.length || P.eliminado ? 'Ver resultado <kbd>Espaço</kbd>' : 'Próxima <kbd>Espaço</kbd>';
    $('revelacao').hidden = false;
    renderAjudas(); renderPlacar();
    if (P.modo === 'live' && P.auto) {
        let s = 12;
        const passo = () => {
            if (!P || P.atual !== A) return;
            $('btn-proxima').innerHTML = `${P.i + 1 >= P.lista.length ? 'Ver resultado' : 'Próxima'} em ${s}s <kbd>Espaço</kbd>`;
            if (s-- <= 0) return proximaPergunta();
            autoAvanco = setTimeout(passo, 1000);
        };
        passo();
    }
}
const ACERTOS = ['Na mosca!', 'Caçou o erro!', 'Detector de mentira ligado!', 'Ninguém te engana!', 'Mandou bem!', 'Brabo demais!', 'Sherlock de respeito!'];
const ERROS = ['Caiu na pegadinha!', 'Quase!', 'Essa era verdade...', 'O erro escapou!', 'Foi enganado!', 'Não foi dessa vez!'];
const fraseAcerto = () => ACERTOS[Math.floor(Math.random() * ACERTOS.length)];
const fraseErro = () => ERROS[Math.floor(Math.random() * ERROS.length)];

function rankingLive() {
    return Object.entries(P.jogadores).sort((a, b) => b[1].pontos - a[1].pontos || b[1].acertos - a[1].acertos);
}
function renderPlacar() {
    if (!P) return;
    if (P.modo === 'solo') {
        const vidas = P.hc ? `<span class="pilula vidas" title="Vidas">${'❤️'.repeat(Math.max(0, P.vidas))}${'🖤'.repeat(3 - Math.max(0, P.vidas))}</span>` : '';
        $('placar-topo').innerHTML = `${vidas}<span class="pilula"><i class="fa-solid fa-star"></i> ${fmt(P.pontos)}</span>${P.sequencia > 1 ? `<span class="pilula fogo">🔥 ${P.sequencia}</span>` : ''}`;
        return;
    }
    if (P.modoLive === 'coop') {
        $('placar-topo').innerHTML = `<span class="pilula"><i class="fa-solid fa-users"></i> Chat: ${P.coopAcertos} acertos</span>`;
        $('ranking-vivo').innerHTML = `<div class="coop-placar"><b>${P.coopAcertos}</b> de ${Math.max(0, P.i + (P.atual && P.atual.aberta ? 0 : 1))} acertos</div>`;
        return;
    }
    const r = rankingLive();
    $('placar-topo').innerHTML = `<span class="pilula"><i class="fa-solid fa-users"></i> ${r.length} jogando</span>`;
    const lista = P.modoLive === '1v1' ? P.duelo.map(u => [u, P.jogadores[u] || { pontos: 0, acertos: 0 }]).sort((a, b) => b[1].pontos - a[1].pontos) : r.slice(0, 8);
    $('ranking-vivo').innerHTML = lista.length ? lista.map(([u, j], k) => `
        <div class="rank-linha"><span class="rank-pos">${k + 1}</span><img src="${avatar(u)}" alt="" onerror="this.src='${AVATAR_PADRAO}'"><span class="rank-nome">${esc(u)}</span><b>${fmt(j.pontos)}</b></div>`).join('')
        : '<p class="vazio">Ninguém pontuou ainda.</p>';
}

function fimDeJogo() {
    clearInterval(cronometro); clearTimeout(autoAvanco);
    const total = P.lista.length;
    let titulo = '', html = '';
    if (P.modo === 'solo') {
        const jogadas = P.historico.length || 1;
        const pct = Math.round(P.acertos / jogadas * 100);
        const chave = P.hc ? CHAVE_RECORDE_HC : CHAVE_RECORDE;
        const recorde = lerJSON(chave, null);
        const novo = !recorde || P.pontos > recorde.pontos;
        if (novo && P.pontos > 0) gravarJSON(chave, { pontos: P.pontos, nome: P.nome });
        titulo = P.eliminado ? `💀 Eliminado na pergunta ${jogadas} de ${total}!`
            : pct === 100 ? (P.hc ? '👑 Hardcore perfeito! Lendário!' : '🏆 Perfeito!') : pct >= 70 ? '🔥 Mandou muito!' : pct >= 40 ? '👍 Nada mal!' : '😅 Os erros te pegaram...';
        html = `<div class="fim-placar"><span>${esc(P.nome)}${P.hc ? ' · 💀 Hardcore' : ''}</span><b>${fmt(P.pontos)}</b><small>pontos</small>${novo && P.pontos > 0 ? '<em>⭐ Novo recorde!</em>' : ''}</div>
            <div class="fim-stats"><div><b>${P.acertos}/${P.eliminado ? jogadas : total}</b><span>Acertos</span></div><div><b>${pct}%</b><span>Precisão</span></div><div><b>${P.melhorSeq}</b><span>Maior sequência</span></div></div>
            <div class="fim-historico">${P.historico.map((h, k) => `<span class="${h.ok ? 'ok' : 'nao'}" title="${esc(h.q.texto)}">${k + 1}</span>`).join('')}</div>`;
        tocar(pct >= 50 && !P.eliminado ? 'vitoria' : 'derrota');
    } else if (P.modoLive === 'coop') {
        const pct = Math.round(P.coopAcertos / total * 100);
        titulo = pct >= 70 ? '🤝 O chat é brabo!' : pct >= 40 ? '🤝 O chat foi bem!' : '🤝 O chat passou vergonha...';
        html = `<div class="fim-placar"><span>O chat acertou</span><b>${P.coopAcertos}/${total}</b><small>${pct}% de precisão</small></div>
            <div class="fim-stats"><div><b>${P.melhorSeq}</b><span>Maior sequência</span></div></div>`;
        tocar(pct >= 50 ? 'vitoria' : 'derrota');
    } else if (P.modoLive === '1v1') {
        const [a, b] = P.duelo.map(u => [u, P.jogadores[u] || { pontos: 0, acertos: 0 }]);
        const venc = a[1].pontos === b[1].pontos ? null : a[1].pontos > b[1].pontos ? a : b;
        titulo = venc ? `🎉 ${venc[0]} venceu o duelo!` : '🤝 Empate!';
        html = `<div class="duelo-fim">${[a, b].map(([u, j]) => `<div class="${venc && venc[0] === u ? 'venceu' : ''}"><img src="${avatar(u)}" alt="" onerror="this.src='${AVATAR_PADRAO}'"><b>${esc(u)}</b><span>${fmt(j.pontos)} pts · ${j.acertos} acertos</span></div>`).join('<i>⚔️</i>')}</div>`;
        tocar('vitoria');
    } else {
        const r = rankingLive();
        titulo = r.length ? `🏆 ${r[0][0]} venceu!` : 'Ninguém pontuou 😭';
        const medalhas = ['🥇', '🥈', '🥉'];
        html = r.length ? `<div class="podio">${r.slice(0, 3).map(([u, j], k) => `<div class="degrau d${k + 1}"><span class="medalha">${medalhas[k]}</span><img src="${avatar(u)}" alt="" onerror="this.src='${AVATAR_PADRAO}'"><b>${esc(u)}</b><small>${fmt(j.pontos)} pts</small></div>`).join('')}</div>
            ${r.length > 3 ? `<div class="ranking-fim">${r.slice(3, 10).map(([u, j], k) => `<div class="rank-linha"><span class="rank-pos">${k + 4}</span><span class="rank-nome">${esc(u)}</span><b>${fmt(j.pontos)}</b></div>`).join('')}</div>` : ''}
            <p class="texto-2">${r.length} pessoa${r.length > 1 ? 's' : ''} pontuaram nesta partida.</p>` : '<p class="texto-2">Ninguém acertou nenhuma pergunta.</p>';
        tocar(r.length ? 'vitoria' : 'derrota');
    }
    $('fim-titulo').textContent = titulo; $('fim-conteudo').innerHTML = html;
    P.atual = null;
    mudarTela('fim');
}
function sairPartida() {
    alerta('Sair da partida? O progresso desta partida será perdido.', [['Continuar jogando', null, false], ['Sair', () => {
        clearInterval(cronometro); clearTimeout(autoAvanco); pararSom('tick'); P = null; mudarTela('menu');
    }, true]]);
}
function limparHistorico() {
    alerta('Zerar o histórico de perguntas vistas e o recorde?', [['Cancelar', null, false], ['Zerar', () => {
        localStorage.removeItem(CHAVE_VISTAS); localStorage.removeItem(CHAVE_RECORDE); localStorage.removeItem(CHAVE_RECORDE_HC); atualizarMenu();
    }, true]]);
}

// ---------------- Teclado ----------------
document.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (document.querySelector('.modal.aberto')) { if (e.key === 'Escape') document.querySelectorAll('.modal.aberto').forEach(m => fecharModal(m.id)); return; }
    if (document.body.dataset.tela !== 'jogo' || !P) return;
    if (e.code === 'Space') {
        e.preventDefault();
        if (P.i === -1 || (P.atual && !P.atual.aberta)) proximaPergunta();
        else if (P.modo === 'live' && !P.tempo && P.atual && P.atual.aberta) encerrarPergunta();
        return;
    }
    const mapa = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
    const l = mapa[e.key.toLowerCase()];
    if (l && P.modo === 'solo') responderSolo(l);
});

// ---------------- Início ----------------
function iniciar() {
    aplicarVolume();
    $('op-musica').checked = opcoes.musica; $('op-sfx').checked = opcoes.sfx; $('op-volume').value = opcoes.volume;
    aplicarTema(opcoes.tema);
    ligarChips('op-tema', aplicarTema);
    ligarChips('qtd-perguntas', atualizarResumo);
    ligarChips('tempo-pergunta', atualizarResumo);
    ligarChips('modo-live');
    $('intervalo-bonus').addEventListener('change', atualizarResumo);
    $('categorias').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const c = b.dataset.cat;
        if (catsEscolhidas.has(c)) catsEscolhidas.delete(c); else catsEscolhidas.add(c);
        b.classList.toggle('ativo', catsEscolhidas.has(c)); atualizarResumo();
    });
    ligarChips('dificuldade', d => trocarDificuldade(d, true));
    trocarModo('solo'); trocarDificuldade(dificuldade, dificuldade === 'hardcore'); atualizarMenu();
    prepararTwitch();
    // conecta ao chat assim que o canal é digitado, para o duelo já ir juntando participantes
    $('twitch-canal').addEventListener('change', () => { const c = $('twitch-canal').value.trim().toLowerCase(); if (c) conectarTwitch(c); });
    document.querySelector('.abas [data-modo="live"]').addEventListener('click', () => { const c = $('twitch-canal').value.trim().toLowerCase(); if (c) conectarTwitch(c); });
}
document.addEventListener('DOMContentLoaded', iniciar);
