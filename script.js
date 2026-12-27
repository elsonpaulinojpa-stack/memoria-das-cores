// ===== CONFIGURAÇÃO: mude aqui para deixar o jogo mais fácil ou difícil =====
const PONTOS_PARA_VENCER = 10;
const NOMES = ["verde", "vermelho", "amarelo", "azul"];
const NOTAS = [784, 659, 523, 392]; // o som de cada cor, em hertz

// ===== ELEMENTOS DA PÁGINA =====
const cores = document.querySelectorAll(".cor");
const brinquedo = document.querySelector(".brinquedo");
const botaoJogar = document.querySelector("#jogar");
const botaoSom = document.querySelector("#som");
const textoMensagem = document.querySelector("#mensagem");
const textoPontos = document.querySelector("#pontos");
const textoRecorde = document.querySelector("#recorde");

// ===== ESTADO DO JOGO =====
let sequencia = [];        // as cores sorteadas, de 0 a 3
let posicao = 0;           // qual cor da sequência o jogador deve apertar agora
let pontos = 0;
let recorde = lerRecorde();
let recordeInicial = recorde;
let vezDoJogador = false;
let pausadoNaVitoria = false;
let somLigado = true;
let audio;
let saida;

textoRecorde.textContent = recorde;

const esperar = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

// ===== RECORDE (fica salvo no navegador) =====
function lerRecorde() {
  try {
    return Number(localStorage.getItem("memoria-das-cores-recorde")) || 0;
  } catch {
    return 0;
  }
}

function salvarRecorde() {
  try {
    localStorage.setItem("memoria-das-cores-recorde", recorde);
  } catch {
    // Sem permissão para salvar: o jogo continua, só não guarda o recorde
  }
}

// ===== SOM =====
const VOLUME = 0.6; // de 0 (mudo) a 1 (máximo)

function prepararAudio() {
  if (!audio) {
    audio = new AudioContext();
    saida = audio.createDynamicsCompressor(); // evita distorção com vários sons juntos
    saida.connect(audio.destination);
  }
  audio.resume(); // o navegador só libera o som depois de um clique
}

function tocar(nota, duracao, atraso = 0, forca = VOLUME) {
  if (!somLigado) return;
  prepararAudio();

  const inicio = audio.currentTime + atraso / 1000;
  const fim = inicio + duracao / 1000;
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();

  oscilador.type = "triangle";
  oscilador.frequency.value = nota;
  volume.gain.setValueAtTime(forca, inicio);
  volume.gain.setValueAtTime(forca, inicio + (fim - inicio) * 0.6);
  volume.gain.exponentialRampToValueAtTime(0.001, fim); // o som some no final
  oscilador.connect(volume).connect(saida);
  oscilador.start(inicio);
  oscilador.stop(fim);
}

// O foguete assobia enquanto sobe: a nota vai do grave ao agudo
function assobiar(duracao) {
  if (!somLigado) return;
  prepararAudio();

  const inicio = audio.currentTime;
  const fim = inicio + duracao / 1000;
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();

  oscilador.type = "sine";
  oscilador.frequency.setValueAtTime(500, inicio);
  oscilador.frequency.exponentialRampToValueAtTime(1700, fim);
  volume.gain.setValueAtTime(0.001, inicio);
  volume.gain.exponentialRampToValueAtTime(VOLUME * 0.2, inicio + (fim - inicio) * 0.4);
  volume.gain.exponentialRampToValueAtTime(0.001, fim);
  oscilador.connect(volume).connect(saida);
  oscilador.start(inicio);
  oscilador.stop(fim);
}

// O estouro é um "puf" macio, seguido de sininhos que brilham
const SININHOS = [1047, 1175, 1319, 1568, 1760, 2093];

function estourar() {
  if (!somLigado) return;
  prepararAudio();

  const inicio = audio.currentTime;
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();
  oscilador.type = "sine";
  oscilador.frequency.setValueAtTime(260, inicio);
  oscilador.frequency.exponentialRampToValueAtTime(110, inicio + 0.25);
  volume.gain.setValueAtTime(0.001, inicio);
  volume.gain.exponentialRampToValueAtTime(VOLUME * 0.5, inicio + 0.04); // começa suave
  volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.3);
  oscilador.connect(volume).connect(saida);
  oscilador.start(inicio);
  oscilador.stop(inicio + 0.3);

  for (let i = 0; i < 6; i++) {
    const nota = SININHOS[Math.floor(Math.random() * SININHOS.length)];
    tocar(nota, 260, 60 + i * 75, VOLUME * 0.22 * (1 - i / 8)); // cada um mais baixo
  }
}

// ===== JOGO =====
async function acender(cor, duracao) {
  cores[cor].classList.add("acesa");
  tocar(NOTAS[cor], duracao + 120);
  await esperar(duracao);
  cores[cor].classList.remove("acesa");
}

function comecar() {
  if (pausadoNaVitoria) {
    pausadoNaVitoria = false; // continua a mesma partida depois da vitória
  } else {
    sequencia = [];
    pontos = 0;
    recordeInicial = recorde;
    textoPontos.textContent = 0;
  }
  botaoJogar.classList.add("escondido");
  novaRodada();
}

async function novaRodada() {
  vezDoJogador = false;
  posicao = 0;
  sequencia.push(Math.floor(Math.random() * 4));
  textoMensagem.textContent = "Observe...";
  await esperar(700);

  // Quanto maior a sequência, mais rápido ela toca
  const duracao = Math.max(220, 560 - sequencia.length * 28);
  for (const cor of sequencia) {
    await acender(cor, duracao);
    await esperar(130);
  }

  textoMensagem.textContent = "Sua vez!";
  vezDoJogador = true;
}

