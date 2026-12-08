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

function novaLoja() { return { "Loja": { id: "Loja", conexoes: [], descricao: "Mercado e Ponto Inicial", cooldowns: [] } }; }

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
    if (historico.length > 40) historico.length = 40;
}

// ==========================================
// SAVE / LOAD
// ==========================================
window.onload = () => {
    if (localStorage.getItem('rpgTwitchSave')) $('btn-continuar-jogo').style.display = 'block';
    try { sorteiosSalvos = JSON.parse(localStorage.getItem('rpgTwitchMacros')) || []; } catch (e) { sorteiosSalvos = []; }
    aplicarPreset('normal');
    $('prompt-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') fecharPrompt($('prompt-input').value);
        if (e.key === 'Escape') fecharPrompt(null);
    });
    $('simulador-nick').addEventListener('keydown', e => { if (e.key === 'Enter') simularJoin(); });
};

function salvarJogo() {
    if (!nodesMap || !mapaNetwork) return;
    const pos = mapaNetwork.getPositions();
    const nodesArr = nodesMap.get().map(n => { if (pos[n.id]) { n.x = pos[n.id].x; n.y = pos[n.id].y; } return n; });
    const saveObj = {
        versao: 2, configPartida, jogadores, turnoAtualIndex, statusGlobais, itensCriados, regrasAtivas, dadosCasas,
        rodadaGlobal, eventos, historico, estadoTurno, canalTwitch, nodes: nodesArr, edges: edgesMap.get()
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
    Object.values(dadosCasas).forEach(c => { if (!c.cooldowns) c.cooldowns = []; if (!c.conexoes) c.conexoes = []; });
    jogadores.forEach(j => { if (!j.inventario) j.inventario = []; if (!j.stats) j.stats = {}; });

    mudarTela('container-jogo');
    criarMapa(data.nodes || [], data.edges || []);
    limparChatDoTurno();
    reiniciarTimer();
    if (canalTwitch) conectarTwitchNativo(); else setStatusTwitch('off');
    atualizarTudo(); focarNaCasa(jogadorDaVez().local);
}

// ==========================================
// MODAIS GENÉRICOS (alerta / confirmação / prompt)
// ==========================================
let resolveAlerta, resolveConfirmacao, resolvePrompt;
function mostrarAlerta(msg) { $('alerta-msg').innerText = msg; $('modal-alerta').style.display = 'flex'; return new Promise(r => resolveAlerta = r); }
function fecharAlerta() { $('modal-alerta').style.display = 'none'; if (resolveAlerta) resolveAlerta(); }
function mostrarConfirmacao(msg) { $('confirm-msg').innerText = msg; $('modal-confirmacao').style.display = 'flex'; return new Promise(r => resolveConfirmacao = r); }
function fecharConfirmacao(resultado) { $('modal-confirmacao').style.display = 'none'; if (resolveConfirmacao) resolveConfirmacao(resultado); }
function mostrarPrompt(titulo, valorPadrao = '') { $('prompt-titulo').innerText = titulo; $('prompt-input').value = valorPadrao; $('modal-prompt').style.display = 'flex'; $('prompt-input').focus(); return new Promise(r => resolvePrompt = r); }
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
    if (id === 'modal-criar') { atualizarSelectsDeCasas(); renderizarAvisoCriacao(); }
}
function fecharModal(id) { $(id).style.display = 'none'; }
function abrirModalChat() { abrirModal('modal-chat'); mensagensNaoLidas = 0; $('notificacao-chat').style.display = 'none'; $('chat-jogador-atual').scrollTop = $('chat-jogador-atual').scrollHeight; }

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
        conectando: ["⏳ Conectando ao servidor da Twitch...", "yellow"],
        ok: [`✅ Conectado à Twitch: ${canalTwitch} (Digitem !join)`, "var(--success)"],
        caiu: ["❌ Conexão caiu. Tentando reconectar...", "var(--accent)"],
        erro: ["❌ Erro de conexão com a Twitch.", "var(--accent)"],
        off: ["⚠️ Twitch não conectada. Use o botão Add manual.", "var(--accent)"]
    };
    const [txt, cor] = mapa[estado] || mapa.off;
    s.innerText = txt; s.style.color = cor;
    if (dot) { dot.className = 'twitch-dot ' + estado; dot.title = txt; }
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

    // Prévia da última mensagem no painel do Mestre
    $('ultima-msg-chat').textContent = `💬 ${texto}`; $('ultima-msg-chat').style.display = 'block';

    if (!modalAberto('modal-chat')) { mensagensNaoLidas++; $('notificacao-chat').innerText = mensagensNaoLidas; $('notificacao-chat').style.display = 'block'; }
}

function adicionarJogadorGlobal(nick) {
    nick = String(nick).trim().slice(0, 25);
    if (!aceitandoJoins || !nick) return;
    if (jogadores.length >= configPartida.maxJogadores) return;
    if (jogadores.some(j => j.nome.toLowerCase() === nick.toLowerCase())) return;
    const novo = { id: jogadores.length, nome: nick, local: "Loja", inventario: [], stats: {}, morto: false };
    statusGlobais.forEach(s => novo.stats[s] = s === 'Vida' ? configPartida.vidaInicial : s === 'Dinheiro' ? configPartida.dinheiroInicial : 10);
    jogadores.push(novo); atualizarLobby();
}

