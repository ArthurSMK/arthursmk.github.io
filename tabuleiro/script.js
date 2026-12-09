'use strict';

// ==========================================
// CONFIGURAÇÃO E RITMO DA PARTIDA
// ==========================================
const CONFIG_PADRAO = {
    maxJogadores: 4,
    vidaInicial: 6,
    dinheiroInicial: 5,
    tempoTurno: 90,          // segundos (0 = sem cronômetro)
    autoPassar: false,       // passa a vez sozinho quando o tempo acaba
    tempestade: true,        // dano automático e crescente em todos
    tempestadeInicio: 4,     // rodada em que a tempestade começa
    tempestadeAumento: 3,    // a cada X rodadas o dano sobe +1
    limiteRodadas: 12        // 0 = sem limite
};

const PRESETS = {
    rapido:   { vidaInicial: 5,  dinheiroInicial: 5,  tempoTurno: 60, autoPassar: true,  tempestade: true,  tempestadeInicio: 3, tempestadeAumento: 2, limiteRodadas: 10 },
    normal:   { vidaInicial: 6,  dinheiroInicial: 5,  tempoTurno: 90, autoPassar: false, tempestade: true,  tempestadeInicio: 4, tempestadeAumento: 3, limiteRodadas: 12 },
    classico: { vidaInicial: 10, dinheiroInicial: 10, tempoTurno: 0,  autoPassar: false, tempestade: false, tempestadeInicio: 4, tempestadeAumento: 3, limiteRodadas: 0 }
};

const REGRAS_BASE = [
    "Ganha quem sobreviver por último.",
    "Na sua vez: 1 ação OBRIGATÓRIA (Criar algo: casa, item, regra, status ou lembrete) + 1 ação OPCIONAL (Andar 1 casa).",
    "Todos os jogadores começam na Loja."
];

const TIPOS_CASA = {
    normal:   { nome: 'Normal',   cor: '#cba6f7', icone: '📍' },
    perigo:   { nome: 'Perigo',   cor: '#f38ba8', icone: '💀' },
    cura:     { nome: 'Cura',     cor: '#a6e3a1', icone: '💚' },
    tesouro:  { nome: 'Tesouro',  cor: '#f9e2af', icone: '💰' },
    especial: { nome: 'Especial', cor: '#89b4fa', icone: '✨' },
    loja:     { nome: 'Loja',     cor: '#94e2d5', icone: '🛒' }
};

const CORES_JOGADOR = ['#f38ba8', '#89b4fa', '#a6e3a1', '#f9e2af', '#cba6f7', '#fab387', '#94e2d5', '#f5c2e7', '#74c7ec', '#eba0ac'];
const SEGUNDOS_PARA_ANDAR = 20; // depois de criar, o cronômetro cai para isso

// ==========================================
// ESTADO
// ==========================================
let configPartida = { ...CONFIG_PADRAO };
let jogadores = [];
let turnoAtualIndex = 0;
let rodadaGlobal = 1;

let statusGlobais = ["Vida", "Dinheiro"];
let itensCriados = [];
let regrasAtivas = [...REGRAS_BASE];
let eventos = [];
let dadosCasas = novaLoja();
let historico = [];
let estadoTurno = { criou: false, moveu: false };
let jogoAcabou = false;

let sorteiosSalvos = [];
let mapaNetwork = null, nodesMap = null, edgesMap = null;
let canalTwitch = "", twitchClient = null, twitchManterConectado = false;
let aceitandoJoins = false, mensagensNaoLidas = 0;
let timer = { restante: 0, pausado: false, id: null, esgotado: false };

// Estado só da interface (não vai pro save)
let casaSelecionada = null, modoConexao = null, posicaoNovaCasa = null;
let abaLive = 'regras', abaCriar = 'casa', tipoNovaCasa = 'normal';
let jogadoresAbertos = new Set();
const flashes = {};

function novaLoja() { return { "Loja": { id: "Loja", conexoes: [], descricao: "Mercado e Ponto Inicial", cooldowns: [], tipo: 'loja' } }; }

// ==========================================
// UTILITÁRIOS
// ==========================================
const $ = id => document.getElementById(id);
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function jsArg(v) { return esc(JSON.stringify(v)); }               // argumento seguro p/ onclick="f(...)"
function num(id, padrao) { const v = parseInt($(id).value); return isNaN(v) ? padrao : v; }
function jogadorDaVez() { return jogadores[turnoAtualIndex]; }
function vivos() { return jogadores.filter(j => !j.morto); }
function modalAberto(id) { return $(id) && $(id).style.display === 'flex'; }
function algumModalAberto() { return [...document.querySelectorAll('.modal-overlay')].some(m => m.style.display === 'flex'); }
function tipoDe(casa) { return TIPOS_CASA[casa && casa.tipo] || TIPOS_CASA.normal; }
function iconeDe(casa) { return (casa && casa.icone) || tipoDe(casa).icone; }
function inicial(nome) { return esc((Array.from(String(nome).trim())[0] || '?').toUpperCase()); }
function avatar(j, tam = '', extra = '') { return `<span class="avatar ${tam} ${extra}" style="--cor:${j.cor || '#cba6f7'}">${inicial(j.nome)}</span>`; }

let audioCtx = null;
function bip(freq = 880, dur = 0.15) {
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(0.15, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        o.start(); o.stop(audioCtx.currentTime + dur);
    } catch (e) { /* sem áudio, sem problema */ }
}

function addHistorico(texto) {
    historico.unshift({ rodada: rodadaGlobal, texto });
    if (historico.length > 60) historico.length = 60;
}

// ---- Toasts e anúncios ----
function toast(msg, tipo = 'info') {
    const el = document.createElement('div');
    el.className = 'toast ' + tipo; el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(() => el.classList.add('sair'), 2600);
    setTimeout(() => el.remove(), 3000);
}

const filaAnuncios = []; let anunciando = false;
// subHtml deve vir já escapado
function anunciar(titulo, subHtml = '', tipo = 'info', dur = 1800) {
    // Um "Vez de X" novo substitui os que ainda estavam esperando na fila
    if (tipo === 'vez') for (let i = filaAnuncios.length - 1; i >= 0; i--) if (filaAnuncios[i].tipo === 'vez') filaAnuncios.splice(i, 1);
    if (filaAnuncios.length > 4) filaAnuncios.splice(0, filaAnuncios.length - 4);
    filaAnuncios.push({ titulo, subHtml, tipo, dur });
    if (!anunciando) proximoAnuncio();
}
function proximoAnuncio() {
    const a = filaAnuncios.shift();
    const el = $('anuncio');
    if (!a) { anunciando = false; return; }
    anunciando = true;
    el.className = 'anuncio ' + a.tipo;
    el.innerHTML = `<div class="anuncio-titulo">${esc(a.titulo)}</div>${a.subHtml ? `<div class="anuncio-sub">${a.subHtml}</div>` : ''}`;
    void el.offsetWidth;
    el.classList.add('mostrar');
    setTimeout(() => { el.classList.remove('mostrar'); setTimeout(proximoAnuncio, 320); }, a.dur);
}

// ==========================================
// SAVE / LOAD
// ==========================================
window.onload = () => {
    if (localStorage.getItem('rpgTwitchSave')) $('btn-continuar-jogo').style.display = 'flex';
    try { sorteiosSalvos = JSON.parse(localStorage.getItem('rpgTwitchMacros')) || []; } catch (e) { sorteiosSalvos = []; }
    aplicarPreset('normal');
    $('prompt-input').addEventListener('keydown', e => { if (e.key === 'Enter') fecharPrompt($('prompt-input').value); });
    $('simulador-nick').addEventListener('keydown', e => { if (e.key === 'Enter') simularJoin(); });
    document.addEventListener('keydown', atalhosTeclado);
    document.querySelectorAll('.modal-overlay[data-fechavel]').forEach(o => o.addEventListener('mousedown', e => { if (e.target === o) fecharModal(o.id); }));
    if (document.fonts) document.fonts.ready.then(() => mapaNetwork && mapaNetwork.redraw());
};

function salvarJogo() {
    if (!nodesMap || !mapaNetwork) return;
    const pos = mapaNetwork.getPositions();
    const nodes = nodesMap.get().map(n => ({ id: n.id, x: pos[n.id] ? pos[n.id].x : n.x, y: pos[n.id] ? pos[n.id].y : n.y, fixed: n.fixed || false }));
    const edges = edgesMap.get().map(e => ({ id: e.id, from: e.from, to: e.to }));
    const saveObj = {
        versao: 3, configPartida, jogadores, turnoAtualIndex, statusGlobais, itensCriados, regrasAtivas, dadosCasas,
        rodadaGlobal, eventos, historico, estadoTurno, canalTwitch, nodes, edges
    };
    try { localStorage.setItem('rpgTwitchSave', JSON.stringify(saveObj)); } catch (e) { console.warn('Falha ao salvar', e); }
}

function carregarJogo() {
    let data;
    try { data = JSON.parse(localStorage.getItem('rpgTwitchSave')); } catch (e) { data = null; }
    if (!data || !data.jogadores || data.jogadores.length === 0) { mostrarAlerta("O jogo salvo está corrompido ou vazio."); return; }

    // Saves antigos (antes do "ritmo") continuam no modo clássico, sem tempestade/limite.
    const base = data.versao ? CONFIG_PADRAO : { ...CONFIG_PADRAO, ...PRESETS.classico };
    configPartida = { ...base, ...data.configPartida };
    jogadores = data.jogadores; turnoAtualIndex = data.turnoAtualIndex || 0; statusGlobais = data.statusGlobais || ["Vida", "Dinheiro"];
    itensCriados = data.itensCriados || []; regrasAtivas = data.regrasAtivas || [...REGRAS_BASE]; dadosCasas = data.dadosCasas || novaLoja();
    rodadaGlobal = data.rodadaGlobal || 1; eventos = data.eventos || []; historico = data.historico || [];
    estadoTurno = data.estadoTurno || { criou: false, moveu: false };
    canalTwitch = data.canalTwitch || "";
    Object.entries(dadosCasas).forEach(([id, c]) => {
        if (!c.cooldowns) c.cooldowns = [];
        if (!c.conexoes) c.conexoes = [];
        if (!c.tipo) c.tipo = id === 'Loja' ? 'loja' : 'normal';
    });
    jogadores.forEach((j, i) => {
        if (!j.inventario) j.inventario = [];
        if (!j.stats) j.stats = {};
        if (!j.cor) j.cor = CORES_JOGADOR[i % CORES_JOGADOR.length];
        j.inventario = j.inventario.map(it => typeof it === 'string' ? { nome: it, efeito: 'Sem efeito', preco: 0 } : it);
    });

    mudarTela('container-jogo');
    const nodes = (data.nodes || []).filter(n => dadosCasas[n.id]);
    Object.keys(dadosCasas).forEach(id => { if (!nodes.some(n => n.id === id)) nodes.push({ id }); });
    criarMapa(nodes, (data.edges || []).map(e => ({ id: e.id, from: e.from, to: e.to })));
    jogadoresAbertos = new Set([turnoAtualIndex]);
    limparChatDoTurno();
    reiniciarTimer();
    if (canalTwitch) conectarTwitchNativo(); else setStatusTwitch('off');
    atualizarTudo();
    setTimeout(() => focarNaCasa(jogadorDaVez().local), 300);
    toast('Jogo carregado!', 'sucesso');
}

