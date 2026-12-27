// ===== GRAVADOR DE VOZ =====
// A gravação fica só na memória desta página: não vai para a internet
// e some quando a página é fechada ou recarregada.
const SEGUNDOS_DE_GRAVACAO = 10;

const botaoGravar = document.querySelector("#gravar");
const botaoOuvir = document.querySelector("#ouvir");
const textoGravar = document.querySelector("#texto-gravar");
const textoOuvir = document.querySelector("#texto-ouvir");
const avisoVoz = document.querySelector("#aviso-voz");
const vozGravada = new Audio();

let gravador = null; // só existe enquanto está gravando

async function comecarGravacao() {
  vozGravada.pause();
  mostrarOuvindo(false);

  if (!navigator.mediaDevices || !window.MediaRecorder) {
    avisoVoz.textContent = "Este navegador não consegue gravar.";
    return;
  }

  // O navegador pergunta se pode usar o microfone
  botaoGravar.disabled = true;
  let microfone;
  try {
    microfone = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (erro) {
    avisoVoz.textContent = erro.name === "NotFoundError"
      ? "Não achei nenhum microfone."
      : "Para gravar, permita o uso do microfone no navegador.";
    return;
  } finally {
    botaoGravar.disabled = false;
  }

  const pedacos = [];
  let faltam = SEGUNDOS_DE_GRAVACAO;
  gravador = new MediaRecorder(microfone);
  gravador.ondataavailable = (evento) => pedacos.push(evento.data);

  // Conta os segundos e para sozinho quando chega a zero
  const relogio = setInterval(() => {
    faltam--;
    textoGravar.textContent = `Parar (${faltam})`;
    if (faltam <= 0) pararGravacao();
  }, 1000);

  gravador.onstop = () => {
    clearInterval(relogio);
    microfone.getTracks().forEach((faixa) => faixa.stop()); // desliga o microfone

    URL.revokeObjectURL(vozGravada.src); // libera a gravação antiga
    vozGravada.src = URL.createObjectURL(new Blob(pedacos, { type: gravador.mimeType }));

    gravador = null;
    botaoGravar.classList.remove("gravando");
    textoGravar.textContent = "Gravar de novo";
    botaoOuvir.disabled = false;
    avisoVoz.textContent = "Pronto! Aperte Ouvir.";
  };

  gravador.start();
  botaoGravar.classList.add("gravando");
  botaoOuvir.disabled = true;
  textoGravar.textContent = `Parar (${faltam})`;
  avisoVoz.textContent = "Pode falar!";
}

function pararGravacao() {
  if (gravador?.state === "recording") gravador.stop();
}

function mostrarOuvindo(ouvindo) {
  botaoOuvir.classList.toggle("ouvindo", ouvindo);
  textoOuvir.textContent = ouvindo ? "Parar" : "Ouvir";
}

botaoGravar.addEventListener("click", () => {
  if (gravador) pararGravacao();
  else comecarGravacao();
});

botaoOuvir.addEventListener("click", () => {
  if (vozGravada.paused) {
    vozGravada.currentTime = 0;
    // Se parar antes de o som começar, o navegador avisa: aqui a gente trata
    vozGravada.play().catch(() => mostrarOuvindo(false));
    mostrarOuvindo(true);
  } else {
    vozGravada.pause();
    mostrarOuvindo(false);
  }
});

vozGravada.addEventListener("ended", () => mostrarOuvindo(false));