function simularJoin() { const nick = $('simulador-nick').value.trim(); if (nick) { adicionarJogadorGlobal(nick); $('simulador-nick').value = ''; } }
function adicionarStreamer() { adicionarJogadorGlobal("Arthur"); }
function removerDoLobby(i) { jogadores.splice(i, 1); atualizarLobby(); }

function atualizarLobby() {
    const lista = $('lista-lobby'), btn = $('btn-comecar-jogo');
    lista.innerHTML = jogadores.map((j, i) => `<li><span>🎮 ${esc(j.nome)} entrou!</span><button class="btn-remover" title="Remover" onclick="removerDoLobby(${i})">✖</button></li>`).join('');
    $('contador-jogadores').innerText = `Jogadores: ${jogadores.length} / ${configPartida.maxJogadores}`;
    if (jogadores.length >= 2) {
        const cheia = jogadores.length === configPartida.maxJogadores;
        btn.disabled = false; btn.innerText = cheia ? "Sala Cheia - Sortear Ordem!" : "Sortear Ordem e Começar";
        btn.style.backgroundColor = cheia ? "var(--success)" : "var(--primary)";
    } else { btn.disabled = true; btn.innerText = "Começar Jogo (mín. 2 jogadores)"; }
}

function sortearOrdem() {
    aceitandoJoins = false; mudarTela('tela-sorteio');
    const roleta = $('roleta-nomes'), listaFinal = $('ordem-final-lista');
    const embaralhados = [...jogadores]; let tempo = 0;
    roleta.style.display = 'block'; listaFinal.style.display = 'none'; $('titulo-sorteio').innerText = "Sorteando a Ordem...";
    const intervalo = setInterval(() => {
        roleta.innerText = embaralhados[Math.floor(Math.random() * embaralhados.length)].nome; tempo += 100;
        if (tempo < 3000) return;
        clearInterval(intervalo); roleta.style.display = 'none';
        for (let i = embaralhados.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [embaralhados[i], embaralhados[j]] = [embaralhados[j], embaralhados[i]]; }
        jogadores = embaralhados; jogadores.forEach((j, i) => j.id = i);
        $('titulo-sorteio').innerText = "Ordem Definida!";
        listaFinal.innerHTML = jogadores.map((j, i) => `<li><strong>${i + 1}º</strong> - ${esc(j.nome)}</li>`).join('');
        listaFinal.style.display = 'block';
        setTimeout(() => { iniciarJogoDeFato(); abrirModal('modal-boas-vindas'); }, 4000);
    }, 100);
}

function iniciarJogoDeFato() {
    mudarTela('container-jogo'); turnoAtualIndex = 0; jogoAcabou = false;
    renderizarBoasVindas();
    setTimeout(() => {
        criarMapa([{ id: "Loja", label: "LOJA", shape: "box", color: "#a6e3a1", font: { color: "#111", size: 14, bold: true }, margin: 10 }], []);
        addHistorico("A partida começou!");
        iniciarTurno(); atualizarTudo();
        setTimeout(() => focarNaCasa(jogadorDaVez().local), 500);
    }, 200);
}

function renderizarBoasVindas() {
    const c = configPartida, extras = [];
    if (c.tempoTurno > 0) extras.push(`⏱️ Cada vez dura <strong>${c.tempoTurno}s</strong>${c.autoPassar ? ' — acabou o tempo, perdeu a vez!' : ''}`);
    if (c.tempestade) extras.push(`🌪️ A partir da rodada <strong>${c.tempestadeInicio}</strong> a Tempestade tira Vida de todo mundo, e piora com o tempo.`);
    if (c.limiteRodadas > 0) extras.push(`🏁 Na rodada <strong>${c.limiteRodadas}</strong> o jogo acaba: vence quem tiver mais Vida.`);
    $('boas-vindas-ritmo').innerHTML = extras.length ? `<h4 style="color: var(--accent);">⚡ Ritmo da partida:</h4><p>${extras.join('<br>')}</p>` : '';
}

function voltarAoMenu() {
    fecharModal('modal-vitoria'); localStorage.removeItem('rpgTwitchSave'); window.location.reload();
}

// ==========================================
// MAPA (vis-network)
// ==========================================
function criarMapa(nodes, edges) {
    nodesMap = new vis.DataSet(nodes); edgesMap = new vis.DataSet(edges);
    const options = {
        nodes: { borderWidth: 2, shadow: true, shape: 'box', widthConstraint: { maximum: 220 }, font: { multi: false } },
        edges: { width: 3, color: '#cdd6f4', length: 150, smooth: false },
        physics: { enabled: true, barnesHut: { gravitationalConstant: -2000, springConstant: 0.04, springLength: 150 } }
    };
    mapaNetwork = new vis.Network($('tabuleiro-visual'), { nodes: nodesMap, edges: edgesMap }, options);
    mapaNetwork.on("dragStart", p => { if (p.nodes.length > 0) nodesMap.update({ id: p.nodes[0], fixed: false }); });
    mapaNetwork.on("dragEnd", p => { if (p.nodes.length > 0) { nodesMap.update({ id: p.nodes[0], fixed: { x: true, y: true } }); salvarJogo(); } });
}
function focarNaCasa(nodeId) { if (mapaNetwork && nodeId) mapaNetwork.focus(nodeId, { scale: 1.0, animation: { duration: 1000, easingFunction: 'easeInOutQuad' } }); }
function centralizarMapa() { if (mapaNetwork) mapaNetwork.fit({ animation: { duration: 800 } }); }