// ==========================================
// MODAIS GENÉRICOS (alerta / confirmação / prompt)
// ==========================================
let resolveAlerta, resolveConfirmacao, resolvePrompt;
function mostrarAlerta(msg) { $('alerta-msg').innerText = msg; $('modal-alerta').style.display = 'flex'; return new Promise(r => resolveAlerta = r); }
function fecharAlerta() { $('modal-alerta').style.display = 'none'; if (resolveAlerta) resolveAlerta(); }
function mostrarConfirmacao(msg) { $('confirm-msg').innerText = msg; $('modal-confirmacao').style.display = 'flex'; return new Promise(r => resolveConfirmacao = r); }
function fecharConfirmacao(resultado) { $('modal-confirmacao').style.display = 'none'; if (resolveConfirmacao) resolveConfirmacao(resultado); }
function mostrarPrompt(titulo, valorPadrao = '') { $('prompt-titulo').innerText = titulo; $('prompt-input').value = valorPadrao; $('modal-prompt').style.display = 'flex'; setTimeout(() => $('prompt-input').select(), 30); return new Promise(r => resolvePrompt = r); }
function fecharPrompt(resultado) { $('modal-prompt').style.display = 'none'; if (resolvePrompt) resolvePrompt(resultado); }

function mudarTela(idTela) {
    document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
    $('container-jogo').style.display = 'none';
    if (idTela === 'container-jogo') $('container-jogo').style.display = 'flex';
    else $(idTela).classList.add('ativa');
}

function abrirModal(id) {
    $(id).style.display = 'flex';
    if (id === 'modal-editar') renderizarEditor();
    if (id === 'modal-sorteio') renderizarSorteiosSalvos();
}
function fecharModal(id) {
    $(id).style.display = 'none';
    if (id === 'modal-criar') { posicaoNovaCasa = null; $('casa-posicao-aviso').style.display = 'none'; }
}
function abrirModalChat() { abrirModal('modal-chat'); mensagensNaoLidas = 0; $('notificacao-chat').style.display = 'none'; $('chat-jogador-atual').scrollTop = $('chat-jogador-atual').scrollHeight; }

// ---- Atalhos de teclado ----
function atalhosTeclado(e) {
    if (e.key === 'Escape') {
        if (modalAberto('modal-prompt')) return fecharPrompt(null);
        if (modalAberto('modal-confirmacao')) return fecharConfirmacao(false);
        if (modalAberto('modal-alerta')) return fecharAlerta();
        const aberto = [...document.querySelectorAll('.modal-overlay[data-fechavel]')].find(m => m.style.display === 'flex');
        if (aberto) return fecharModal(aberto.id);
        if (modoConexao) return cancelarConexao();
        if (casaSelecionada) return fecharInfoCasa();
        return;
    }
    if (modalAberto('modal-alerta') && e.key === 'Enter') { e.preventDefault(); return fecharAlerta(); }
    if ($('container-jogo').style.display !== 'flex' || jogadores.length === 0) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || algumModalAberto()) return;
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); passarTurno(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const acoes = {
        c: () => abrirCriar(), s: () => abrirModal('modal-sorteio'), e: () => abrirModal('modal-editar'),
        b: () => abrirModalCooldown(), t: () => abrirModalChat(), p: pausarTimer,
        f: () => focarNaCasa(jogadorDaVez().local), v: centralizarMapa
    };
    const fn = acoes[e.key.toLowerCase()];
    if (fn) { e.preventDefault(); fn(); }
}

// ==========================================
// TELA DE CONFIGURAÇÃO
// ==========================================
function aplicarPreset(nome) {
    const p = PRESETS[nome]; if (!p) return;
    $('config-vida').value = p.vidaInicial;
    $('config-dinheiro').value = p.dinheiroInicial;
    $('config-tempo').value = p.tempoTurno;
    $('config-autopassar').checked = p.autoPassar;
    $('config-tempestade').checked = p.tempestade;
    $('config-tempestade-inicio').value = p.tempestadeInicio;
    $('config-tempestade-aumento').value = p.tempestadeAumento;
    $('config-limite').value = p.limiteRodadas;
    document.querySelectorAll('.btn-preset').forEach(b => b.classList.toggle('selecionado', b.dataset.preset === nome));
    atualizarEstimativa();
}

function lerConfigDaTela() {
    return {
        maxJogadores: Math.min(10, Math.max(2, num('config-max-jogadores', 4))),
        vidaInicial: Math.max(1, num('config-vida', 6)),
        dinheiroInicial: Math.max(0, num('config-dinheiro', 5)),
        tempoTurno: Math.max(0, num('config-tempo', 90)),
        autoPassar: $('config-autopassar').checked,
        tempestade: $('config-tempestade').checked,
        tempestadeInicio: Math.max(1, num('config-tempestade-inicio', 4)),
        tempestadeAumento: Math.max(1, num('config-tempestade-aumento', 3)),
        limiteRodadas: Math.max(0, num('config-limite', 12))
    };
}

function danoTempestadeCom(cfg, rodada) {
    if (!cfg.tempestade || rodada < cfg.tempestadeInicio) return 0;
    return 1 + Math.floor((rodada - cfg.tempestadeInicio) / Math.max(1, cfg.tempestadeAumento));
}
function danoTempestade(rodada) { return danoTempestadeCom(configPartida, rodada); }

// Rodada em que a tempestade sozinha zeraria a vida de quem não se curou.
function rodadaFinalEstimada(cfg) {
    let fim = cfg.limiteRodadas > 0 ? cfg.limiteRodadas : Infinity;
    if (cfg.tempestade) {
        let vida = cfg.vidaInicial, r = 1;
        while (vida > 0 && r < 200) { r++; vida -= danoTempestadeCom(cfg, r); }
        fim = Math.min(fim, r);
    }
    return fim;
}

function atualizarEstimativa() {
    const cfg = lerConfigDaTela();
    document.querySelectorAll('.cfg-tempestade').forEach(el => el.style.opacity = cfg.tempestade ? 1 : 0.4);
    const rodadas = rodadaFinalEstimada(cfg);
    const div = $('estimativa-duracao');
    if (rodadas === Infinity) { div.innerHTML = '⚠️ Sem tempestade e sem limite: a partida pode durar <strong>horas</strong>.'; div.className = 'estimativa ruim'; return; }
    const segTurno = cfg.tempoTurno > 0 ? cfg.tempoTurno + 20 : 150; // +20s de "trabalho do Mestre"
    const minutos = Math.round(rodadas * cfg.maxJogadores * segTurno / 60);
    div.innerHTML = `⏱️ Duração máxima estimada: <strong>~${minutos} min</strong> (no máx. ${rodadas} rodadas com ${cfg.maxJogadores} jogadores)`;
    div.className = 'estimativa ' + (minutos <= 60 ? 'boa' : 'media');
}