function apertar(cor) {
  if (!vezDoJogador) return;

  if (cor !== sequencia[posicao]) {
    perder();
    return;
  }

  acender(cor, 180);
  posicao++;
  if (posicao === sequencia.length) acertarRodada();
}

async function acertarRodada() {
  vezDoJogador = false;
  pontos++;
  textoPontos.textContent = pontos;

  if (pontos > recorde) {
    recorde = pontos;
    textoRecorde.textContent = recorde;
    salvarRecorde();
  }

  if (pontos === PONTOS_PARA_VENCER) {
    pausadoNaVitoria = true;
    textoMensagem.textContent = "Você venceu! Quer ir mais longe?";
    mostrarBotao("Continuar");
    comemorar();
    return;
  }

  textoMensagem.textContent = "Boa!";
  await esperar(600);
  novaRodada();
}

function perder() {
  vezDoJogador = false;
  const certa = sequencia[posicao];
  cores[certa].classList.add("acesa"); // mostra qual era a cor certa
  setTimeout(() => cores[certa].classList.remove("acesa"), 900);

  if (pontos > recordeInicial) {
    textoMensagem.textContent = `Era ${NOMES[certa]}, mas você bateu o recorde: ${pontos}!`;
    comemorar();
  } else {
    textoMensagem.textContent = `Fim de jogo! Era ${NOMES[certa]}.`;
    tocar(165, 700);
  }
  mostrarBotao("De novo");
}

function mostrarBotao(texto) {
  botaoJogar.textContent = texto;
  botaoJogar.classList.remove("escondido");
}

// ===== COMEMORAÇÃO =====
const TONS = ["#5dff9b", "#ff8088", "#ffe75c", "#84beff"];
const QUANTIDADE_DE_FOGOS = 8;

function soltarFogos() {
  // Quem prefere menos movimento no aparelho não vê os fogos
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < QUANTIDADE_DE_FOGOS; i++) {
    setTimeout(() => lancarFoguete(TONS[i % 4]), i * 380);
  }
}

function criarFaisca(x, y, tom) {
  const faisca = document.createElement("span");
  faisca.className = "faisca";
  faisca.style.left = `${x}px`;
  faisca.style.top = `${y}px`;
  faisca.style.background = tom;
  faisca.style.boxShadow = `0 0 10px ${tom}`;
  document.body.append(faisca);
  return faisca;
}

// O foguete sobe do pé da tela e explode lá em cima
function lancarFoguete(tom) {
  const x = innerWidth * (0.12 + Math.random() * 0.76);
  const y = innerHeight * (0.12 + Math.random() * 0.4);
  const foguete = criarFaisca(x, y, tom);
  const subida = foguete.animate(
    [{ transform: `translateY(${innerHeight - y}px)` }, { transform: "none" }],
    { duration: 550, easing: "ease-out" }
  );
  assobiar(550);
  subida.onfinish = () => {
    foguete.remove();
    explodir(x, y, tom);
  };
}

// As faíscas saem do centro em círculo, caem um pouco e somem
function explodir(x, y, tom) {
  const total = 28;
  const alcance = Math.min(innerWidth, innerHeight) * 0.22;
  estourar();

  for (let i = 0; i < total; i++) {
    const angulo = (i / total) * Math.PI * 2;
    const distancia = alcance * (0.55 + Math.random() * 0.45);
    const dx = Math.cos(angulo) * distancia;
    const dy = Math.sin(angulo) * distancia;
    const faisca = criarFaisca(x, y, tom);
    const voo = faisca.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${dx * 1.1}px, ${dy + 40}px) scale(0.3)`, opacity: 0 },
      ],
      { duration: 1200, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" }
    );
    voo.onfinish = () => faisca.remove();
  }
}

function comemorar() {
  [523, 659, 784, 1047].forEach((nota, i) => tocar(nota, 220, i * 160));

  brinquedo.classList.add("festa");
  setTimeout(() => brinquedo.classList.remove("festa"), 1500);

  soltarFogos();
  for (let i = 0; i < 60; i++) {
    const confete = document.createElement("span");
    confete.className = "confete";
    confete.style.left = `${Math.random() * 98}vw`;
    confete.style.background = TONS[i % 4];
    confete.style.animationDelay = `${Math.random() * 0.8}s`;
    document.body.append(confete);
    setTimeout(() => confete.remove(), 3600);
  }
}

// ===== BOTÕES E TECLADO =====
botaoJogar.addEventListener("click", comecar);

cores.forEach((botao, cor) => {
  botao.addEventListener("click", () => apertar(cor));
});

document.addEventListener("keydown", (evento) => {
  if (!evento.repeat && ["1", "2", "3", "4"].includes(evento.key)) {
    apertar(Number(evento.key) - 1);
  }
});

botaoSom.addEventListener("click", () => {
  somLigado = !somLigado;
  botaoSom.textContent = somLigado ? "Som ligado" : "Som desligado";
  botaoSom.setAttribute("aria-pressed", somLigado);
  tocar(784, 300); // ao ligar, toca uma nota para você conferir
});

// ===== FUNCIONAR SEM INTERNET =====
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sem-internet.js").catch(() => {
    // Se não der para guardar a cópia, o jogo continua funcionando com internet
  });
}