function atualizarMarcadoresNoMapa() {
    if (!nodesMap) return;
    const atual = jogadorDaVez();
    const atualizacoes = Object.keys(dadosCasas).map(nomeCasa => {
        const casa = dadosCasas[nomeCasa];
        let label = nomeCasa === 'Loja' ? 'LOJA' : nomeCasa;
        if (casa.descricao) label += `\n(${casa.descricao})`;
        if (casa.cooldowns.length > 0) label += `\n🔒 Bloqueio (${casa.cooldowns.map(c => `${c.alvo}: ${c.turnos}R`).join(', ')})`;
        const aqui = jogadores.filter(j => j.local === nomeCasa && !j.morto).map(j => j === atual ? `▶ ${j.nome}` : j.nome);
        label += aqui.length ? `\n\n[ ${aqui.join(' | ')} ]` : `\n\n[ Vazia ]`;
        const temJogadorDaVez = atual && !atual.morto && atual.local === nomeCasa;
        return { id: nomeCasa, label, borderWidth: temJogadorDaVez ? 5 : 2, color: { border: temJogadorDaVez ? '#f9e2af' : '#555', background: nomeCasa === 'Loja' ? '#a6e3a1' : '#cba6f7' } };
    });
    nodesMap.update(atualizacoes);
}

// ==========================================
// TURNOS, CRONÔMETRO E TEMPESTADE
// ==========================================
function iniciarTurno() {
    estadoTurno = { criou: false, moveu: false };
    $('ultima-msg-chat').style.display = 'none';
    limparChatDoTurno();
    reiniciarTimer();
}

function limparChatDoTurno() {
    const j = jogadorDaVez(); if (!j) return;
    $('chat-subtitulo').innerText = `Lendo chat de: ${j.nome}`;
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

    if (rodadaVirou && novaRodada()) return; // jogo acabou pelo limite

    iniciarTurno();
    atualizarTudo(); focarNaCasa(jogadorDaVez().local);
}

// Retorna true se o jogo terminou.
function novaRodada() {
    rodadaGlobal++;
    const msgs = [];

    if (configPartida.limiteRodadas > 0 && rodadaGlobal > configPartida.limiteRodadas) { finalizarPorLimite(); return true; }

    eventos.forEach(e => { if (rodadaGlobal % e.frequencia === 0) msgs.push(`⏰ ${e.mensagem}`); });

    Object.values(dadosCasas).forEach(casa => {
        casa.cooldowns.forEach(c => c.turnos--);
        casa.cooldowns = casa.cooldowns.filter(c => c.turnos > 0);
    });

    const dano = danoTempestade(rodadaGlobal);
    if (dano > 0 && statusGlobais.includes('Vida')) {
        vivos().forEach(j => j.stats['Vida'] -= dano);
        msgs.push(`🌪️ TEMPESTADE! Todos os vivos perderam ${dano} de Vida.`);
        addHistorico(`🌪️ Tempestade: todos perderam ${dano} de Vida.`);
    } else if (configPartida.tempestade && rodadaGlobal === configPartida.tempestadeInicio - 1) {
        msgs.push(`🌪️ A Tempestade chega na PRÓXIMA rodada!`);
    }

    const semVida = vivos().filter(j => j.stats['Vida'] !== undefined && j.stats['Vida'] <= 0);
    if (semVida.length > 0 && semVida.length === vivos().length && vivos().length > 1) {
        finalizarPorPontos("🌪️ A Tempestade derrubou todo mundo! Quem resistiu mais foi...", `Todos caíram juntos na rodada ${rodadaGlobal}.`);
        return true;
    }
    if (semVida.length) msgs.push(`☠️ Sem vida: ${semVida.map(j => j.nome).join(', ')}. O Mestre decide se morrem (um item pode salvar!).`);

    if (configPartida.limiteRodadas > 0 && rodadaGlobal === configPartida.limiteRodadas) msgs.push(`🏁 ÚLTIMA RODADA! No fim dela vence quem tiver mais Vida.`);

    if (msgs.length) { bip(520, 0.3); mostrarAlerta(`RODADA ${rodadaGlobal}\n\n` + msgs.join('\n')); }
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
        mostrarVitoria("🤝 EMPATE! 🤝", sub, empatados.map(j => j.nome).join(' & '), `${rodape} Mesma Vida e mesmo Dinheiro: o chat decide o desempate!`);
    } else {
        mostrarVitoria("👑 VITÓRIA! 👑", sub, top.nome, `${rodape} Terminou com ${top.stats['Vida'] ?? 0} de Vida.`);
    }
}

function mostrarVitoria(titulo, sub, nome, rodape) {
    jogoAcabou = true; pararTimer();
    $('vitoria-titulo').innerText = titulo; $('vitoria-sub').innerText = sub;
    $('vencedor-nome').innerText = nome; $('vitoria-rodape').innerText = rodape;
    $('modal-vitoria').style.display = 'flex';
    bip(660, 0.2); setTimeout(() => bip(880, 0.4), 200);
}

// ---- Cronômetro ----
function reiniciarTimer() {
    pararTimer();
    timer.restante = configPartida.tempoTurno; timer.pausado = false; timer.esgotado = false;
    if (configPartida.tempoTurno > 0 && !jogoAcabou) timer.id = setInterval(tickTimer, 1000);
    renderizarTimer();
}
function pararTimer() { if (timer.id) clearInterval(timer.id); timer.id = null; }
function pausarTimer() { if (configPartida.tempoTurno <= 0) return; timer.pausado = !timer.pausado; renderizarTimer(); }
function adicionarTempo(seg) { if (configPartida.tempoTurno <= 0) return; timer.restante += seg; timer.esgotado = false; renderizarTimer(); }

