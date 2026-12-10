<div align="center">

<img src="logo.png" alt="ArthurSMK" width="120">

# 🦋 ArthurSMK · Hub de Jogos

**Minigames feitos para a comunidade das lives. Jogue no navegador, sem instalar nada.**

[![Jogar agora](https://img.shields.io/badge/▶_Jogar_agora-arthursmk.fun-fd0041?style=for-the-badge)](https://arthursmk.fun)
[![Twitch](https://img.shields.io/badge/Twitch-gatinhodeterno18-9146FF?style=for-the-badge&logo=twitch&logoColor=white)](https://twitch.tv/gatinhodeterno18)

</div>

---

## 🎮 Os jogos

| Jogo | Do que se trata | Como jogar |
|---|---|---|
| 🎲 **[O Tabuleiro](https://arthursmk.fun/tabuleiro/)** | Board game em que os próprios jogadores criam o mapa, as regras e os itens. Sobreviva até o fim. | 👥 Com amigos · 📺 Na live. Modo **Online**: cada amigo entra pelo celular com um código ou QR Code. |
| 💯 **[Jogo dos 100](https://arthursmk.fun/jogodos100/)** | Adivinhe o que 100 pessoas responderam a uma pergunta. Um desafio novo todo dia até 31/12/2027. | 📅 Diário · 🎮 Solo. Aceita respostas sem acento e com pequenos erros de digitação. Tem dicas, sequência de dias e resultado para compartilhar. |
| 🔍 **[Caça-Erro](https://arthursmk.fun/caca-erro/)** | Três respostas certas, uma errada. Ache o erro antes do tempo acabar. Mais de 400 perguntas em categorias. | 🎮 Solo · 📺 Na live. Modos **Normal** e **Hardcore**, tempo ajustável (ou sem tempo) e votação pelo chat da Twitch. |
| 🐱 **[SMKlicker](https://arthursmk.fun/smklicker/)** | O Gatinho de Terno amassa pãozinho e contrata os cargos do servidor Amassa Pãozinho: 20 cargos, mais de 400 upgrades, Borboleta Dourada e prestígio "Sete Vidas" com o Arranhador Celestial. | 🎮 Solo. Progresso salvo, ganho offline e exportar/importar save. |

O progresso de cada jogo fica salvo no próprio navegador (`localStorage`). Não precisa de conta.

## ✨ O hub

- **Cards com a identidade de cada jogo:** cor, arte animada e selo de status ("Novo" / "Em desenvolvimento").
- **Filtros:** Na live, Com amigos, Solo e Diário.
- **Banner de destaque** para o jogo do momento.
- **Aviso de progresso salvo** quando você já jogou algo.
- **Tema claro e escuro:** segue o sistema ou o botão, e a escolha fica salva.
- **Responsivo:** funciona no PC, tablet e celular.

## ➕ Como adicionar um jogo novo

1. Crie uma pasta para o jogo com um `index.html` dentro (ex.: `meujogo/index.html`).
2. Abra [`jogos.js`](jogos.js) e copie um dos blocos da lista `JOGOS`.
3. Troque os campos:

   | Campo | Para que serve |
   |---|---|
   | `id` | Nome da pasta, sem espaços |
   | `nome` / `descricao` | Título e frase curta do card |
   | `url` | Caminho do jogo, ex.: `'meujogo/'` |
   | `cor` / `fundo` | Cor principal e cor de fundo do card |
   | `tags` | `'twitch'`, `'amigos'`, `'solo'`, `'diario'` (definem os filtros) |
   | `status` | `'novo'`, `'dev'` ou vazio |
   | `destaque` | `true` para virar o banner grande (só um por vez) |
   | `save` | Chave do `localStorage` do jogo (mostra "Progresso salvo") |
   | `arte` | *(opcional)* HTML do desenho do card |

4. Pronto: o card, os filtros e os números do topo se atualizam sozinhos.

> 💡 Ao mudar um arquivo `.js` ou `.css`, aumente o `?v=` dele no `index.html` (ex.: `jogos.js?v=4` → `?v=5`) para o navegador de quem já visitou baixar a versão nova.

## 🗂️ Estrutura

```
├── index.html, style.css, script.js   → o hub
├── jogos.js                           → lista de jogos do hub
├── tabuleiro/                         → O Tabuleiro (rede.js = modo online)
├── jogodos100/                        → Jogo dos 100 (fases.js = desafios diários)
├── caca-erro/                         → Caça-Erro (perguntas.js = banco de perguntas)
├── smklicker/                         → SMKlicker (dados.js = cargos, upgrades, conquistas e árvore)
└── CNAME                              → domínio arthursmk.fun
```

## 🛠️ Tecnologias

Tudo em **HTML, CSS e JavaScript puro**, sem build e sem framework: abriu o arquivo, está rodando.

Bibliotecas usadas pontualmente via CDN:

- [PeerJS](https://peerjs.com): conexão entre celulares no modo Online do Tabuleiro (WebRTC).
- [vis-network](https://visjs.github.io/vis-network/): desenho do mapa do Tabuleiro.
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator): QR Code para entrar na sala.
- [ComfyJS](https://github.com/instafluff/ComfyJS): leitura do chat da Twitch para votações ao vivo.

## 💻 Rodando localmente

Clone o repositório e sirva a pasta com qualquer servidor estático, por exemplo:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000`.

O site é publicado automaticamente pelo **GitHub Pages** a cada push.

## 📱 Minhas redes

[![Twitch](https://img.shields.io/badge/Twitch-9146FF?style=flat-square&logo=twitch&logoColor=white)](https://twitch.tv/gatinhodeterno18)
[![YouTube](https://img.shields.io/badge/YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@arthursmk18)
[![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white)](https://instagram.com/ArthurSMK18)
[![TikTok](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white)](https://tiktok.com/@arthursmk)

Acompanhe os próximos jogos, os bastidores e participe das lives!

---

<div align="center"><sub>Desenvolvido com ☕ e 🦋 por Arthur Soares Farias.</sub></div>
