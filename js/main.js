/* ==========================================================================
   O que a página precisa para funcionar. Não depende de biblioteca
   nenhuma: se o GSAP, o Lenis e o resto não carregarem, tudo aqui
   continua de pé. O enfeite mora no cena.js.

   Sem JavaScript nenhum a página também segue inteira — os blocos ficam
   visíveis e os links funcionam, porque os números estão escritos à mão
   no HTML.
   ========================================================================== */
(function () {
  "use strict";

  var d = window.DADOS || {};
  var doc = document.documentElement;

  doc.classList.add("js");

  var semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ----- contato -----------------------------------------------------------
     Os números estão escritos à mão no HTML para funcionarem sem script e
     para o Google ler sem executar nada. Quando o script roda, ele
     reescreve tudo a partir do dados.js, que é a fonte. */

  function formata(digitos) {
    var n = String(digitos).replace(/\D/g, "").replace(/^55/, "");
    var meio = n.length > 10 ? 7 : 6;
    return "(" + n.slice(0, 2) + ") " + n.slice(2, meio) + "-" + n.slice(meio);
  }

  function cada(seletor, faz) {
    [].forEach.call(document.querySelectorAll(seletor), faz);
  }

  if (d.whatsapp) {
    var zap = "https://wa.me/" + d.whatsapp +
              (d.recado ? "?text=" + encodeURIComponent(d.recado) : "");
    cada("[data-zap]", function (a) {
      a.href = zap; a.target = "_blank"; a.rel = "noopener";
    });
    cada("[data-tel]", function (a) {
      a.href = "tel:+" + d.whatsapp;
      a.textContent = formata(d.whatsapp);
    });
  }

  /* ----- onde mora a agenda ------------------------------------------------
     Três situações, e o site tem que acertar as três sozinho:

       prévia no GitHub Pages → não existe servidor; a demonstração é uma
                                pasta ao lado, e não há API para consultar
       desenvolvimento        → a agenda está na porta 3000 desta máquina
       no ar                  → vale o endereço escrito no dados.js */

  var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  var agenda = {
    pagina: d.reservas,
    api: d.reservas
  };
  if (location.hostname.endsWith(".github.io")) {
    agenda = { pagina: "reservas/", api: null };
  } else if (local) {
    agenda = { pagina: "http://localhost:3000/tom-jones", api: "http://localhost:3000/tom-jones" };
  }

  if (agenda.pagina) {
    cada("[data-reservas]", function (a) { a.href = agenda.pagina; });
  }

  /* ----- topo, progresso e menu ------------------------------------------ */

  var topo = document.querySelector(".topo");
  var barra = document.querySelector("[data-progresso]");

  function aoRolar() {
    topo.classList.toggle("desceu", scrollY > 10);
    if (barra) {
      var total = document.body.scrollHeight - innerHeight;
      barra.style.setProperty("--andou", (total > 0 ? (scrollY / total) * 100 : 0) + "%");
    }
  }

  /* Um requestAnimationFrame só. Ler medidas direto no evento de scroll
     obriga o navegador a recalcular o layout dezenas de vezes por segundo,
     e é isso que faz o site engasgar no celular. */
  var agendado = false;
  addEventListener("scroll", function () {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () { aoRolar(); agendado = false; });
  }, { passive: true });
  addEventListener("resize", aoRolar);
  aoRolar();

  var sanfona = document.querySelector(".sanfona");
  var gaveta = document.getElementById("gaveta");

  if (sanfona && gaveta) {
    // o hidden é o estado de quem não tem JS: sem script o menu não abre,
    // então ele não pode nem existir para o leitor de tela
    gaveta.hidden = false;

    var abre = function (sim) {
      gaveta.classList.toggle("abre", sim);
      sanfona.setAttribute("aria-expanded", String(sim));
      sanfona.setAttribute("aria-label", sim ? "Fechar menu" : "Abrir menu");
      document.body.classList.toggle("travado", sim);
      // o cena.js escuta para parar a rolagem com inércia por baixo do menu
      document.dispatchEvent(new CustomEvent("menu", { detail: { aberto: sim } }));
    };
    sanfona.addEventListener("click", function () {
      abre(sanfona.getAttribute("aria-expanded") !== "true");
    });
    cada("#gaveta a", function (a) { a.addEventListener("click", function () { abre(false); }); });
    addEventListener("keydown", function (e) { if (e.key === "Escape") abre(false); });
  }

  /* ----- entrada dos blocos ---------------------------------------------- */

  var alvos = [].slice.call(document.querySelectorAll(".aparece"));

  if (semMovimento || !("IntersectionObserver" in window)) {
    alvos.forEach(function (a) { a.classList.add("veio"); });
  } else {
    var olho = new IntersectionObserver(function (itens) {
      itens.forEach(function (i) {
        if (!i.isIntersecting) return;
        i.target.classList.add("veio");
        olho.unobserve(i.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.06 });
    alvos.forEach(function (a) { olho.observe(a); });
  }

  /* ==========================================================================
     ABERTO AGORA?
     O horário de funcionamento já está escrito uma vez na página, nos dados
     estruturados que o Google lê. Ler dali em vez de escrever de novo aqui
     é o que impede o site de dizer "aberto" num dia em que a barbearia
     fechou — o erro clássico de manter dois horários em dois lugares.
     ========================================================================== */

  var DIAS = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };

  function expedienteDaPagina() {
    var bloco = document.querySelector('script[type="application/ld+json"]');
    if (!bloco) return null;
    try {
      var faixas = (JSON.parse(bloco.textContent).openingHoursSpecification || []);
      var mapa = {};
      faixas.forEach(function (f) {
        [].concat(f.dayOfWeek).forEach(function (nome) {
          var i = DIAS[String(nome).replace("https://schema.org/", "")];
          if (i === undefined) return;
          (mapa[i] = mapa[i] || []).push([f.opens, f.closes]);
        });
      });
      return mapa;
    } catch (_) { return null; }
  }

  var emMinutos = function (hm) {
    var p = String(hm).split(":");
    return Number(p[0]) * 60 + Number(p[1]);
  };

  /* A hora do fuso da barbearia, não a do aparelho de quem está olhando:
     quem abre o site de outro estado tem que ver o mesmo "aberto agora"
     que o vizinho da rua. */
  function agoraLa(fuso) {
    var partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(new Date());
    var pega = function (tipo) {
      var p = partes.find(function (x) { return x.type === tipo; });
      return p ? p.value : "";
    };
    return {
      dia: DIAS[pega("weekday")],
      minutos: Number(pega("hour")) * 60 + Number(pega("minute"))
    };
  }

  function marcaAberto() {
    var expediente = expedienteDaPagina();
    if (!expediente) return;

    var agora;
    try { agora = agoraLa("America/Campo_Grande"); }
    catch (_) { return; }

    var hoje = expediente[agora.dia] || [];
    var aberto = hoje.some(function (f) {
      return agora.minutos >= emMinutos(f[0]) && agora.minutos < emMinutos(f[1]);
    });

    cada("[data-pulso]", function (p) {
      p.hidden = false;
      if (!aberto) p.setAttribute("data-fechado", "");
    });

    var estado = document.querySelector("[data-estado]");
    if (estado) estado.textContent = aberto ? "Aberto agora" : "Agenda aberta";
  }

  marcaAberto();

  /* ==========================================================================
     A AGENDA AO VIVO
     O cartão da abertura e a faixa de preços são preenchidos pelo mesmo
     servidor que recebe as reservas. É por isso que o site nunca pode
     discordar da agenda: ele não guarda preço nem horário, pergunta.

     Se o servidor não responder — prévia estática, internet ruim, deploy
     no ar — fica valendo o que está escrito no HTML e ninguém percebe.
     ========================================================================== */

  function porExtenso(dataISO, hoje) {
    if (dataISO === hoje) return "hoje";
    var ontem = new Date(hoje + "T12:00:00Z");
    ontem.setUTCDate(ontem.getUTCDate() + 1);
    if (dataISO === ontem.toISOString().slice(0, 10)) return "amanhã";

    var dia = new Date(dataISO + "T12:00:00Z");
    var nome = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(dia);
    return nome.replace(".", "") + " " + dataISO.slice(8, 10) + "/" + dataISO.slice(5, 7);
  }

  function buscaJson(endereco) {
    return fetch(endereco, { headers: { accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  if (agenda.api) {
    var trilho = document.querySelector("[data-ticker]");

    buscaJson(agenda.api + "/api/config").then(function (cfg) {
      // os preços da faixa saem da agenda, não de uma lista escrita aqui
      if (trilho && cfg.servicos && cfg.servicos.length) {
        trilho.innerHTML = cfg.servicos.map(function (s) {
          return '<span class="ticker__item">' + s.nome + " <b>R$ " + s.preco + "</b></span>";
        }).join("");
        trilho.dispatchEvent(new CustomEvent("trocou", { bubbles: true }));
      }
      return cfg;
    }).catch(function () { /* fica o que está no HTML */ });

    var cartao = document.querySelector("[data-agenda]");
    if (cartao) {
      buscaJson(agenda.api + "/api/dias?servico=corte&dias=14").then(function (r) {
        var dia = (r.dias || []).find(function (x) { return !x.fechado && x.vagas > 0; });
        if (!dia) throw new Error("agenda cheia");
        return buscaJson(agenda.api + "/api/horarios?servico=corte&data=" + dia.data)
          .then(function (h) {
            if (!h.horarios || !h.horarios.length) throw new Error("sem horário");
            var estado = cartao.querySelector("[data-estado]");
            var quando = cartao.querySelector("[data-quando]");
            var nota = cartao.querySelector("[data-nota]");
            if (estado) estado.textContent = "Próximo horário livre";
            if (quando) quando.textContent = porExtenso(dia.data, r.hoje) + ", " + h.horarios[0];
            if (nota) {
              nota.textContent = "Corte personalizado · " + h.minutos + " min · mais " +
                (dia.vagas - 1) + " horários nesse dia";
            }
            cartao.classList.add("cartao--vivo");
          });
      }).catch(function () { /* fica o horário escrito à mão */ });
    }
  }
})();