function tickTimer() {
    if (timer.pausado || jogoAcabou) return;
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
        if (['modal-criar', 'modal-editar', 'modal-sorteio', 'modal-cooldown', 'modal-prompt'].some(modalAberto)) { renderizarTimer(); return; }
        const j = jogadorDaVez();
        addHistorico(estadoTurno.criou ? `⏰ Tempo de ${j.nome} acabou.` : `⏰ ${j.nome} perdeu a vez (tempo esgotado).`);
        passarTurno(true);
        return;
    }
    renderizarTimer();
}

function renderizarTimer() {
    const elB = $('banner-timer'), elM = $('timer-master');
    if (configPartida.tempoTurno <= 0) { elB.style.display = 'none'; $('controles-timer').style.display = 'none'; return; }
    elB.style.display = ''; $('controles-timer').style.display = 'flex';
    const m = Math.floor(timer.restante / 60), s = String(timer.restante % 60).padStart(2, '0');
    const txt = timer.esgotado ? '⏰ TEMPO ESGOTADO!' : `⏱️ ${m}:${s}${timer.pausado ? ' ⏸' : ''}`;
    const classe = timer.esgotado ? 'timer esgotado' : timer.restante <= 10 ? 'timer alerta' : 'timer';
    elB.textContent = txt; elB.className = classe;
    elM.textContent = txt; elM.className = classe;
    $('btn-pausar').textContent = timer.pausado ? '▶️ Continuar' : '⏸ Pausar';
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
    if (configPartida.tempoTurno > 0 && !timer.esgotado && timer.restante > SEGUNDOS_PARA_ANDAR) timer.restante = SEGUNDOS_PARA_ANDAR;
    renderizarTimer();
}

async function moverJogador(destino) {
    if (estadoTurno.moveu) { await mostrarAlerta("Este jogador já andou neste turno. (Use 'Mover' no painel do jogador para teleportes de eventos.)"); return; }
    const j = jogadorDaVez();
    j.local = destino; estadoTurno.moveu = true;
    addHistorico(`${j.nome} andou para ${destino}.`);
    atualizarTudo(); focarNaCasa(destino);
}

function teleportarJogador(index) {
    const select = $(`teleport-${index}`); if (!select.value) return;
    jogadores[index].local = select.value;
    addHistorico(`🌀 ${jogadores[index].nome} foi movido para ${select.value}.`);
    atualizarTudo(); if (index === turnoAtualIndex) focarNaCasa(select.value);
}

