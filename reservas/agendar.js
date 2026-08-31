/* ===================================================================
   A tela de agendamento. Quatro passos que aparecem um de cada vez —
   escolher serviço, dia, hora e digitar o nome.

   Por que um passo por vez: o cliente médio abre isto no celular, no
   ônibus. Um formulário com tudo na tela faz ele desistir; quatro
   toques grandes, não.
   =================================================================== */
(function () {
  "use strict";

  /* A pasta da barbearia sai do próprio endereço: /tom-jones →
     "/tom-jones". É o que permite o mesmo arquivo servir todo mundo. */
  const BASE = "/" + (location.pathname.split("/").filter(Boolean)[0] || "");

  const $ = (selecao) => document.querySelector(selecao);
  const pega = (nome) => document.querySelector("[data-" + nome + "]");

  const estado = { cfg: null, servico: null, data: null, hora: null };

  const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  const dinheiro = (v) => "R$ " + v.toFixed(2).replace(".", ",").replace(",00", "");
  const duracao = (m) => (m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : "") : m + " min");

  async function api(caminho, opcoes) {
    /* A prévia que vai para o cliente aprovar roda no GitHub Pages, onde
       não existe Node nenhum atrás. Nesse caso um arquivo à parte
       (demo.js) define AGENDA_DE_MENTIRA e responde no lugar do
       servidor, com as mesmas regras de expediente. Na Hostinger esse
       arquivo não é carregado e este desvio nunca acontece. */
    if (window.AGENDA_DE_MENTIRA) return window.AGENDA_DE_MENTIRA(caminho, opcoes);

    const resposta = await fetch(BASE + "/api" + caminho, Object.assign({
      headers: { "content-type": "application/json" }
    }, opcoes));
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(corpo.erro || "Não consegui falar com o servidor.");
    return corpo;
  }

  function avisa(texto) {
    const caixa = pega("erro");
    caixa.textContent = texto;
    caixa.hidden = !texto;
    if (texto) caixa.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function mostraPasso(nome) {
    document.querySelector('[data-passo="' + nome + '"]').hidden = false;
  }
  function escondeApartirDe(nomes) {
    for (const n of nomes) document.querySelector('[data-passo="' + n + '"]').hidden = true;
  }

  /* ------------------------------ passo 1 ------------------------------ */

  function desenhaServicos() {
    const caixa = pega("lista-servicos");
    caixa.innerHTML = "";

    for (const s of estado.cfg.servicos) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "opcao";
      botao.setAttribute("aria-pressed", "false");

      const texto = document.createElement("span");
      const nome = document.createElement("span");
      nome.className = "opcao__nome";
      nome.textContent = s.nome;
      const meta = document.createElement("span");
      meta.className = "opcao__meta";
      meta.textContent = duracao(s.minutos);
      texto.append(nome, meta);

      const preco = document.createElement("span");
      preco.className = "opcao__preco";
      preco.textContent = dinheiro(s.preco);

      botao.append(texto, preco);
      botao.addEventListener("click", () => escolheServico(s, botao));
      caixa.append(botao);
    }
  }

  function marcaEscolhido(botao) {
    for (const irmao of botao.parentNode.children) {
      if (irmao.setAttribute) irmao.setAttribute("aria-pressed", "false");
    }
    botao.setAttribute("aria-pressed", "true");
  }

  async function escolheServico(servico, botao) {
    estado.servico = servico;
    estado.data = null;
    estado.hora = null;
    marcaEscolhido(botao);
    avisa("");
    escondeApartirDe(["hora", "dados"]);
    mostraPasso("dia");
    await carregaDias();
  }

  /* ------------------------------ passo 2 ------------------------------ */

  async function carregaDias() {
    const caixa = pega("lista-dias");
    caixa.innerHTML = '<p class="carregando">vendo a agenda</p>';

    let resposta;
    try {
      resposta = await api("/dias?servico=" + encodeURIComponent(estado.servico.id) + "&dias=21");
    } catch (e) {
      caixa.innerHTML = "";
      return avisa(e.message);
    }

    caixa.innerHTML = "";
    let algumDiaLivre = false;

    for (const dia of resposta.dias) {
      const [, mes, num] = dia.data.split("-");
      const semana = new Date(Date.UTC(...dia.data.split("-").map((n, i) => (i === 1 ? n - 1 : +n)))).getUTCDay();

      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "dia" + (dia.vagas > 0 && dia.vagas <= 3 ? " dia--apertado" : "");
      botao.disabled = dia.vagas === 0;
      botao.setAttribute("aria-pressed", "false");
      botao.setAttribute("aria-label",
        dia.fechado ? "fechado" : dia.vagas + " horários livres em " + num + "/" + mes);

      botao.innerHTML =
        '<span class="dia__semana">' + SEMANA[semana] + "</span>" +
        '<span class="dia__num">' + Number(num) + "</span>" +
        '<span class="dia__mes">' + MESES[Number(mes) - 1] + "</span>" +
        '<span class="dia__vagas"></span>';

      if (dia.vagas > 0) algumDiaLivre = true;
      botao.addEventListener("click", () => escolheDia(dia.data, botao));
      caixa.append(botao);
    }

    if (!algumDiaLivre) {
      avisa("Não sobrou horário nos próximos 21 dias para esse serviço. Chame no WhatsApp que a gente dá um jeito.");
    }
  }

  async function escolheDia(data, botao) {
    estado.data = data;
    estado.hora = null;
    marcaEscolhido(botao);
    avisa("");
    document.querySelector('[data-passo="dados"]').hidden = true;
    mostraPasso("hora");
    await carregaHorarios();
  }

  /* ------------------------------ passo 3 ------------------------------ */

  async function carregaHorarios() {
    const caixa = pega("lista-horas");
    caixa.innerHTML = '<p class="carregando">procurando</p>';

    let resposta;
    try {
      resposta = await api("/horarios?servico=" + encodeURIComponent(estado.servico.id) +
                           "&data=" + encodeURIComponent(estado.data));
    } catch (e) {
      caixa.innerHTML = "";
      return avisa(e.message);
    }

    caixa.innerHTML = "";
    if (!resposta.horarios.length) {
      caixa.innerHTML = '<p class="vazio">Esse dia lotou. Escolhe outro ali em cima.</p>';
      return;
    }

    for (const hora of resposta.horarios) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "hora";
      botao.textContent = hora;
      botao.setAttribute("aria-pressed", "false");
      botao.addEventListener("click", () => {
        estado.hora = hora;
        marcaEscolhido(botao);
        mostraPasso("dados");
        $("#nome").focus({ preventScroll: true });
        document.querySelector('[data-passo="dados"]').scrollIntoView({ behavior: "smooth", block: "center" });
      });
      caixa.append(botao);
    }
  }

  /* ------------------------------ passo 4 ------------------------------ */

  // (67) 99265-9409 enquanto a pessoa digita — o campo aceita só dígitos
  function mascaraDeTelefone(campo) {
    campo.addEventListener("input", () => {
      const d = campo.value.replace(/\D/g, "").slice(0, 11);
      let saida = d;
      if (d.length > 2) saida = "(" + d.slice(0, 2) + ") " + d.slice(2);
      if (d.length > 7) {
        const corte = d.length > 10 ? 7 : 6;
        saida = "(" + d.slice(0, 2) + ") " + d.slice(2, corte) + "-" + d.slice(corte);
      }
      campo.value = saida;
    });
  }

  async function confirma(evento) {
    evento.preventDefault();
    const botao = pega("confirmar");
    const form = pega("formulario");

    if (!estado.servico || !estado.data || !estado.hora) {
      return avisa("Falta escolher serviço, dia e hora.");
    }

    botao.disabled = true;
    botao.textContent = "Reservando…";
    avisa("");

    try {
      const reserva = await api("/reservar", {
        method: "POST",
        body: JSON.stringify({
          servico: estado.servico.id,
          data: estado.data,
          inicio: estado.hora,
          nome: form.nome.value,
          telefone: form.telefone.value,
          obs: form.obs.value
        })
      });
      mostraConfirmacao(reserva);
    } catch (e) {
      avisa(e.message);
      // o erro mais comum é "alguém levou esse horário": vale recarregar
      // a lista na hora, para a pessoa não bater de novo na mesma porta
      if (/marcou|horário/i.test(e.message)) carregaHorarios();
    } finally {
      botao.disabled = false;
      botao.textContent = "Confirmar reserva";
    }
  }

  /* --------------------------- confirmação --------------------------- */

  /* O arquivo .ics é o que faz o horário aparecer no calendário do
     celular — e é o lembrete que o cliente vai ver, já que a barbearia
     não tem serviço de mensagem automática. */
  function montaIcs(reserva) {
    const [a, m, d] = reserva.data.split("-");
    const inicio = reserva.inicio.replace(":", "") + "00";
    const fim = reserva.fim.replace(":", "") + "00";
    const local = (estado.cfg.endereco || "") + " " + (estado.cfg.cidade || "");

    const linhas = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Velo Reservas//PT-BR",
      "BEGIN:VEVENT",
      "UID:" + reserva.codigo + "@velo",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
      // sem Z e com TZID: a hora é a hora local da barbearia
      "DTSTART;TZID=" + estado.cfg.fuso + ":" + a + m + d + "T" + inicio,
      "DTEND;TZID=" + estado.cfg.fuso + ":" + a + m + d + "T" + fim,
      "SUMMARY:" + reserva.servico + " — " + estado.cfg.nome,
      "LOCATION:" + local.replace(/,/g, "\\,"),
      "DESCRIPTION:Código da reserva: " + reserva.codigo,
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY",
      "DESCRIPTION:Barbearia daqui a duas horas", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"
    ];
    return "data:text/calendar;charset=utf-8," + encodeURIComponent(linhas.join("\r\n"));
  }

  function mostraConfirmacao(reserva) {
    pega("escolha").hidden = true;
    pega("cancelamento").hidden = true;
    const painel = pega("pronto");
    painel.hidden = false;

    pega("codigo").textContent = reserva.codigo;
    pega("quando").textContent = reserva.porExtenso + ", às " + reserva.inicio;
    pega("servico").textContent = reserva.servico + " · " + dinheiro(reserva.preco);
    pega("endereco").textContent = estado.cfg.endereco || estado.cfg.cidade;

    pega("ics").href = montaIcs(reserva);
    pega("ics").setAttribute("download", "horario-" + reserva.codigo + ".ics");

    if (estado.cfg.whatsapp) {
      const recado = "Olá! Marquei pelo site: " + reserva.servico + " em " +
        reserva.porExtenso + " às " + reserva.inicio + ". Código " + reserva.codigo + ".";
      pega("zap").href = "https://wa.me/" + estado.cfg.whatsapp + "?text=" + encodeURIComponent(recado);
    } else {
      pega("zap").hidden = true;
    }

    scrollTo({ top: 0, behavior: "smooth" });
  }

  /* --------------------------- cancelamento --------------------------- */

  async function cancela(evento) {
    evento.preventDefault();
    const form = pega("form-cancelar");
    const aviso = pega("erro-cancelar");

    try {
      await api("/cancelar", {
        method: "POST",
        body: JSON.stringify({ codigo: form.codigo.value, telefone: form.telefone.value })
      });
      aviso.hidden = false;
      aviso.style.borderColor = "rgba(63,178,127,.45)";
      aviso.style.background = "rgba(63,178,127,.12)";
      aviso.textContent = "Pronto, cancelado. O horário já voltou para a agenda.";
      form.reset();
      if (estado.servico && estado.data) carregaHorarios();
    } catch (e) {
      aviso.hidden = false;
      aviso.style.borderColor = "";
      aviso.style.background = "";
      aviso.textContent = e.message;
    }
  }

  /* ------------------------------ partida ------------------------------ */

  async function comeca() {
    try {
      estado.cfg = await api("/config");
    } catch (e) {
      return avisa("Não consegui carregar a agenda desta barbearia. Tente recarregar a página.");
    }

    document.title = "Agendar — " + estado.cfg.nome;
    const titulo = pega("nome");
    titulo.textContent = estado.cfg.nome;
    const pequeno = document.createElement("small");
    pequeno.textContent = estado.cfg.cidade || "";
    titulo.append(pequeno);

    if (estado.cfg.site) {
      const voltar = pega("site");
      voltar.href = estado.cfg.site;
      voltar.hidden = false;
    }
    pega("endereco-rodape").textContent =
      [estado.cfg.endereco, estado.cfg.cidade].filter(Boolean).join(" — ");

    desenhaServicos();
    mascaraDeTelefone($("#telefone"));
    mascaraDeTelefone($("#fone-cancelar"));

    pega("formulario").addEventListener("submit", confirma);
    pega("form-cancelar").addEventListener("submit", cancela);
    pega("recomecar").addEventListener("click", () => location.reload());
    pega("outro").addEventListener("click", () => location.reload());
  }

  comeca();
})();