// ==========================================
// LOBBY E TWITCH
// ==========================================
function iniciarLobby() {
    configPartida = lerConfigDaTela();
    canalTwitch = $('config-twitch-canal').value.trim().toLowerCase()
        .replace(/^https?:\/\/(www\.)?twitch\.tv\//, '').replace('@', '').replace(/\/.*$/, '');

    jogadores = []; rodadaGlobal = 1; eventos = []; itensCriados = []; historico = []; jogoAcabou = false;
    statusGlobais = ["Vida", "Dinheiro"]; regrasAtivas = [...REGRAS_BASE]; dadosCasas = novaLoja();
    estadoTurno = { criou: false, moveu: false };

    atualizarLobby(); mudarTela('tela-lobby'); aceitandoJoins = true;
    if (canalTwitch !== "") conectarTwitchNativo();
    else setStatusTwitch('off');
}

function setStatusTwitch(estado) {
    const s = $('status-twitch'), dot = $('twitch-dot');
    const mapa = {
        conectando: ["⏳ Conectando ao servidor da Twitch...", "var(--turn-color)", "Conectando..."],
        ok: [`✅ Conectado à Twitch: ${canalTwitch} (digitem !join)`, "var(--success)", `Twitch: ${canalTwitch}`],
        caiu: ["❌ Conexão caiu. Tentando reconectar...", "var(--accent)", "Reconectando..."],
        erro: ["❌ Erro de conexão com a Twitch.", "var(--accent)", "Erro na Twitch"],
        off: ["⚠️ Twitch não conectada. Use o botão Adicionar.", "var(--accent)", "Twitch off"]
    };
    const [txt, cor, curto] = mapa[estado] || mapa.off;
    s.innerText = txt; s.style.color = cor;
    dot.className = 'twitch-dot ' + estado; $('twitch-texto').textContent = curto;
}

function conectarTwitchNativo() {
    twitchManterConectado = true;
    if (twitchClient) { twitchClient.onclose = null; twitchClient.close(); }
    setStatusTwitch('conectando');
    const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    ws.onopen = () => {
        ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands'); ws.send('PASS SCHMOOPIIE');
        ws.send('NICK justinfan' + Math.floor(Math.random() * 100000)); ws.send('JOIN #' + canalTwitch);
        setStatusTwitch('ok');
    };
    ws.onmessage = event => {
        event.data.split('\r\n').forEach(msg => {
            if (!msg) return;
            if (msg.startsWith('PING')) { ws.send('PONG ' + msg.split(' ')[1]); return; }
            if (!msg.includes('PRIVMSG')) return;
            const matchMsg = msg.match(/PRIVMSG #[^ ]+ :(.+)/); if (!matchMsg) return;
            const textoChat = matchMsg[1].trim();
            let nick = "";
            const matchNome = msg.match(/display-name=([^;]+)/);
            if (matchNome && matchNome[1]) nick = matchNome[1];
            else { const matchUser = msg.match(/:([^!]+)!/); if (matchUser) nick = matchUser[1]; }
            receberMensagemChat(nick, textoChat);
        });
    };
    ws.onerror = () => setStatusTwitch('erro');
    ws.onclose = () => {
        if (twitchClient !== ws || !twitchManterConectado) return;
        setStatusTwitch('caiu');
        setTimeout(() => { if (twitchClient === ws && twitchManterConectado) conectarTwitchNativo(); }, 5000);
    };
    twitchClient = ws;
}

function receberMensagemChat(nick, texto) {
    if (!nick) return;
    if (aceitandoJoins) { if (texto.toLowerCase() === '!join') adicionarJogadorGlobal(nick); return; }
    const atual = jogadorDaVez();
    if (!atual || atual.morto || nick.toLowerCase() !== atual.nome.toLowerCase()) return;

    const chatBox = $('chat-jogador-atual');
    const vazio = chatBox.querySelector('.chat-vazio'); if (vazio) vazio.remove();
    const bolha = document.createElement('div'); bolha.className = 'chat-bolha'; bolha.textContent = texto; // textContent = sem injeção de HTML
    chatBox.appendChild(bolha); chatBox.scrollTop = chatBox.scrollHeight;

    const prev = $('ultima-msg-chat');
    prev.textContent = texto; prev.style.display = 'block';
    prev.style.animation = 'none'; void prev.offsetWidth; prev.style.animation = '';

    if (!modalAberto('modal-chat')) { mensagensNaoLidas++; $('notificacao-chat').innerText = mensagensNaoLidas; $('notificacao-chat').style.display = 'flex'; }
}

function adicionarJogadorGlobal(nick) {
    nick = String(nick).trim().slice(0, 25);
    if (!aceitandoJoins || !nick) return;
    if (jogadores.length >= configPartida.maxJogadores) return;
    if (jogadores.some(j => j.nome.toLowerCase() === nick.toLowerCase())) return;
    const usadas = jogadores.map(j => j.cor);
    const cor = CORES_JOGADOR.find(c => !usadas.includes(c)) || CORES_JOGADOR[jogadores.length % CORES_JOGADOR.length];
    const novo = { id: jogadores.length, nome: nick, local: "Loja", inventario: [], stats: {}, morto: false, cor };
    statusGlobais.forEach(s => novo.stats[s] = s === 'Vida' ? configPartida.vidaInicial : s === 'Dinheiro' ? configPartida.dinheiroInicial : 10);
    jogadores.push(novo); atualizarLobby(); bip(700, 0.08);
}

function simularJoin() { const nick = $('simulador-nick').value.trim(); if (nick) { adicionarJogadorGlobal(nick); $('simulador-nick').value = ''; } }
function adicionarStreamer() { adicionarJogadorGlobal("Arthur"); }
function removerDoLobby(i) { jogadores.splice(i, 1); atualizarLobby(); }

function atualizarLobby() {
    const btn = $('btn-comecar-jogo');
    $('lista-lobby').innerHTML = jogadores.map((j, i) => `<li>${avatar(j)}<span class="nome">${esc(j.nome)}</span><button class="btn-remover" title="Remover" onclick="removerDoLobby(${i})">✕</button></li>`).join('');
    $('contador-jogadores').innerText = `Jogadores: ${jogadores.length} / ${configPartida.maxJogadores}`;
    if (jogadores.length >= 2) {
        btn.disabled = false;
        btn.innerText = jogadores.length === configPartida.maxJogadores ? "Sala cheia — sortear ordem! 🎲" : "Sortear ordem e começar 🎲";
    } else { btn.disabled = true; btn.innerText = "Começar jogo (mín. 2 jogadores)"; }
}

function sortearOrdem() {
    aceitandoJoins = false; mudarTela('tela-sorteio');
    const roleta = $('roleta-nomes'), listaFinal = $('ordem-final-lista');
    const embaralhados = [...jogadores]; let tempo = 0;
    roleta.style.display = 'block'; listaFinal.style.display = 'none'; $('titulo-sorteio').innerText = "Sorteando a ordem...";
    const intervalo = setInterval(() => {
        const j = embaralhados[Math.floor(Math.random() * embaralhados.length)];
        roleta.innerText = j.nome; roleta.style.color = j.cor; tempo += 100;
        if (tempo < 3000) return;
        clearInterval(intervalo); roleta.style.display = 'none';
        for (let i = embaralhados.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [embaralhados[i], embaralhados[k]] = [embaralhados[k], embaralhados[i]]; }
        jogadores = embaralhados; jogadores.forEach((j, i) => j.id = i);
        $('titulo-sorteio').innerText = "Ordem definida!";
        listaFinal.innerHTML = jogadores.map((j, i) => `<li style="animation-delay:${i * 0.12}s"><span class="pos">${i + 1}º</span>${avatar(j)}${esc(j.nome)}</li>`).join('');
        listaFinal.style.display = 'block';
        bip(660, 0.15);
        setTimeout(() => { iniciarJogoDeFato(); abrirModal('modal-boas-vindas'); }, 3500);
    }, 100);
}

function iniciarJogoDeFato() {
    mudarTela('container-jogo'); turnoAtualIndex = 0; jogoAcabou = false;
    renderizarBoasVindas();
    setTimeout(() => {
        criarMapa([{ id: "Loja", x: 0, y: 0 }], []);
        addHistorico("A partida começou!");
        iniciarTurno(); atualizarTudo();
        setTimeout(() => focarNaCasa(jogadorDaVez().local), 400);
    }, 150);
}

function renderizarBoasVindas() {
    const c = configPartida, extras = [];
    if (c.tempoTurno > 0) extras.push(`⏱️ Cada vez dura <strong>${c.tempoTurno}s</strong>${c.autoPassar ? ' — acabou o tempo, perdeu a vez!' : ''}`);
    if (c.tempestade) extras.push(`🌪️ A partir da rodada <strong>${c.tempestadeInicio}</strong> a Tempestade tira Vida de todo mundo, e piora com o tempo.`);
    if (c.limiteRodadas > 0) extras.push(`🏁 Na rodada <strong>${c.limiteRodadas}</strong> o jogo acaba: vence quem tiver mais Vida.`);
    $('boas-vindas-ritmo').innerHTML = extras.length ? `<div class="ritmo-box"><strong style="color: var(--turn-color);">⚡ Ritmo da partida</strong><br>${extras.join('<br>')}</div>` : '';
}

function voltarAoMenu() {
    fecharModal('modal-vitoria'); localStorage.removeItem('rpgTwitchSave'); window.location.reload();
}

// ==========================================
// MAPA (vis-network com casas desenhadas à mão)
// ==========================================
function bloqueio(casaId, jog) {
    const c = dadosCasas[casaId]; if (!c || !jog) return null;
    return c.cooldowns.find(b => b.alvo === "Todos" || b.alvo === jog.nome) || null;
}
function podeAndarPara(casaId) {
    const j = jogadorDaVez();
    if (!j || j.morto || jogoAcabou || estadoTurno.moveu) return false;
    const origem = dadosCasas[j.local];
    return !!origem && origem.conexoes.includes(casaId) && !bloqueio(casaId, j);
}

function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function caminhoArredondado(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function cortarTexto(ctx, texto, max) {
    if (ctx.measureText(texto).width <= max) return texto;
    let t = texto;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
}
function quebrarTexto(ctx, texto, max, maxLinhas) {
    const palavras = String(texto).split(/\s+/), linhas = [];
    let atual = '';
    for (const p of palavras) {
        const teste = atual ? atual + ' ' + p : p;
        if (ctx.measureText(teste).width <= max) atual = teste;
        else { if (atual) linhas.push(atual); atual = p; }
        if (linhas.length === maxLinhas) break;
    }
    if (linhas.length < maxLinhas && atual) linhas.push(atual);
    if (linhas.length === maxLinhas && palavras.join(' ') !== linhas.join(' ')) linhas[maxLinhas - 1] = cortarTexto(ctx, linhas[maxLinhas - 1] + ' …', max);
    return linhas.map(l => cortarTexto(ctx, l, max));
}

const FONTE = "'Inter', 'Segoe UI', sans-serif";
function desenharCasa({ ctx, id, x, y, state }) {
    const W = 210;
    const casa = dadosCasas[id];
    if (!casa) return { drawNode() {}, nodeDimensions: { width: 10, height: 10 } };
    const tipo = tipoDe(casa);
    const atual = jogadorDaVez();
    const aqui = jogadores.filter(j => !j.morto && j.local === id);
    const ehVez = atual && !atual.morto && atual.local === id;
    const alcancavel = podeAndarPara(id);
    const bloqueadoProAtual = atual && bloqueio(id, atual);
    const conectando = modoConexao && modoConexao !== id;

    ctx.font = `500 12px ${FONTE}`;
    const desc = casa.descricao && casa.descricao !== 'Sem descrição' ? quebrarTexto(ctx, casa.descricao, W - 30, 2) : [];
    const temRodape = aqui.length > 0 || alcancavel;
    const H = 46 + (desc.length ? desc.length * 16 + 10 : 0) + (temRodape ? 36 : 6);

    return {
        drawNode() {
            const L = x - W / 2, T = y - H / 2;
            ctx.save();

            // Sombra / brilho
            if (ehVez) { ctx.shadowColor = 'rgba(249,226,175,0.55)'; ctx.shadowBlur = 30; }
            else if (state.selected || state.hover) { ctx.shadowColor = hexA(tipo.cor, 0.5); ctx.shadowBlur = 22; }
            else { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6; }
            caminhoArredondado(ctx, L, T, W, H, 14);
            ctx.fillStyle = '#1a1a28'; ctx.fill();
            ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

            // Faixa de cor do tipo
            ctx.save(); caminhoArredondado(ctx, L, T, W, H, 14); ctx.clip();
            const grad = ctx.createLinearGradient(L, T, L + W, T);
            grad.addColorStop(0, hexA(tipo.cor, 0.28)); grad.addColorStop(1, hexA(tipo.cor, 0.04));
            ctx.fillStyle = grad; ctx.fillRect(L, T, W, 44);
            ctx.fillStyle = tipo.cor; ctx.fillRect(L, T, 4, H);
            if (bloqueadoProAtual) { ctx.fillStyle = 'rgba(243,139,168,0.10)'; ctx.fillRect(L, T, W, H); }
            ctx.restore();

            // Borda
            caminhoArredondado(ctx, L, T, W, H, 14);
            if (ehVez) { ctx.lineWidth = 3; ctx.strokeStyle = '#f9e2af'; }
            else if (state.selected) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; }
            else if (alcancavel || conectando) { ctx.lineWidth = 2; ctx.strokeStyle = conectando ? '#89b4fa' : tipo.cor; ctx.setLineDash([7, 5]); }
            else { ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; }
            ctx.stroke(); ctx.setLineDash([]);

            // Ícone + nome
            ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
            ctx.font = `20px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
            ctx.fillText(iconeDe(casa), L + 14, T + 23);
            ctx.font = `700 15px ${FONTE}`; ctx.fillStyle = '#ffffff';
            const nomeMax = casa.cooldowns.length ? W - 100 : W - 62;
            ctx.fillText(cortarTexto(ctx, id === 'Loja' ? 'Loja' : id, nomeMax), L + 46, T + 23);

            // Selo de bloqueio
            if (casa.cooldowns.length) {
                const maxR = Math.max(...casa.cooldowns.map(c => c.turnos));
                const txt = `🔒 ${maxR}R`;
                ctx.font = `700 11px ${FONTE}`;
                const bw = ctx.measureText(txt).width + 14;
                caminhoArredondado(ctx, L + W - bw - 10, T + 13, bw, 20, 10);
                ctx.fillStyle = 'rgba(243,139,168,0.2)'; ctx.fill();
                ctx.fillStyle = '#f38ba8'; ctx.fillText(txt, L + W - bw - 3, T + 23.5);
            }

            // Descrição
            if (desc.length) {
                ctx.font = `500 12px ${FONTE}`; ctx.fillStyle = '#a6adc8'; ctx.textBaseline = 'top';
                desc.forEach((l, i) => ctx.fillText(l, L + 16, T + 52 + i * 16));
                ctx.textBaseline = 'middle';
            }

            // Rodapé: fichas dos jogadores e/ou dica de movimento
            if (temRodape) {
                const fy = T + H - 20;
                let fx = L + 16 + 11;
                aqui.slice(0, 6).forEach(j => {
                    const vez = j === atual;
                    if (vez) { ctx.beginPath(); ctx.arc(fx, fy, 14, 0, Math.PI * 2); ctx.fillStyle = '#f9e2af'; ctx.fill(); }
                    ctx.beginPath(); ctx.arc(fx, fy, 11.5, 0, Math.PI * 2);
                    ctx.fillStyle = j.cor || '#cba6f7'; ctx.fill();
                    ctx.lineWidth = 2; ctx.strokeStyle = '#1a1a28'; ctx.stroke();
                    ctx.font = `800 11px ${FONTE}`; ctx.fillStyle = '#14141f'; ctx.textAlign = 'center';
                    ctx.fillText((Array.from(j.nome.trim())[0] || '?').toUpperCase(), fx, fy + 0.5);
                    ctx.textAlign = 'left';
                    fx += 27;
                });
                if (aqui.length > 6) { ctx.font = `700 11px ${FONTE}`; ctx.fillStyle = '#a6adc8'; ctx.fillText(`+${aqui.length - 6}`, fx - 8, fy); }
                if (alcancavel) {
                    ctx.font = `700 11px ${FONTE}`; ctx.fillStyle = tipo.cor; ctx.textAlign = 'right';
                    ctx.fillText('➜ andar', L + W - 14, fy); ctx.textAlign = 'left';
                }
            }
            ctx.restore();
        },
        nodeDimensions: { width: W, height: H }
    };
}

function noDoMapa(id, x, y, fixed) {
    const n = { id, shape: 'custom', ctxRenderer: desenharCasa };
    if (x !== undefined && y !== undefined) { n.x = x; n.y = y; }
    if (fixed) n.fixed = fixed;
    return n;
}

function criarMapa(nodes, edges) {
    nodesMap = new vis.DataSet(nodes.map(n => noDoMapa(n.id, n.x, n.y, n.fixed)));
    edgesMap = new vis.DataSet(edges);
    const options = {
        nodes: { shape: 'custom', ctxRenderer: desenharCasa },
        edges: { width: 2.5, color: { color: '#3b3b55', highlight: '#cdd6f4', hover: '#6c7086' }, smooth: false, selectionWidth: 0 },
        physics: { enabled: true, solver: 'barnesHut', barnesHut: { gravitationalConstant: -16000, centralGravity: 0.12, springLength: 270, springConstant: 0.025, damping: 0.45, avoidOverlap: 1 }, stabilization: { iterations: 120 } },
        interaction: { hover: true, selectConnectedEdges: false, zoomSpeed: 0.6, tooltipDelay: 300 }
    };
    mapaNetwork = new vis.Network($('tabuleiro-visual'), { nodes: nodesMap, edges: edgesMap }, options);
    mapaNetwork.on("dragStart", p => { if (p.nodes.length > 0) nodesMap.update({ id: p.nodes[0], fixed: false }); });
    mapaNetwork.on("dragEnd", p => { if (p.nodes.length > 0) { nodesMap.update({ id: p.nodes[0], fixed: { x: true, y: true } }); salvarJogo(); } });
    mapaNetwork.on("click", p => {
        if (modoConexao) { if (p.nodes.length) conectarCasas(modoConexao, p.nodes[0]); return; }
        if (p.nodes.length) selecionarCasa(p.nodes[0]); else fecharInfoCasa();
    });
    mapaNetwork.on("doubleClick", p => {
        if (modoConexao) return;
        if (p.nodes.length) { if (podeAndarPara(p.nodes[0])) moverJogador(p.nodes[0]); }
        else abrirCriar('casa', p.pointer.canvas);
    });
    mapaNetwork.on("hoverNode", () => { $('tabuleiro-visual').style.cursor = 'pointer'; });
    mapaNetwork.on("blurNode", () => { $('tabuleiro-visual').style.cursor = ''; });
    renderizarLegenda();
}

function focarNaCasa(nodeId) { if (mapaNetwork && nodeId && dadosCasas[nodeId]) mapaNetwork.focus(nodeId, { scale: Math.max(0.8, Math.min(1.1, mapaNetwork.getScale())), animation: { duration: 900, easingFunction: 'easeInOutQuad' } }); }
function centralizarMapa() { if (mapaNetwork) mapaNetwork.fit({ animation: { duration: 700, easingFunction: 'easeInOutQuad' }, maxZoomLevel: 1.1 }); }
function zoomMapa(fator) { if (mapaNetwork) mapaNetwork.moveTo({ scale: Math.min(2.5, Math.max(0.2, mapaNetwork.getScale() * fator)), animation: { duration: 250 } }); }

function atualizarMarcadoresNoMapa() {
    if (!edgesMap || !mapaNetwork) return;
    const atual = jogadorDaVez();
    const origem = atual && !atual.morto && !estadoTurno.moveu ? atual.local : null;
    edgesMap.update(edgesMap.get().map(e => {
        const ativa = origem && (e.from === origem || e.to === origem);
        const destino = e.from === origem ? e.to : e.from;
        const bloq = ativa && bloqueio(destino, atual);
        return {
            id: e.id, width: ativa ? 4 : 2.5, dashes: bloq ? [8, 6] : false,
            color: { color: ativa ? (bloq ? '#f38ba8' : '#f9e2af') : '#3b3b55', highlight: '#cdd6f4', hover: '#6c7086' }
        };
    }));
    mapaNetwork.redraw();
}

function renderizarLegenda() {
    $('mapa-legenda').innerHTML = Object.values(TIPOS_CASA).map(t => `<span class="legenda-item" style="--cor:${t.cor}"><i></i>${t.nome}</span>`).join('');
}

// ---- Painel de detalhes da casa ----
function selecionarCasa(id) {
    casaSelecionada = id;
    renderizarInfoCasa();
}
function fecharInfoCasa() {
    casaSelecionada = null;
    $('mapa-info').style.display = 'none';
    if (mapaNetwork) mapaNetwork.unselectAll();
}

function renderizarInfoCasa() {
    const div = $('mapa-info');
    const casa = dadosCasas[casaSelecionada];
    if (!casa) { div.style.display = 'none'; casaSelecionada = null; return; }
    const id = casaSelecionada, tipo = tipoDe(casa), atual = jogadorDaVez();
    const aqui = jogadores.filter(j => !j.morto && j.local === id);
    const alcancavel = podeAndarPara(id);

    const pessoas = aqui.length ? aqui.map(j => `<span class="info-chip">${avatar(j, 'sm')}${esc(j.nome)}</span>`).join('') : '<span class="vazio" style="padding:0;">Ninguém aqui</span>';
    const caminhos = casa.conexoes.length
        ? casa.conexoes.map(c => `<span class="info-chip">${esc(iconeDe(dadosCasas[c]))} ${esc(c)}<button title="Remover caminho" onclick="desconectarCasas(${jsArg(id)}, ${jsArg(c)})">✕</button></span>`).join('')
        : '<span class="vazio" style="padding:0;">Sem caminhos</span>';
    const bloqueios = casa.cooldowns.map((b, i) => `<span class="info-chip">🔒 ${esc(b.alvo)} · ${b.turnos}R<button title="Remover bloqueio" onclick="removerBloqueio(${jsArg(id)}, ${i})">✕</button></span>`).join('');
    const tipos = Object.entries(TIPOS_CASA).filter(([k]) => k !== 'loja' || id === 'Loja')
        .map(([k, t]) => `<button class="chip-tipo ${casa.tipo === k ? 'ativo' : ''}" style="--cor:${t.cor}" onclick="mudarTipoCasa(${jsArg(id)}, '${k}')">${t.icone} ${t.nome}</button>`).join('');

    let acoes = '';
    if (alcancavel) acoes += `<button class="btn btn-amarelo largo" onclick="moverJogador(${jsArg(id)})">➜ Andar com ${esc(atual.nome)} para cá</button>`;
    else if (atual && !atual.morto && atual.local !== id) acoes += `<button class="btn btn-fantasma largo" onclick="teleportarPara(${turnoAtualIndex}, ${jsArg(id)})">🌀 Teleportar ${esc(atual.nome)} para cá</button>`;
    acoes += `<button class="btn btn-info" onclick="iniciarConexao(${jsArg(id)})">🔗 Novo caminho</button>`;
    acoes += `<button class="btn btn-fantasma" onclick="abrirModalCooldown(${jsArg(id)})">🔒 Bloquear</button>`;
    acoes += `<button class="btn btn-fantasma" onclick="editarTexto('casa', ${jsArg(id)})">✏️ Descrição</button>`;
    acoes += id !== 'Loja' ? `<button class="btn btn-fantasma" onclick="renomearCasa(${jsArg(id)})">🏷️ Renomear</button><button class="btn btn-perigo largo" onclick="excluir('casa', ${jsArg(id)})">🗑️ Destruir casa</button>` : '';

    div.innerHTML = `
        <div class="info-cabeca" style="--cor:${tipo.cor}">
            <span class="info-icone">${esc(iconeDe(casa))}</span>
            <div><h3>${esc(id)}</h3><span class="info-tipo">${tipo.nome}</span></div>
            <button class="info-fechar" onclick="fecharInfoCasa()" title="Fechar (Esc)">✕</button>
        </div>
        <div class="info-corpo">
            ${casa.descricao ? `<p class="info-desc">${esc(casa.descricao)}</p>` : ''}
            <div class="info-sec"><label>Quem está aqui</label><div class="info-lista">${pessoas}</div></div>
            <div class="info-sec"><label>Caminhos</label><div class="info-lista">${caminhos}</div></div>
            ${bloqueios ? `<div class="info-sec"><label>Bloqueios</label><div class="info-lista">${bloqueios}</div></div>` : ''}
            <div class="info-sec"><label>Tipo</label><div class="chips-tipo mini">${tipos}</div></div>
            <div class="info-acoes">${acoes}</div>
        </div>`;
    div.style.display = 'block';
}

function mudarTipoCasa(id, tipo) { if (!dadosCasas[id]) return; dadosCasas[id].tipo = tipo; atualizarTudo(); }

async function renomearCasa(id) {
    const novo = (await mostrarPrompt(`Novo nome para "${id}":`, id) || '').trim();
    if (!novo || novo === id) return;
    if (dadosCasas[novo]) { toast('Já existe uma casa com esse nome.', 'erro'); return; }
    const pos = mapaNetwork.getPositions([id])[id];
    dadosCasas[novo] = { ...dadosCasas[id], id: novo };
    delete dadosCasas[id];
    Object.values(dadosCasas).forEach(c => c.conexoes = c.conexoes.map(x => x === id ? novo : x));
    jogadores.forEach(j => { if (j.local === id) j.local = novo; });
    const arestas = edgesMap.get();
    edgesMap.remove(arestas.filter(e => e.from === id || e.to === id).map(e => e.id));
    nodesMap.remove(id);
    nodesMap.add(noDoMapa(novo, pos.x, pos.y, { x: true, y: true }));
    arestas.filter(e => e.from === id || e.to === id).forEach(e => edgesMap.add({ from: e.from === id ? novo : e.from, to: e.to === id ? novo : e.to }));
    addHistorico(`🏷️ ${id} agora se chama ${novo}.`);
    if (casaSelecionada === id) casaSelecionada = novo;
    atualizarTudo();
}

// ---- Conectar / desconectar casas ----
function iniciarConexao(id) {
    modoConexao = id;
    $('mapa-modo').innerHTML = `🔗 Clique na casa que vai ligar a <b>${esc(id)}</b> <button onclick="cancelarConexao()">Cancelar</button>`;
    $('mapa-modo').style.display = 'flex';
    mapaNetwork.redraw();
}
function cancelarConexao() { modoConexao = null; $('mapa-modo').style.display = 'none'; if (mapaNetwork) mapaNetwork.redraw(); }
function conectarCasas(a, b) {
    cancelarConexao();
    if (a === b) return;
    if (dadosCasas[a].conexoes.includes(b)) { toast('Essas casas já estão ligadas.', 'erro'); return; }
    dadosCasas[a].conexoes.push(b); dadosCasas[b].conexoes.push(a);
    edgesMap.add({ from: a, to: b });
    addHistorico(`🔗 Novo caminho: ${a} ↔ ${b}.`);
    toast(`Caminho criado: ${a} ↔ ${b}`, 'sucesso');
    atualizarTudo();
}
async function desconectarCasas(a, b) {
    if (!(await mostrarConfirmacao(`Remover o caminho entre "${a}" e "${b}"?`))) return;
    dadosCasas[a].conexoes = dadosCasas[a].conexoes.filter(x => x !== b);
    dadosCasas[b].conexoes = dadosCasas[b].conexoes.filter(x => x !== a);
    edgesMap.remove(edgesMap.get({ filter: e => (e.from === a && e.to === b) || (e.from === b && e.to === a) }).map(e => e.id));
    addHistorico(`✂️ Caminho entre ${a} e ${b} foi destruído.`);
    atualizarTudo();
}
function removerBloqueio(id, i) { dadosCasas[id].cooldowns.splice(i, 1); toast('Bloqueio removido.', 'sucesso'); atualizarTudo(); }

// ==========================================
// TURNOS, CRONÔMETRO E TEMPESTADE
// ==========================================
function iniciarTurno() {
    estadoTurno = { criou: false, moveu: false };
    $('ultima-msg-chat').style.display = 'none';
    jogadoresAbertos = new Set([turnoAtualIndex]);
    limparChatDoTurno();
    reiniciarTimer();
}

function limparChatDoTurno() {
    const j = jogadorDaVez(); if (!j) return;
    $('chat-subtitulo').innerText = `Lendo mensagens de: ${j.nome}`;
    $('chat-jogador-atual').innerHTML = `<em class="chat-vazio">Aguardando mensagens de ${esc(j.nome)}...</em>`;
    mensagensNaoLidas = 0; $('notificacao-chat').style.display = 'none';
}

async function passarTurno(forcado = false) {
    if (jogoAcabou || vivos().length <= 1) return;
    const atual = jogadorDaVez();
    if (!forcado && !estadoTurno.criou && !atual.morto) {
        const ok = await mostrarConfirmacao(`${atual.nome} ainda não criou nada (ação obrigatória). Passar a vez mesmo assim?`);
        if (!ok) return;
        addHistorico(`${atual.nome} passou a vez sem criar nada.`);
    }

    let loopGuard = 0, rodadaVirou = false;
    do {
        turnoAtualIndex++;
        if (turnoAtualIndex >= jogadores.length) { turnoAtualIndex = 0; rodadaVirou = true; }
        loopGuard++;
    } while (jogadores[turnoAtualIndex].morto && loopGuard <= jogadores.length);

    if (rodadaVirou && novaRodada()) return; // jogo acabou

    iniciarTurno();
    atualizarTudo(); focarNaCasa(jogadorDaVez().local);
    anunciar(`Vez de ${jogadorDaVez().nome}`, `📍 ${esc(jogadorDaVez().local)}`, 'vez', 1500);
}

// Retorna true se o jogo terminou.
function novaRodada() {
    rodadaGlobal++;
    const msgs = [];
    let perigo = false;

    if (configPartida.limiteRodadas > 0 && rodadaGlobal > configPartida.limiteRodadas) { finalizarPorLimite(); return true; }

    eventos.forEach(e => { if (rodadaGlobal % e.frequencia === 0) msgs.push(`⏰ ${esc(e.mensagem)}`); });

    Object.values(dadosCasas).forEach(casa => {
        casa.cooldowns.forEach(c => c.turnos--);
        casa.cooldowns = casa.cooldowns.filter(c => c.turnos > 0);
    });

    const dano = danoTempestade(rodadaGlobal);
    if (dano > 0 && statusGlobais.includes('Vida')) {
        vivos().forEach((j, _, arr) => { j.stats['Vida'] -= dano; flashes[jogadores.indexOf(j)] = { tipo: 'dano', valor: -dano, ts: Date.now() }; });
        msgs.push(`🌪️ <b style="color:var(--accent)">TEMPESTADE!</b> Todos perderam <b>${dano}</b> de Vida.`);
        addHistorico(`🌪️ Tempestade: todos perderam ${dano} de Vida.`);
        perigo = true;
    } else if (configPartida.tempestade && rodadaGlobal === configPartida.tempestadeInicio - 1) {
        msgs.push(`🌪️ A Tempestade chega na <b>próxima</b> rodada!`);
    }

    const semVida = vivos().filter(j => j.stats['Vida'] !== undefined && j.stats['Vida'] <= 0);
    if (semVida.length > 0 && semVida.length === vivos().length && vivos().length > 1) {
        finalizarPorPontos("🌪️ A Tempestade derrubou todo mundo! Quem resistiu mais foi...", `Todos caíram juntos na rodada ${rodadaGlobal}.`);
        return true;
    }
    if (semVida.length) { msgs.push(`☠️ Sem vida: <b>${semVida.map(j => esc(j.nome)).join(', ')}</b> — o Mestre decide (um item pode salvar!)`); perigo = true; }

    if (configPartida.limiteRodadas > 0 && rodadaGlobal === configPartida.limiteRodadas) msgs.push(`🏁 <b>ÚLTIMA RODADA!</b> No fim dela vence quem tiver mais Vida.`);

    bip(520, 0.3);
    anunciar(`Rodada ${rodadaGlobal}`, msgs.join('<br>'), perigo ? 'perigo' : 'rodada', msgs.length ? 2500 + msgs.length * 900 : 1400);
    return false;
}

function finalizarPorLimite() {
    rodadaGlobal = configPartida.limiteRodadas;
    finalizarPorPontos("O tempo acabou! Quem terminou mais vivo foi...", `Fim da rodada ${configPartida.limiteRodadas}.`);
}

// Vence quem tem mais Vida entre os vivos (desempate: Dinheiro).
function finalizarPorPontos(sub, rodape) {
    const ordenados = vivos().sort((a, b) => (b.stats['Vida'] ?? 0) - (a.stats['Vida'] ?? 0) || (b.stats['Dinheiro'] ?? 0) - (a.stats['Dinheiro'] ?? 0));
    if (ordenados.length === 0) return;
    const top = ordenados[0];
    const empatados = ordenados.filter(j => (j.stats['Vida'] ?? 0) === (top.stats['Vida'] ?? 0) && (j.stats['Dinheiro'] ?? 0) === (top.stats['Dinheiro'] ?? 0));
    atualizarTudo();
    if (empatados.length > 1) {
        mostrarVitoria("🤝 EMPATE! 🤝", sub, empatados.map(j => j.nome).join(' & '), `${rodape} Mesma Vida e mesmo Dinheiro: o chat decide o desempate!`, top.cor);
    } else {
        mostrarVitoria("👑 VITÓRIA! 👑", sub, top.nome, `${rodape} Terminou com ${top.stats['Vida'] ?? 0} de Vida.`, top.cor);
    }
}

function mostrarVitoria(titulo, sub, nome, rodape, cor) {
    jogoAcabou = true; pararTimer();
    $('vitoria-titulo').innerText = titulo; $('vitoria-sub').innerText = sub;
    $('vencedor-nome').innerText = nome; $('vencedor-nome').style.color = cor || '#fff';
    $('vitoria-rodape').innerText = rodape;
    $('modal-vitoria').style.display = 'flex';
    bip(660, 0.2); setTimeout(() => bip(880, 0.2), 200); setTimeout(() => bip(1100, 0.4), 400);
    soltarConfete();
}

function soltarConfete() {
    const cv = $('confete'), ctx = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    const cores = ['#f9e2af', '#cba6f7', '#f38ba8', '#a6e3a1', '#89b4fa', '#fab387'];
    const ps = Array.from({ length: 180 }, () => ({
        x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        vy: 2 + Math.random() * 4, vx: -1.5 + Math.random() * 3, r: Math.random() * Math.PI, vr: -0.2 + Math.random() * 0.4, c: cores[Math.floor(Math.random() * cores.length)]
    }));
    const inicio = performance.now();
    (function quadro(t) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
        if (t - inicio < 5000) requestAnimationFrame(quadro); else ctx.clearRect(0, 0, cv.width, cv.height);
    })(inicio);
}

// ---- Cronômetro ----
function reiniciarTimer() {
    pararTimer();
    timer.restante = configPartida.tempoTurno; timer.total = configPartida.tempoTurno; timer.pausado = false; timer.esgotado = false;
    if (configPartida.tempoTurno > 0 && !jogoAcabou) timer.id = setInterval(tickTimer, 1000);
    renderizarTimer();
}
function pararTimer() { if (timer.id) clearInterval(timer.id); timer.id = null; }
function pausarTimer() { if (configPartida.tempoTurno <= 0) return; timer.pausado = !timer.pausado; toast(timer.pausado ? '⏸ Cronômetro pausado' : '▶️ Cronômetro retomado'); renderizarTimer(); }
function adicionarTempo(seg) {
    if (configPartida.tempoTurno <= 0) return;
    timer.restante += seg; timer.total = Math.max(timer.total, timer.restante); timer.esgotado = false;
    renderizarTimer();
}

function tickTimer() {
    if (timer.pausado || jogoAcabou || anunciando) return;
    // Não conta tempo enquanto há avisos na tela
    if (['modal-alerta', 'modal-confirmacao', 'modal-boas-vindas', 'modal-vitoria'].some(modalAberto)) return;

    if (timer.restante > 0) {
        timer.restante--;
        if (timer.restante === 10) bip(700);
        if (timer.restante > 0 && timer.restante <= 5) bip(900, 0.08);
        if (timer.restante === 0) { timer.esgotado = true; bip(300, 0.6); }
    }
    if (timer.restante === 0 && configPartida.autoPassar) {
        // Não passa a vez no meio de uma criação/edição do Mestre
        if (algumModalAberto()) { renderizarTimer(); return; }
        const j = jogadorDaVez();
        addHistorico(estadoTurno.criou ? `⏰ Tempo de ${j.nome} acabou.` : `⏰ ${j.nome} perdeu a vez (tempo esgotado).`);
        if (!estadoTurno.criou) toast(`⏰ ${j.nome} perdeu a vez!`, 'erro');
        passarTurno(true);
        return;
    }
    renderizarTimer();
}

function renderizarTimer() {
    const anel = $('banner-timer'), m = $('timer-master');
    if (configPartida.tempoTurno <= 0 || jogadores.length === 0) { anel.style.display = 'none'; $('controles-timer').style.display = 'none'; return; }
    anel.style.display = ''; $('controles-timer').style.display = 'flex';
    const mm = Math.floor(timer.restante / 60), ss = String(timer.restante % 60).padStart(2, '0');
    const txt = timer.esgotado ? '0:00' : `${mm}:${ss}`;
    const estado = timer.esgotado ? 'esgotado' : timer.pausado ? 'pausado' : timer.restante <= 10 ? 'alerta' : '';
    $('timer-texto').textContent = timer.pausado ? '⏸' : txt;
    $('timer-arco').style.strokeDashoffset = 97.4 * (1 - timer.restante / Math.max(1, timer.total || configPartida.tempoTurno));
    anel.className = 'timer-anel ' + estado;
    m.textContent = timer.esgotado ? '⏰ Esgotado' : txt; m.className = 'timer-texto-m ' + estado;
    $('btn-pausar').textContent = timer.pausado ? '▶' : '⏸';
}

// ==========================================
// AÇÕES DO TURNO
// ==========================================
async function podeCriar() {
    if (jogoAcabou) return false;
    if (!estadoTurno.criou) return true;
    return await mostrarConfirmacao(`${jogadorDaVez().nome} já criou algo neste turno (só 1 criação por vez). Criar mesmo assim?`);
}

function registrarCriacao(descricao) {
    const j = jogadorDaVez();
    estadoTurno.criou = true;
    addHistorico(`${j.nome} criou ${descricao}`);
    toast(`✅ ${j.nome} criou ${descricao}`, 'sucesso');
    if (configPartida.tempoTurno > 0 && !timer.esgotado && timer.restante > SEGUNDOS_PARA_ANDAR) { timer.restante = SEGUNDOS_PARA_ANDAR; timer.total = SEGUNDOS_PARA_ANDAR; }
    renderizarTimer();
}

async function moverJogador(destino) {
    if (estadoTurno.moveu) { toast("Já andou neste turno. Use 🌀 Teleportar para eventos.", 'erro'); return; }
    if (!podeAndarPara(destino)) { toast("Não dá para andar até lá agora.", 'erro'); return; }
    const j = jogadorDaVez();
    j.local = destino; estadoTurno.moveu = true;
    addHistorico(`${j.nome} andou para ${destino}.`);
    atualizarTudo(); focarNaCasa(destino);
}

function teleportarPara(index, destino) {
    if (!dadosCasas[destino]) return;
    jogadores[index].local = destino;
    addHistorico(`🌀 ${jogadores[index].nome} foi movido para ${destino}.`);
    atualizarTudo(); if (index === turnoAtualIndex) focarNaCasa(destino);
}
function teleportarJogador(index) { const v = $(`teleport-${index}`).value; if (v) teleportarPara(index, v); }

async function matarJogador(index) {
    const sim = await mostrarConfirmacao(`Tem certeza que o jogador ${jogadores[index].nome} MORREU?`);
    if (!sim) return;
    jogadores[index].morto = true;
    addHistorico(`☠️ ${jogadores[index].nome} morreu.`);
    anunciar(`☠️ ${jogadores[index].nome} foi eliminado`, '', 'perigo', 1800);
    atualizarTudo();
    if (index === turnoAtualIndex && !jogoAcabou) passarTurno(true);
}

async function reviverJogador(index) {
    const sim = await mostrarConfirmacao(`Reviver ${jogadores[index].nome}?`);
    if (!sim) return;
    jogadores[index].morto = false;
    if (jogadores[index].stats['Vida'] !== undefined && jogadores[index].stats['Vida'] <= 0) jogadores[index].stats['Vida'] = 1;
    addHistorico(`✨ ${jogadores[index].nome} voltou à vida!`);
    atualizarTudo();
}

function alterarStatus(index, atr, val, ev) {
    if (jogadores[index].morto) return;
    if (ev && ev.shiftKey) val *= 5;
    jogadores[index].stats[atr] += val;
    if (atr === 'Vida') flashes[index] = { tipo: val < 0 ? 'dano' : 'cura', valor: val, ts: Date.now() };
    atualizarHUD(); atualizarBanner(); salvarJogo();
}

function toggleJogador(i) { jogadoresAbertos.has(i) ? jogadoresAbertos.delete(i) : jogadoresAbertos.add(i); atualizarHUD(); }

async function comprarItemDaLoja(itemIndex) {
    const jogador = jogadorDaVez(), item = itensCriados[itemIndex]; if (!item) return;
    if (jogador.stats["Dinheiro"] !== undefined) {
        if (jogador.stats["Dinheiro"] < item.preco) { toast(`Dinheiro insuficiente! Custa 💰${item.preco}.`, 'erro'); return; }
        jogador.stats["Dinheiro"] -= item.preco;
    }
    jogador.inventario.push({ ...item }); itensCriados.splice(itemIndex, 1);
    addHistorico(`🛒 ${jogador.nome} comprou ${item.nome}.`);
    toast(`🛒 ${jogador.nome} comprou ${item.nome}`, 'sucesso');
    atualizarTudo();
}

function usarItem(jogadorIndex, itemIndex) {
    const item = jogadores[jogadorIndex].inventario[itemIndex]; if (!item) return;
    jogadores[jogadorIndex].inventario.splice(itemIndex, 1);
    addHistorico(`✨ ${jogadores[jogadorIndex].nome} usou ${item.nome}.`);
    anunciar(`✨ ${jogadores[jogadorIndex].nome} usou ${item.nome}`, item.efeito && item.efeito !== 'Nenhum' ? esc(item.efeito) : '', 'info', 2200);
    atualizarTudo();
}

async function transferirItem(deIndex, itemIndex) {
    const itemObj = jogadores[deIndex].inventario[itemIndex];
    const lista = jogadores.map((j, i) => `${i + 1}-${j.nome}`).join(', ');
    const resposta = await mostrarPrompt(`Passar '${itemObj.nome}' para qual número? (${lista})`);
    if (!resposta) return;
    const para = parseInt(resposta) - 1;
    if (isNaN(para) || para < 0 || para >= jogadores.length) { toast("Número de jogador inválido.", 'erro'); return; }
    if (para === deIndex) { toast("Não pode passar para si mesmo.", 'erro'); return; }
    if (jogadores[para].morto) { toast("Este jogador está morto.", 'erro'); return; }
    jogadores[deIndex].inventario.splice(itemIndex, 1); jogadores[para].inventario.push(itemObj);
    addHistorico(`🤝 ${jogadores[deIndex].nome} passou ${itemObj.nome} para ${jogadores[para].nome}.`);
    atualizarTudo();
}

function darItem(jogadorIndex) {
    const idx = parseInt($(`select-item-${jogadorIndex}`).value);
    if (isNaN(idx) || !itensCriados[idx]) return;
    const item = itensCriados.splice(idx, 1)[0];
    jogadores[jogadorIndex].inventario.push(item);
    addHistorico(`🎁 ${jogadores[jogadorIndex].nome} recebeu ${item.nome}.`);
    atualizarTudo();
}

// ==========================================
// BLOQUEIO DE CASAS
// ==========================================
function abrirModalCooldown(casaInicial) {
    $('cooldown-casa').innerHTML = Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">${esc(iconeDe(dadosCasas[c]))} ${esc(c)}</option>`).join('');
    if (typeof casaInicial === 'string' && dadosCasas[casaInicial]) $('cooldown-casa').value = casaInicial;
    $('cooldown-jogador').innerHTML = '<option value="Todos">Todos os jogadores</option>' + jogadores.filter(j => !j.morto).map(j => `<option value="${esc(j.nome)}">${esc(j.nome)}</option>`).join('');
    abrirModal('modal-cooldown');
}

function aplicarCooldown() {
    const casa = $('cooldown-casa').value, alvo = $('cooldown-jogador').value, turnos = parseInt($('cooldown-turnos').value);
    if (!casa || !dadosCasas[casa] || isNaN(turnos) || turnos < 1) { toast('Preencha a duração.', 'erro'); return; }
    dadosCasas[casa].cooldowns = dadosCasas[casa].cooldowns.filter(c => c.alvo !== alvo);
    dadosCasas[casa].cooldowns.push({ alvo, turnos });
    addHistorico(`🔒 ${casa} bloqueada para ${alvo} por ${turnos} rodada(s).`);
    toast(`🔒 ${casa} bloqueada para ${alvo} (${turnos}R)`, 'sucesso');
    fecharModal('modal-cooldown'); atualizarTudo();
}

// ==========================================
// SORTEADOR
// ==========================================
function salvarSorteioAtual() {
    const input = $('input-sorteio-custom').value.trim();
    if (!input) { toast("Digite algo para salvar!", 'erro'); return; }
    if (sorteiosSalvos.includes(input)) { toast("Esse sorteio já está salvo.", 'erro'); return; }
    sorteiosSalvos.push(input); localStorage.setItem('rpgTwitchMacros', JSON.stringify(sorteiosSalvos)); renderizarSorteiosSalvos();
    toast('💾 Sorteio salvo', 'sucesso');
}

function renderizarSorteiosSalvos() {
    const container = $('lista-sorteios-salvos');
    if (sorteiosSalvos.length === 0) { container.innerHTML = '<div class="vazio">Nenhum sorteio salvo.</div>'; return; }
    container.innerHTML = sorteiosSalvos.map((s, i) => `<div class="sorteio-salvo"><button class="btn-sorteio-salvo" onclick="rodarSorteioSalvo(${i})">▶ ${esc(s)}</button><button class="btn btn-fantasma btn-sm" onclick="excluirSorteioSalvo(${i})">🗑️</button></div>`).join('');
}
function rodarSorteioSalvo(i) { $('input-sorteio-custom').value = sorteiosSalvos[i]; sortear('custom'); }
function excluirSorteioSalvo(i) { sorteiosSalvos.splice(i, 1); localStorage.setItem('rpgTwitchMacros', JSON.stringify(sorteiosSalvos)); renderizarSorteiosSalvos(); }

let roletaGirando = false;
function animarRoleta(opcoes, emoji) {
    if (!opcoes || opcoes.length === 0 || roletaGirando) return;
    roletaGirando = true;
    const divRes = $('resultado-sorteio'); let passo = 0;
    divRes.className = 'resultado-sorteio';
    const escolhaFinal = opcoes[Math.floor(Math.random() * opcoes.length)];
    // Desacelera no fim, como uma roleta de verdade
    (function girar() {
        passo++;
        if (passo < 24) {
            divRes.innerHTML = `${emoji} ${esc(opcoes[Math.floor(Math.random() * opcoes.length)])}`;
            bip(400 + passo * 15, 0.03);
            setTimeout(girar, 50 + passo * passo * 0.6);
        } else {
            roletaGirando = false;
            divRes.innerHTML = `${emoji} ${esc(escolhaFinal)}`; divRes.className = 'resultado-sorteio final';
            bip(880, 0.25);
            addHistorico(`🎲 Sorteio: ${escolhaFinal}`);
            renderizarHistorico();
        }
    })();
}

function sortear(tipo) {
    if (tipo === 'casa') animarRoleta(Object.keys(dadosCasas), '🏠');
    else if (tipo === 'item') { if (itensCriados.length === 0) { toast("A loja está vazia.", 'erro'); return; } animarRoleta(itensCriados.map(i => i.nome), '📦'); }
    else if (tipo === 'jogador') animarRoleta(vivos().map(j => j.nome), '🎮');
    else if (tipo === 'custom') {
        const texto = $('input-sorteio-custom').value; if (texto.trim() === '') return;
        const final = [];
        texto.split(',').forEach(op => {
            const m = op.trim().match(/(.*?)\s+(\d+(?:\.\d+)?)%$/);
            if (m) { const peso = Math.round(parseFloat(m[2])); for (let i = 0; i < peso; i++) final.push(m[1].trim()); }
            else if (op.trim() !== '') final.push(op.trim());
        });
        animarRoleta(final, '🎯');
    }
}

// ==========================================
// CRIAÇÃO (a ação obrigatória do turno)
// ==========================================
function abrirCriar(aba = abaCriar, posicao = null) {
    if (jogoAcabou) return;
    posicaoNovaCasa = posicao;
    $('casa-posicao-aviso').style.display = posicao ? 'block' : 'none';
    atualizarSelectsDeCasas();
    renderizarAvisoCriacao();
    renderizarTiposNovaCasa();
    abrirModal('modal-criar');
    mudarAbaCriar(posicao ? 'casa' : aba);
}

function mudarAbaCriar(aba) {
    abaCriar = aba;
    document.querySelectorAll('.abas-criar .aba').forEach(b => b.classList.toggle('ativa', b.dataset.aba === aba));
    document.querySelectorAll('.form-criar').forEach(f => f.style.display = f.dataset.aba === aba ? 'block' : 'none');
    const primeiro = document.querySelector(`.form-criar[data-aba="${aba}"] input, .form-criar[data-aba="${aba}"] textarea`);
    if (primeiro) setTimeout(() => primeiro.focus(), 30);
}

function renderizarTiposNovaCasa() {
    $('casa-tipos').innerHTML = Object.entries(TIPOS_CASA).filter(([k]) => k !== 'loja')
        .map(([k, t]) => `<button type="button" class="chip-tipo ${tipoNovaCasa === k ? 'ativo' : ''}" style="--cor:${t.cor}" onclick="tipoNovaCasa='${k}'; renderizarTiposNovaCasa();">${t.icone} ${t.nome}</button>`).join('');
}

function renderizarAvisoCriacao() {
    const j = jogadorDaVez(); const div = $('aviso-criacao'); if (!j) return;
    div.innerHTML = estadoTurno.criou
        ? `⚠️ <strong>${esc(j.nome)}</strong> já criou algo neste turno.`
        : `${avatar(j, 'sm')} Criando para <strong>${esc(j.nome)}</strong> — conta como a ação obrigatória do turno.`;
    div.className = 'aviso-criacao' + (estadoTurno.criou ? ' ja-criou' : '');
}

async function criarNovoStatus() {
    const nome = $('novo-status-nome').value.trim(), valorInicial = parseInt($('novo-status-valor').value) || 0;
    if (!nome) { toast("Preencha o nome do status.", 'erro'); return; }
    if (statusGlobais.includes(nome)) { toast("Esse status já existe.", 'erro'); return; }
    if (!(await podeCriar())) return;
    statusGlobais.push(nome); jogadores.forEach(j => j.stats[nome] = valorInicial);
    registrarCriacao(`o status "${nome}"`);
    $('novo-status-nome').value = ''; $('novo-status-valor').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

async function criarRegra() {
    const i = $('regra-texto'); if (i.value.trim() === '') { toast("A regra não pode ser vazia.", 'erro'); return; }
    if (!(await podeCriar())) return;
    regrasAtivas.push(i.value.trim());
    registrarCriacao(`a regra ${regrasAtivas.length}`);
    anunciar(`📜 Nova regra!`, esc(i.value.trim()), 'rodada', 3000);
    i.value = ''; fecharModal('modal-criar'); mudarAba('regras'); atualizarTudo();
}

async function criarItem() {
    const n = $('item-nome').value.trim(), e = $('item-efeito').value.trim(), pStr = $('item-preco').value.trim();
    if (!n) { toast("Dê um nome para o item!", 'erro'); return; }
    if (!(await podeCriar())) return;
    itensCriados.push({ nome: n, efeito: e || "Nenhum", preco: Math.max(0, parseInt(pStr) || 0) });
    registrarCriacao(`o item "${n}"`);
    $('item-nome').value = ''; $('item-efeito').value = ''; $('item-preco').value = '';
    fecharModal('modal-criar'); mudarAba('loja'); atualizarTudo();
}

async function criarCasa() {
    const nome = $('casa-nome').value.trim(), descricao = $('casa-efeito-master').value.trim(), icone = $('casa-icone').value.trim();
    if (!nome) { toast("Dê um nome para a casa!", 'erro'); return; }
    if (dadosCasas[nome]) { toast("Esta casa já existe!", 'erro'); return; }
    const con1 = $('casa-conexao1').value, con2 = $('casa-conexao2').value;
    const pos = posicaoNovaCasa;
    if (!(await podeCriar())) return;

    dadosCasas[nome] = { id: nome, conexoes: [], descricao: descricao || "", cooldowns: [], tipo: tipoNovaCasa, icone: icone || undefined };
    let x, y;
    if (pos) { x = pos.x; y = pos.y; }
    else if (con1 && mapaNetwork) {
        const p = mapaNetwork.getPositions([con1])[con1] || { x: 0, y: 0 };
        const ang = Math.random() * Math.PI * 2; x = p.x + Math.cos(ang) * 260; y = p.y + Math.sin(ang) * 200;
    }
    nodesMap.add(noDoMapa(nome, x, y, pos ? { x: true, y: true } : false));
    [con1, con2].filter((c, i, arr) => c && dadosCasas[c] && c !== nome && arr.indexOf(c) === i).forEach(c => {
        edgesMap.add({ from: c, to: nome }); dadosCasas[nome].conexoes.push(c); dadosCasas[c].conexoes.push(nome);
    });
    registrarCriacao(`a casa "${nome}"`);
    $('casa-nome').value = ''; $('casa-efeito-master').value = ''; $('casa-icone').value = ''; $('casa-conexao2').value = '';
    fecharModal('modal-criar'); atualizarTudo();
    setTimeout(() => focarNaCasa(nome), 300);
}

async function criarEvento() {
    const msg = $('evento-msg').value.trim(), turnos = parseInt($('evento-turnos').value);
    if (!msg || !turnos || turnos < 1) { toast("Preencha a mensagem e a frequência.", 'erro'); return; }
    if (!(await podeCriar())) return;
    eventos.push({ mensagem: msg, frequencia: turnos });
    registrarCriacao(`um lembrete (a cada ${turnos} rodadas)`);
    $('evento-msg').value = ''; $('evento-turnos').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

function atualizarSelectsDeCasas() {
    const opts = Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">${esc(iconeDe(dadosCasas[c]))} ${esc(c)}</option>`).join('');
    const local = jogadorDaVez() ? jogadorDaVez().local : 'Loja';
    $('casa-conexao1').innerHTML = opts; $('casa-conexao1').value = dadosCasas[local] ? local : 'Loja';
    $('casa-conexao2').innerHTML = '<option value="">— nenhuma —</option>' + opts;
}

// ==========================================
// RENDERIZAÇÃO / HUD
// ==========================================
function atualizarTudo() {
    if (jogadores.length === 0) return;
    atualizarBanner(); atualizarHUD(); atualizarTurnoUI(); atualizarMarcadoresNoMapa();
    renderizarRegrasLive(); renderizarLoja(); renderizarHistorico(); renderizarTimer();
    if (casaSelecionada) renderizarInfoCasa();
    salvarJogo();

    if (jogoAcabou) return;
    const v = vivos();
    if (jogadores.length > 1 && v.length === 1) mostrarVitoria("👑 VITÓRIA! 👑", "O único sobrevivente do tabuleiro é...", v[0].nome, "O jogo acabou. Todos os outros pereceram.", v[0].cor);
}

function atualizarBanner() {
    const j = jogadorDaVez();
    const lim = configPartida.limiteRodadas;
    $('banner-rodada').innerHTML = lim > 0 ? `${rodadaGlobal}<small> / ${lim}</small>` : `${rodadaGlobal}`;
    $('progresso-rodadas').parentElement.style.display = lim > 0 ? '' : 'none';
    $('progresso-rodadas').style.width = lim > 0 ? `${Math.min(100, rodadaGlobal / lim * 100)}%` : '0';
    $('banner-vez').innerHTML = `${avatar(j, '', 'vez')}
        <div class="tb-vez-texto"><small>Vez de</small><strong>${esc(j.nome)}</strong></div>
        <span class="chip-passo ${estadoTurno.criou ? 'ok' : ''}">${estadoTurno.criou ? '✓' : '○'} Criar</span>
        <span class="chip-passo ${estadoTurno.moveu ? 'ok' : ''}">${estadoTurno.moveu ? '✓' : '○'} Andar</span>`;

    const t = $('banner-tempestade');
    if (!configPartida.tempestade) { t.style.display = 'none'; return; }
    t.style.display = '';
    const danoAgora = danoTempestade(rodadaGlobal), danoProx = danoTempestade(rodadaGlobal + 1);
    if (danoAgora > 0) { t.textContent = `🌪️ −${danoAgora} Vida/rodada` + (danoProx > danoAgora ? ` · próx. −${danoProx}` : ''); t.className = 'pill tempestade-ativa'; }
    else { const faltam = configPartida.tempestadeInicio - rodadaGlobal; t.textContent = `🌪️ Tempestade em ${faltam} rodada${faltam > 1 ? 's' : ''}`; t.className = 'pill'; }
}

function atualizarTurnoUI() {
    const j = jogadorDaVez();
    const casa = dadosCasas[j.local];
    $('turno-cabeca').innerHTML = `${avatar(j, 'lg')}
        <div class="info"><div class="turno-rotulo">Vez de</div><div class="turno-nome">${esc(j.nome)}</div>
        <div class="turno-local">${esc(iconeDe(casa))} ${esc(j.local)}</div></div>`;

    $('checklist-turno').innerHTML = `
        <div class="passo obrigatorio ${estadoTurno.criou ? 'feito' : 'pendente'}">
            <div class="passo-num">${estadoTurno.criou ? '✓' : '1'}</div>
            <div class="passo-txt"><strong>Criar algo</strong><small>Obrigatório · casa, item, regra, status ou lembrete</small></div>
            <button class="btn ${estadoTurno.criou ? 'btn-fantasma' : 'btn-amarelo'} btn-sm" onclick="abrirCriar()">${estadoTurno.criou ? 'Outro' : '➕ Criar'}</button>
        </div>
        <div class="passo ${estadoTurno.moveu ? 'feito' : 'pendente'}">
            <div class="passo-num">${estadoTurno.moveu ? '✓' : '2'}</div>
            <div class="passo-txt"><strong>Andar 1 casa</strong><small>${estadoTurno.moveu ? `Foi para ${esc(j.local)}` : 'Opcional · escolha abaixo ou clique no mapa'}</small></div>
        </div>`;

    const div = $('opcoes-movimento');
    if (estadoTurno.moveu) div.innerHTML = '';
    else {
        const conectados = casa ? casa.conexoes : [];
        div.innerHTML = conectados.length === 0
            ? `<span class="destinos-vazio">Nenhum caminho saindo daqui — crie uma casa ligada a ${esc(j.local)}!</span>`
            : conectados.map(d => {
                const b = bloqueio(d, j), c = dadosCasas[d];
                return `<button class="destino" style="--cor:${tipoDe(c).cor}" ${b ? 'disabled title="Bloqueado"' : ''} onclick="moverJogador(${jsArg(d)})">${b ? '🔒' : esc(iconeDe(c))} ${esc(d)}${b ? ` · ${b.turnos}R` : ''}</button>`;
            }).join('');
    }

    const avisoLoja = $('aviso-loja');
    if (j.local === 'Loja') {
        avisoLoja.innerHTML = `<div class="vitrine-titulo">🛒 Vitrine da loja · 💰${j.stats['Dinheiro'] ?? '—'}</div>` + (itensCriados.length
            ? itensCriados.map((item, idx) => `<button class="btn-compra" onclick="comprarItemDaLoja(${idx})" title="${esc(item.efeito)}"><span>${esc(item.nome)}</span><span class="preco">💰${item.preco}</span></button>`).join('')
            : `<span class="destinos-vazio">Sem estoque — crie um item!</span>`);
        avisoLoja.style.display = 'flex';
    } else avisoLoja.style.display = 'none';

    const btn = $('btn-concluir');
    btn.classList.toggle('sem-criar', !estadoTurno.criou);
    btn.textContent = estadoTurno.criou ? 'Concluir vez ➜' : 'Pular vez (sem criar)';
}

function barraVida(jog) {
    const vida = jog.stats['Vida']; if (vida === undefined) return '';
    const max = Math.max(configPartida.vidaInicial, vida, 1);
    const pct = Math.max(0, Math.min(100, vida / max * 100));
    const cor = pct > 60 ? 'linear-gradient(90deg,#7fd48a,#a6e3a1)' : pct > 30 ? 'linear-gradient(90deg,#e9c46a,#f9e2af)' : 'linear-gradient(90deg,#e0607e,#f38ba8)';
    return `<div class="barra-vida"><div class="barra-vida-fill" style="width:${pct}%; background:${cor};"></div><span>❤️ ${vida} / ${max}</span></div>`;
}

function atualizarHUD() {
    const optionsCasas = `<option value="">🌀 Teleportar para...</option>` + Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    const optionsItens = `<option value="">🎁 Dar item da loja...</option>` + itensCriados.map((it, i) => `<option value="${i}">${esc(it.nome)}</option>`).join('');
    const agora = Date.now();

    let htmlLive = '', htmlMaster = '';
    jogadores.forEach((jog, index) => {
        const ativo = index === turnoAtualIndex && !jog.morto;
        const fl = flashes[index] && agora - flashes[index].ts < 900 ? flashes[index] : null;
        const outrosStats = Object.keys(jog.stats).filter(s => s !== 'Vida').map(s => `<span class="stat-chip">${s === 'Dinheiro' ? '💰' : esc(s) + ':'} ${jog.stats[s]}</span>`).join('');
        const itens = jog.inventario.map(it => `<span class="item-chip" title="${esc(it.efeito || 'Sem efeito')}">🎒 ${esc(it.nome)}</span>`).join('');

        htmlLive += `<div class="card-live ${ativo ? 'ativo' : ''} ${jog.morto ? 'morto' : ''} ${fl ? fl.tipo : ''}">
            <div class="live-topo">${avatar(jog, '', ativo ? 'vez' : '')}
                <div class="live-nome"><strong>${esc(jog.nome)}</strong><small>📍 ${esc(jog.local)}</small></div>
                ${ativo ? '<span class="tag-jogando">JOGANDO</span>' : ''}
            </div>
            ${barraVida(jog)}
            ${outrosStats || itens ? `<div class="live-extras">${outrosStats}${itens}</div>` : ''}
            ${fl ? `<span class="flutuante ${fl.tipo}">${fl.valor > 0 ? '+' : ''}${fl.valor}</span>` : ''}
        </div>`;

        const aberto = jogadoresAbertos.has(index);
        const vida = jog.stats['Vida'];
        const stats = Object.keys(jog.stats).map(s => `<div class="stat-ctrl ${s === 'Vida' && jog.stats[s] <= 0 ? 'zerado' : ''}">
            <button class="btn-stat menos" title="Shift = −5" onclick="alterarStatus(${index}, ${jsArg(s)}, -1, event)">−</button>
            <span>${s === 'Vida' ? '❤️' : s === 'Dinheiro' ? '💰' : esc(s)} ${jog.stats[s]}</span>
            <button class="btn-stat mais" title="Shift = +5" onclick="alterarStatus(${index}, ${jsArg(s)}, 1, event)">+</button></div>`).join('');
        const mochila = jog.inventario.length && !jog.morto
            ? `<div class="mochila">${jog.inventario.map((it, ii) => `<div class="mochila-item"><span title="${esc(it.efeito || '')}">🎒 ${esc(it.nome)}</span>
                <button class="btn btn-fantasma btn-sm" onclick="transferirItem(${index}, ${ii})">Passar</button>
                <button class="btn btn-sucesso btn-sm" onclick="usarItem(${index}, ${ii})">Usar</button></div>`).join('')}</div>` : '';
        let botaoMorte = '';
        if (jog.morto) botaoMorte = `<button class="btn btn-fantasma btn-bloco" onclick="reviverJogador(${index})">✨ Reviver</button>`;
        else if (vida !== undefined && vida <= 0) botaoMorte = `<button class="btn btn-perigo btn-bloco" style="animation: pulsar 1s infinite;" onclick="matarJogador(${index})">☠️ Declarar morto</button>`;
        const alertaVida = !jog.morto && vida !== undefined && vida <= 0 ? '<span title="Sem vida">⚠️</span>' : '';

        htmlMaster += `<div class="jog-linha ${ativo ? 'ativo' : ''} ${jog.morto ? 'morto' : ''} ${aberto ? 'aberto' : ''}">
            <div class="jog-cabeca" onclick="toggleJogador(${index})">
                ${avatar(jog, 'sm')}
                <div class="jog-info"><div class="jog-nome">${esc(jog.nome)} ${ativo ? '<span class="tag-vez">VEZ</span>' : ''}${jog.morto ? ' ☠️' : ''}</div><div class="jog-local">📍 ${esc(jog.local)}</div></div>
                <div class="mini-vida">${alertaVida}${vida !== undefined ? `❤️ ${vida}` : ''}</div>
                <span class="seta">▼</span>
            </div>
            <div class="jog-corpo">
                <div class="stats-grid">${stats}</div>
                ${jog.morto ? '' : `
                <div class="acoes-linha"><select id="select-item-${index}">${optionsItens}</select><button class="btn btn-sucesso" onclick="darItem(${index})">Dar</button></div>
                <div class="acoes-linha"><select id="teleport-${index}">${optionsCasas}</select><button class="btn btn-info" onclick="teleportarJogador(${index})">Mover</button></div>`}
                ${mochila}${botaoMorte}
            </div>
        </div>`;
    });
    $('jogadores-lista-live').innerHTML = htmlLive;
    $('controles-master-jogadores').innerHTML = htmlMaster;
}

function mudarAba(aba) {
    abaLive = aba;
    ['regras', 'loja', 'historico'].forEach(a => {
        $(`aba-btn-${a}`).classList.toggle('ativa', a === aba);
        $({ regras: 'regras-lista', loja: 'itens-lista', historico: 'historico-lista' }[a]).style.display = a === aba ? 'flex' : 'none';
    });
}

function renderizarRegrasLive() {
    let html = regrasAtivas.map((r, i) => `<div class="regra-card"><span class="num">${i + 1}.</span>${esc(r)}</div>`).join('');
    const c = configPartida, ritmo = [];
    if (c.tempestade) ritmo.push(`🌪️ Tempestade a partir da rodada ${c.tempestadeInicio}: todos perdem Vida, +1 de dano a cada ${c.tempestadeAumento} rodada(s).`);
    if (c.limiteRodadas > 0) ritmo.push(`🏁 Fim na rodada ${c.limiteRodadas}: vence quem tiver mais Vida.`);
    if (c.tempoTurno > 0) ritmo.push(`⏱️ ${c.tempoTurno}s por vez${c.autoPassar ? ' (acabou, perdeu a vez)' : ''}.`);
    if (ritmo.length) html += `<div class="regra-card ritmo"><span class="num">⚡ Ritmo</span><br>${ritmo.map(esc).join('<br>')}</div>`;
    $('regras-lista').innerHTML = html;
    $('aba-btn-regras').innerHTML = `📜 Regras<span class="contador">${regrasAtivas.length}</span>`;
}

function renderizarLoja() {
    $('itens-lista').innerHTML = itensCriados.length === 0
        ? `<div class="vazio">A loja está vazia.</div>`
        : itensCriados.map(item => `<div class="item-loja-card"><div class="topo"><span>${esc(item.nome)}</span><span class="preco">💰${item.preco}</span></div><small>${esc(item.efeito || "Nenhum")}</small></div>`).join('');
    $('aba-btn-loja').innerHTML = `🛒 Loja<span class="contador">${itensCriados.length}</span>`;
}

function renderizarHistorico() {
    $('historico-lista').innerHTML = historico.length
        ? historico.slice(0, 30).map(h => `<div class="historico-item"><span class="hist-rodada">R${h.rodada}</span><span>${esc(h.texto)}</span></div>`).join('')
        : `<div class="vazio">Nada ainda.</div>`;
}

// ==========================================
// EDITOR EM TEMPO REAL
// ==========================================
function renderizarEditor() {
    const linha = (rotulo, botoes) => `<div class="item-edicao"><span>${rotulo}</span><div>${botoes}</div></div>`;
    const bEdit = (t, id) => `<button class="btn btn-fantasma btn-edicao" onclick="editarTexto(${jsArg(t)}, ${jsArg(id)})">✏️</button>`;
    const bDel = (t, id) => `<button class="btn btn-perigo btn-edicao" onclick="excluir(${jsArg(t)}, ${jsArg(id)})">🗑️</button>`;
    const vazio = '<div class="vazio">Nada aqui.</div>';

    const regras = regrasAtivas.map((r, i) => linha(`${i + 1}. ${esc(r)}`, bEdit('regra', i) + bDel('regra', i))).join('');
    const itens = itensCriados.map((it, i) => linha(`${esc(it.nome)} <small>💰${it.preco}</small>`, bEdit('item', i) + bDel('item', i))).join('');
    const casas = Object.keys(dadosCasas).map(c => linha(`${esc(iconeDe(dadosCasas[c]))} ${esc(c)}`, bEdit('casa', c) + (c === 'Loja' ? '' : bDel('casa', c)))).join('');
    const evs = eventos.map((ev, i) => linha(`${esc(ev.mensagem)} <small>(a cada ${ev.frequencia})</small>`, bDel('evento', i))).join('');
    const stats = statusGlobais.map(s => linha(esc(s), (s === 'Vida' ? '' : bDel('status', s)))).join('');

    $('listas-edicao').innerHTML =
        `<div class="caixa-interna"><h4>📜 Regras</h4>${regras || vazio}</div>` +
        `<div class="caixa-interna"><h4>🛒 Itens da loja</h4>${itens || vazio}</div>` +
        `<div class="caixa-interna"><h4>🏠 Casas</h4>${casas}</div>` +
        `<div class="caixa-interna"><h4>⏰ Lembretes</h4>${evs || vazio}</div>` +
        `<div class="caixa-interna"><h4>📊 Status</h4>${stats}</div>`;
}

async function editarTexto(tipo, id) {
    if (tipo === 'regra') {
        const novo = await mostrarPrompt("Editar regra:", regrasAtivas[id]); if (novo) regrasAtivas[id] = novo;
    } else if (tipo === 'item') {
        const novoNome = await mostrarPrompt("Nome do item:", itensCriados[id].nome); if (novoNome) itensCriados[id].nome = novoNome;
        const novoEf = await mostrarPrompt("Efeito do item:", itensCriados[id].efeito); if (novoEf !== null) itensCriados[id].efeito = novoEf || "Nenhum";
        const novoPreco = await mostrarPrompt("Preço do item:", itensCriados[id].preco); if (novoPreco !== null && !isNaN(parseInt(novoPreco))) itensCriados[id].preco = Math.max(0, parseInt(novoPreco));
    } else if (tipo === 'casa') {
        const novaDesc = await mostrarPrompt(`Descrição/efeito da casa "${id}":`, dadosCasas[id].descricao); if (novaDesc !== null) dadosCasas[id].descricao = novaDesc;
    }
    atualizarTudo(); if (modalAberto('modal-editar')) renderizarEditor();
}

async function excluir(tipo, id) {
    const msg = tipo === 'casa' ? `Destruir a casa "${id}"? Quem estiver nela volta para a Loja.` : "Tem certeza que quer excluir?";
    if (!(await mostrarConfirmacao(msg))) return;
    if (tipo === 'regra') regrasAtivas.splice(id, 1);
    else if (tipo === 'item') itensCriados.splice(id, 1);
    else if (tipo === 'evento') eventos.splice(id, 1);
    else if (tipo === 'status') { statusGlobais = statusGlobais.filter(s => s !== id); jogadores.forEach(j => delete j.stats[id]); }
    else if (tipo === 'casa' && id !== 'Loja' && dadosCasas[id]) {
        dadosCasas[id].conexoes.forEach(c => { if (dadosCasas[c]) dadosCasas[c].conexoes = dadosCasas[c].conexoes.filter(x => x !== id); });
        delete dadosCasas[id];
        edgesMap.remove(edgesMap.get({ filter: e => e.from === id || e.to === id }).map(e => e.id));
        nodesMap.remove(id);
        jogadores.forEach(j => { if (j.local === id) j.local = 'Loja'; });
        addHistorico(`💥 A casa ${id} foi destruída! Quem estava lá voltou para a Loja.`);
        anunciar(`💥 ${id} foi destruída!`, 'Quem estava lá voltou para a Loja.', 'perigo', 2200);
        if (casaSelecionada === id) fecharInfoCasa();
    }
    atualizarTudo(); if (modalAberto('modal-editar')) renderizarEditor();
}