async function matarJogador(index) {
    const sim = await mostrarConfirmacao(`Tem certeza que o jogador ${jogadores[index].nome} MORREU?`);
    if (!sim) return;
    jogadores[index].morto = true;
    addHistorico(`☠️ ${jogadores[index].nome} morreu.`);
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

function alterarStatus(index, atr, val) {
    if (jogadores[index].morto) return;
    jogadores[index].stats[atr] += val;
    atualizarHUD(); salvarJogo();
}

async function comprarItemDaLoja(itemIndex) {
    const jogador = jogadorDaVez(), item = itensCriados[itemIndex]; if (!item) return;
    if (jogador.stats["Dinheiro"] !== undefined) {
        if (jogador.stats["Dinheiro"] < item.preco) { await mostrarAlerta(`Dinheiro insuficiente! Custa 💰${item.preco}.`); return; }
        jogador.stats["Dinheiro"] -= item.preco;
    }
    jogador.inventario.push({ ...item }); itensCriados.splice(itemIndex, 1);
    addHistorico(`🛒 ${jogador.nome} comprou ${item.nome}.`);
    atualizarTudo();
}

function usarItem(jogadorIndex, itemIndex) {
    const item = jogadores[jogadorIndex].inventario[itemIndex]; if (!item) return;
    jogadores[jogadorIndex].inventario.splice(itemIndex, 1);
    addHistorico(`✨ ${jogadores[jogadorIndex].nome} usou ${item.nome || item}.`);
    atualizarTudo();
}

async function transferirItem(deIndex, itemIndex) {
    const itemObj = jogadores[deIndex].inventario[itemIndex];
    const lista = jogadores.map((j, i) => `${i + 1}-${j.nome}`).join(', ');
    const resposta = await mostrarPrompt(`Transferir '${itemObj.nome}' para qual número? (${lista})`);
    if (!resposta) return;
    const para = parseInt(resposta) - 1;
    if (isNaN(para) || para < 0 || para >= jogadores.length) { await mostrarAlerta("Número de jogador inválido."); return; }
    if (para === deIndex) { await mostrarAlerta("Não pode transferir para si mesmo."); return; }
    if (jogadores[para].morto) { await mostrarAlerta("Este jogador está morto."); return; }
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
// COOLDOWN DAS CASAS
// ==========================================
function abrirModalCooldown() {
    $('cooldown-casa').innerHTML = Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('cooldown-jogador').innerHTML = '<option value="Todos">Todos os Jogadores</option>' + jogadores.map(j => `<option value="${esc(j.nome)}">${esc(j.nome)}</option>`).join('');
    abrirModal('modal-cooldown');
}

function aplicarCooldown() {
    const casa = $('cooldown-casa').value, alvo = $('cooldown-jogador').value, turnos = parseInt($('cooldown-turnos').value);
    if (!casa || !dadosCasas[casa] || isNaN(turnos) || turnos < 1) return;
    dadosCasas[casa].cooldowns = dadosCasas[casa].cooldowns.filter(c => c.alvo !== alvo);
    dadosCasas[casa].cooldowns.push({ alvo, turnos });
    addHistorico(`🔒 ${casa} bloqueada para ${alvo} por ${turnos} rodada(s).`);
    fecharModal('modal-cooldown'); atualizarTudo();
}

// ==========================================
// SORTEADOR
// ==========================================
function salvarSorteioAtual() {
    const input = $('input-sorteio-custom').value.trim();
    if (!input) { mostrarAlerta("Digite algo na caixa de texto para salvar!"); return; }
    if (sorteiosSalvos.includes(input)) { mostrarAlerta("Este sorteio já está salvo na lista."); return; }
    sorteiosSalvos.push(input); localStorage.setItem('rpgTwitchMacros', JSON.stringify(sorteiosSalvos)); renderizarSorteiosSalvos();
}

function renderizarSorteiosSalvos() {
    const container = $('lista-sorteios-salvos');
    if (sorteiosSalvos.length === 0) { container.innerHTML = '<em style="color: #666; font-size: 0.85em;">Nenhum sorteio salvo.</em>'; return; }
    container.innerHTML = sorteiosSalvos.map((s, i) => `<div class="sorteio-salvo"><button class="btn-sorteio-salvo" onclick="rodarSorteioSalvo(${i})">▶️ ${esc(s)}</button><button class="btn-padrao" style="background-color: var(--accent); color: #111; margin: 0; padding: 5px 10px; width: auto;" onclick="excluirSorteioSalvo(${i})">🗑️</button></div>`).join('');
}
function rodarSorteioSalvo(i) { $('input-sorteio-custom').value = sorteiosSalvos[i]; sortear('custom'); }
function excluirSorteioSalvo(i) { sorteiosSalvos.splice(i, 1); localStorage.setItem('rpgTwitchMacros', JSON.stringify(sorteiosSalvos)); renderizarSorteiosSalvos(); }

let roletaGirando = false;
function animarRoleta(opcoes, emoji) {
    if (!opcoes || opcoes.length === 0 || roletaGirando) return;
    roletaGirando = true;
    const divRes = $('resultado-sorteio'); let tempo = 0;
    divRes.innerHTML = `<em>Girando...</em>`;
    $('input-sorteio-custom').disabled = true;
    const intervalo = setInterval(() => {
        const escolha = opcoes[Math.floor(Math.random() * opcoes.length)];
        divRes.innerHTML = `${emoji} <strong>${esc(escolha)}</strong>`; tempo += 100;
        if (tempo >= 2000) {
            clearInterval(intervalo); roletaGirando = false;
            divRes.innerHTML = `${emoji} <strong style="color: var(--success); font-size: 1.1em;">${esc(escolha)}</strong>`;
            $('input-sorteio-custom').disabled = false; bip(780, 0.2);
        }
    }, 100);
}

function sortear(tipo) {
    if (tipo === 'casa') animarRoleta(Object.keys(dadosCasas), '🏠');
    else if (tipo === 'item') { if (itensCriados.length === 0) { mostrarAlerta("A loja está vazia."); return; } animarRoleta(itensCriados.map(i => i.nome), '📦'); }
    else if (tipo === 'jogador') animarRoleta(vivos().map(j => j.nome), '🎮');
    else if (tipo === 'custom') {
        const texto = $('input-sorteio-custom').value; if (texto.trim() === '') return;
        let final = [];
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
function renderizarAvisoCriacao() {
    const j = jogadorDaVez(); const div = $('aviso-criacao'); if (!j) return;
    div.innerHTML = estadoTurno.criou
        ? `⚠️ <strong>${esc(j.nome)}</strong> já criou algo neste turno.`
        : `Criando para <strong>${esc(j.nome)}</strong> — conta como a ação obrigatória do turno.`;
    div.className = 'aviso-criacao' + (estadoTurno.criou ? ' ja-criou' : '');
}

async function criarNovoStatus() {
    const nome = $('novo-status-nome').value.trim(), valorInicial = parseInt($('novo-status-valor').value) || 0;
    if (!nome) { mostrarAlerta("Preencha o nome do status."); return; }
    if (statusGlobais.includes(nome)) { mostrarAlerta("Esse status já existe."); return; }
    if (!(await podeCriar())) return;
    statusGlobais.push(nome); jogadores.forEach(j => j.stats[nome] = valorInicial);
    registrarCriacao(`o status "${nome}"`);
    $('novo-status-nome').value = ''; $('novo-status-valor').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

async function criarRegra() {
    const i = $('regra-texto'); if (i.value.trim() === '') { mostrarAlerta("A regra não pode ser vazia."); return; }
    if (!(await podeCriar())) return;
    regrasAtivas.push(i.value.trim());
    registrarCriacao(`a regra ${regrasAtivas.length}`);
    i.value = ''; fecharModal('modal-criar'); atualizarTudo();
}

async function criarItem() {
    const n = $('item-nome').value.trim(), e = $('item-efeito').value.trim(), pStr = $('item-preco').value.trim();
    if (!n) { mostrarAlerta("Dê um nome para o item!"); return; }
    if (!(await podeCriar())) return;
    itensCriados.push({ nome: n, efeito: e || "Nenhum", preco: Math.max(0, parseInt(pStr) || 0) });
    registrarCriacao(`o item "${n}"`);
    $('item-nome').value = ''; $('item-efeito').value = ''; $('item-preco').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

async function criarCasa() {
    const nome = $('casa-nome').value.trim(), descricao = $('casa-efeito-master').value.trim();
    if (!nome) { mostrarAlerta("Dê um nome para a casa!"); return; }
    if (dadosCasas[nome]) { mostrarAlerta("Esta casa já existe!"); return; }
    const con1 = $('casa-conexao1').value, con2 = $('casa-conexao2').value;
    if (!(await podeCriar())) return;

    dadosCasas[nome] = { id: nome, conexoes: [], descricao: descricao || "Sem descrição", cooldowns: [] };
    nodesMap.add({ id: nome, label: nome, shape: 'box', color: '#cba6f7', font: { color: "#111", size: 14 }, margin: 10 });
    [con1, con2].filter((c, i, arr) => c && dadosCasas[c] && arr.indexOf(c) === i).forEach(c => {
        edgesMap.add({ from: c, to: nome }); dadosCasas[nome].conexoes.push(c); dadosCasas[c].conexoes.push(nome);
    });
    registrarCriacao(`a casa "${nome}"`);
    $('casa-nome').value = ''; $('casa-efeito-master').value = ''; $('casa-conexao2').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

async function criarEvento() {
    const msg = $('evento-msg').value.trim(), turnos = parseInt($('evento-turnos').value);
    if (!msg || !turnos || turnos < 1) { mostrarAlerta("Preencha a mensagem e de quantas em quantas rodadas deve avisar."); return; }
    if (!(await podeCriar())) return;
    eventos.push({ mensagem: msg, frequencia: turnos });
    registrarCriacao(`um lembrete (a cada ${turnos} rodadas)`);
    $('evento-msg').value = ''; $('evento-turnos').value = '';
    fecharModal('modal-criar'); atualizarTudo();
}

function atualizarSelectsDeCasas() {
    const opts = Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">Ligar à: ${esc(c)}</option>`).join('');
    const local = jogadorDaVez() ? jogadorDaVez().local : 'Loja';
    $('casa-conexao1').innerHTML = opts; $('casa-conexao1').value = dadosCasas[local] ? local : 'Loja';
    $('casa-conexao2').innerHTML = '<option value="">Conexão 2 (Opcional)</option>' + opts;
}

// ==========================================
// RENDERIZAÇÃO / HUD
// ==========================================
function atualizarTudo() {
    if (jogadores.length === 0) return;
    atualizarBanner(); atualizarHUD(); atualizarTurnoUI(); atualizarMarcadoresNoMapa(); renderizarRegrasLive(); renderizarHistorico(); renderizarTimer();
    salvarJogo();

    if (jogoAcabou) return;
    const v = vivos();
    if (jogadores.length > 1 && v.length === 1) mostrarVitoria("👑 VITÓRIA! 👑", "O único sobrevivente do tabuleiro é...", v[0].nome, "O jogo acabou. Todos os outros pereceram.");
}

function atualizarBanner() {
    const j = jogadorDaVez();
    const lim = configPartida.limiteRodadas > 0 ? `/${configPartida.limiteRodadas}` : '';
    $('banner-rodada').textContent = `RODADA ${rodadaGlobal}${lim}`;
    $('banner-vez').innerHTML = `VEZ DE: <strong>${esc(j.nome)}</strong>
        <span class="chip ${estadoTurno.criou ? 'ok' : ''}">${estadoTurno.criou ? '✅' : '⬜'} Criar</span>
        <span class="chip opcional ${estadoTurno.moveu ? 'ok' : ''}">${estadoTurno.moveu ? '✅' : '⬜'} Andar</span>`;

    const t = $('banner-tempestade');
    if (!configPartida.tempestade) { t.style.display = 'none'; return; }
    t.style.display = '';
    const danoAgora = danoTempestade(rodadaGlobal), danoProx = danoTempestade(rodadaGlobal + 1);
    if (danoAgora > 0) { t.textContent = `🌪️ -${danoAgora} Vida/rodada` + (danoProx > danoAgora ? ` (próx: -${danoProx})` : ''); t.className = 'tempestade ativa'; }
    else { const faltam = configPartida.tempestadeInicio - rodadaGlobal; t.textContent = `🌪️ Tempestade em ${faltam} rodada${faltam > 1 ? 's' : ''}`; t.className = 'tempestade'; }
}

function atualizarTurnoUI() {
    const j = jogadorDaVez();
    $('info-turno-master').textContent = `Vez de: ${j.nome} (${j.local})`;
    $('checklist-turno').innerHTML = `
        <div class="check ${estadoTurno.criou ? 'ok' : ''}">${estadoTurno.criou ? '✅' : '⬜'} Criar algo <small>(obrigatório)</small></div>
        <div class="check ${estadoTurno.moveu ? 'ok' : ''}">${estadoTurno.moveu ? '✅' : '⬜'} Andar 1 casa <small>(opcional)</small></div>`;

    const avisoLoja = $('aviso-loja');
    if (j.local === 'Loja') {
        let html = `<div style="color: var(--success); font-weight: bold; margin-bottom: 5px;">🛒 Vitrine da Loja:</div>`;
        html += itensCriados.length
            ? itensCriados.map((item, idx) => `<button class="btn-padrao btn-compra" onclick="comprarItemDaLoja(${idx})">Comprar ${esc(item.nome)} (💰${item.preco})</button>`).join('')
            : `<div style="font-size: 0.85em; color: #aaa;"><em>Sem estoque.</em></div>`;
        avisoLoja.innerHTML = html; avisoLoja.style.display = 'block';
    } else avisoLoja.style.display = 'none';

    const div = $('opcoes-movimento');
    const conectados = (dadosCasas[j.local] || { conexoes: [] }).conexoes;
    let html = `<p class="rotulo-mov">Andar para:${estadoTurno.moveu ? ' <span style="color: var(--success);">(já andou)</span>' : ''}</p>`;
    if (conectados.length === 0) html += `<em style="color:#aaa;">Nenhum caminho!</em>`;
    conectados.forEach(destino => {
        const bloqueio = (dadosCasas[destino]?.cooldowns || []).find(c => c.alvo === "Todos" || c.alvo === j.nome);
        if (bloqueio) html += `<button class="btn-padrao btn-mov" disabled>🔒 ${esc(destino)} [Bloqueado ${bloqueio.turnos} rod]</button>`;
        else html += `<button class="btn-padrao btn-mov" ${estadoTurno.moveu ? 'disabled' : ''} onclick="moverJogador(${jsArg(destino)})">Ir para: ${esc(destino)}</button>`;
    });
    div.innerHTML = html;
}

function barraVida(jog) {
    const vida = jog.stats['Vida']; if (vida === undefined) return '';
    const max = Math.max(configPartida.vidaInicial, vida, 1);
    const pct = Math.max(0, Math.min(100, vida / max * 100));
    const cor = pct > 60 ? 'var(--success)' : pct > 30 ? 'var(--turn-color)' : 'var(--accent)';
    return `<div class="barra-vida"><div class="barra-vida-fill" style="width:${pct}%; background:${cor};"></div><span>❤️ ${vida}</span></div>`;
}

function atualizarHUD() {
    const listaLive = $('jogadores-lista-live'), listaMaster = $('controles-master-jogadores');

    $('itens-lista').innerHTML = itensCriados.length === 0
        ? `<div style="color:#aaa; font-style:italic; padding-left: 10px;">Vazia</div>`
        : itensCriados.map(item => `<div class="item-loja-card"><strong style="font-size: 1.1em; color: var(--success);">${esc(item.nome)}</strong> (💰${item.preco})<br><small style="color: #ccc;">Efeito: ${esc(item.efeito || "Nenhum")}</small></div>`).join('');

    const optionsCasas = `<option value="">Teleportar p/...</option>` + Object.keys(dadosCasas).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    const optionsItens = `<option value="">Dar item da loja...</option>` + itensCriados.map((it, i) => `<option value="${i}">${esc(it.nome)}</option>`).join('');

    let htmlLive = '', htmlMaster = '';
    jogadores.forEach((jog, index) => {
        const ativo = index === turnoAtualIndex && !jog.morto;
        const outrosStats = Object.keys(jog.stats).filter(s => s !== 'Vida').map(s => `<span class="status-item">${esc(s)}: ${jog.stats[s]}</span>`).join('');
        const inv = jog.inventario.length
            ? jog.inventario.map(it => `<span class="tooltip-item" data-efeito="${esc(it.efeito || 'Sem efeito.')}">${esc(it.nome || it)}</span>`).join(', ')
            : 'Nenhum';
        htmlLive += `<div class="jogador-card ${ativo ? 'jogador-ativo' : ''} ${jog.morto ? 'jogador-morto' : ''}">
            <div class="jogador-topo"><strong>${index + 1}. ${esc(jog.nome)}</strong><small>📍 ${esc(jog.local)}</small></div>
            ${barraVida(jog)}
            <div class="status-bar">${outrosStats}</div>
            <div class="inventario-box">🎒 ${inv}</div></div>`;

        const statsMaster = Object.keys(jog.stats).map(s => `<div class="status-control-box ${s === 'Vida' && jog.stats[s] <= 0 ? 'zerado' : ''}"><button class="btn-pequeno" onclick="alterarStatus(${index}, ${jsArg(s)}, -1)">-</button><span>${esc(s)}: ${jog.stats[s]}</span><button class="btn-pequeno" onclick="alterarStatus(${index}, ${jsArg(s)}, 1)">+</button></div>`).join('');
        let mochila = '';
        if (jog.inventario.length > 0 && !jog.morto) {
            mochila = `<div class="mochila-master"><strong>Mochila:</strong>` + jog.inventario.map((it, ii) => `<div class="mochila-item"><span title="${esc(it.efeito || '')}">${esc(it.nome || it)}</span><button class="btn-padrao btn-mini" style="background-color: var(--primary);" onclick="transferirItem(${index}, ${ii})">Passar</button><button class="btn-padrao btn-mini" style="background-color: var(--accent);" onclick="usarItem(${index}, ${ii})">Usar</button></div>`).join('') + `</div>`;
        }
        let botaoMorte = '';
        if (jog.morto) botaoMorte = `<button class="btn-padrao" style="background-color: #555; margin-top: 4px;" onclick="reviverJogador(${index})">✨ Reviver</button>`;
        else if (jog.stats['Vida'] !== undefined && jog.stats['Vida'] <= 0) botaoMorte = `<button class="btn-padrao pulsando" style="background-color: var(--accent); margin-top: 4px;" onclick="matarJogador(${index})">☠️ Declarar Morto!</button>`;

        htmlMaster += `<div class="controles-jogador-master ${jog.morto ? 'morto-master' : ''} ${ativo ? 'ativo-master' : ''}">
            <div class="nome-master">${index + 1}. ${esc(jog.nome)} ${ativo ? '<span class="tag-vez">VEZ</span>' : ''}${jog.morto ? ' ☠️' : ''}<small>📍 ${esc(jog.local)}</small></div>
            <div class="status-grid-master">${statsMaster}</div>
            ${jog.morto ? '' : `<div class="acoes-extras-master"><select id="select-item-${index}">${optionsItens}</select><button class="btn-padrao btn-acao" style="background-color: var(--success);" onclick="darItem(${index})">Dar</button></div>
            <div class="acoes-extras-master"><select id="teleport-${index}">${optionsCasas}</select><button class="btn-padrao btn-acao" style="background-color: #89b4fa;" onclick="teleportarJogador(${index})">Mover</button></div>`}
            ${mochila}${botaoMorte}</div>`;
    });
    listaLive.innerHTML = htmlLive; listaMaster.innerHTML = htmlMaster;
}

function renderizarRegrasLive() {
    let html = regrasAtivas.map((r, i) => `<div class="regra-card"><strong>Regra ${i + 1}:</strong>${esc(r)}</div>`).join('');
    const c = configPartida, ritmo = [];
    if (c.tempestade) ritmo.push(`🌪️ Tempestade a partir da rodada ${c.tempestadeInicio}: todos perdem Vida, +1 de dano a cada ${c.tempestadeAumento} rodada(s).`);
    if (c.limiteRodadas > 0) ritmo.push(`🏁 Fim na rodada ${c.limiteRodadas}: vence quem tiver mais Vida.`);
    if (c.tempoTurno > 0) ritmo.push(`⏱️ ${c.tempoTurno}s por vez${c.autoPassar ? ' (acabou, perdeu a vez)' : ''}.`);
    if (ritmo.length) html += `<div class="regra-card ritmo"><strong>⚡ Ritmo:</strong>${ritmo.map(esc).join('<br>')}</div>`;
    $('regras-lista').innerHTML = html;
}

function renderizarHistorico() {
    $('historico-lista').innerHTML = historico.length
        ? historico.slice(0, 15).map(h => `<div class="historico-item"><span class="hist-rodada">R${h.rodada}</span>${esc(h.texto)}</div>`).join('')
        : `<div style="color:#aaa; font-style:italic;">Nada ainda.</div>`;
}

// ==========================================
// EDITOR EM TEMPO REAL
// ==========================================
function renderizarEditor() {
    const linha = (rotulo, botoes) => `<div class="item-edicao"><span>${rotulo}</span><div>${botoes}</div></div>`;
    const bEdit = (t, id) => `<button class="btn-padrao btn-edicao" onclick="editarTexto(${jsArg(t)}, ${jsArg(id)})">✏️</button>`;
    const bDel = (t, id) => `<button class="btn-padrao btn-edicao" style="background:var(--accent);" onclick="excluir(${jsArg(t)}, ${jsArg(id)})">🗑️</button>`;

    const regras = regrasAtivas.map((r, i) => linha(`Regra ${i + 1}: ${esc(r.length > 30 ? r.slice(0, 30) + '…' : r)}`, bEdit('regra', i) + bDel('regra', i))).join('');
    const itens = itensCriados.map((it, i) => linha(esc(it.nome), bEdit('item', i) + bDel('item', i))).join('');
    const casas = Object.keys(dadosCasas).map(c => linha(esc(c), bEdit('casa', c) + (c === 'Loja' ? '' : bDel('casa', c)))).join('');
    const evs = eventos.map((ev, i) => linha(`${esc(ev.mensagem)} <small>(a cada ${ev.frequencia})</small>`, bDel('evento', i))).join('');
    const stats = statusGlobais.map(s => linha(esc(s), (s === 'Vida' ? '' : bDel('status', s)))).join('');
    const vazio = '<em style="color:#666; font-size:0.85em;">Nada aqui.</em>';

    $('listas-edicao').innerHTML =
        `<div class="caixa-interna"><h4>Regras</h4>${regras || vazio}</div>` +
        `<div class="caixa-interna"><h4>Itens da Loja</h4>${itens || vazio}</div>` +
        `<div class="caixa-interna"><h4>Casas</h4>${casas}</div>` +
        `<div class="caixa-interna"><h4>Lembretes</h4>${evs || vazio}</div>` +
        `<div class="caixa-interna"><h4>Status</h4>${stats}</div>`;
}

async function editarTexto(tipo, id) {
    if (tipo === 'regra') {
        const novo = await mostrarPrompt("Editar Regra:", regrasAtivas[id]); if (novo) regrasAtivas[id] = novo;
    } else if (tipo === 'item') {
        const novoNome = await mostrarPrompt("Nome do Item:", itensCriados[id].nome); if (novoNome) itensCriados[id].nome = novoNome;
        const novoEf = await mostrarPrompt("Efeito do Item:", itensCriados[id].efeito); if (novoEf !== null) itensCriados[id].efeito = novoEf || "Nenhum";
        const novoPreco = await mostrarPrompt("Preço do Item:", itensCriados[id].preco); if (novoPreco !== null && !isNaN(parseInt(novoPreco))) itensCriados[id].preco = Math.max(0, parseInt(novoPreco));
    } else if (tipo === 'casa') {
        const novaDesc = await mostrarPrompt(`Descrição da casa [${id}]:`, dadosCasas[id].descricao); if (novaDesc !== null) dadosCasas[id].descricao = novaDesc;
    }
    atualizarTudo(); renderizarEditor();
}

async function excluir(tipo, id) {
    const sim = await mostrarConfirmacao("Tem certeza que quer excluir?"); if (!sim) return;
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
    }
    atualizarTudo(); renderizarEditor();
}
