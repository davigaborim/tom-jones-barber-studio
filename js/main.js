/* ===================================================================
   Comportamento da página. Nada aqui é obrigatório para ler o site:
   se este arquivo não carregar, o HTML continua completo e clicável.
   =================================================================== */
(function () {
  "use strict";

  var d = window.DADOS || {};

  /* O <html> nasce com a marca "js-movimento" para os blocos já virem
     invisíveis. Como chegamos, o cronômetro de segurança não precisa
     mais disparar. */
  clearTimeout(window.__seguranca);

  var semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Só para a prévia no GitHub Pages. Lá não existe o servidor de
     reservas em Node; a demonstração da agenda mora numa pasta ao lado,
     rodando dentro do próprio navegador. Em produção (domínio próprio)
     a condição é falsa e vale o endereço escrito no dados.js. */
  var previa = location.hostname.endsWith(".github.io");
  if (previa) d.reservas = "reservas/";

  /* ------------------------- contato ------------------------- */

  // (67) 99265-9409 a partir de 5567992659409
  function formataNumero(digitos) {
    var n = String(digitos).replace(/\D/g, "").replace(/^55/, "");
    var ddd = n.slice(0, 2), resto = n.slice(2);
    var meio = resto.length > 8 ? 5 : 4;
    return "(" + ddd + ") " + resto.slice(0, meio) + "-" + resto.slice(meio);
  }

  if (d.whatsapp) {
    var zap = "https://wa.me/" + d.whatsapp +
              (d.recado ? "?text=" + encodeURIComponent(d.recado) : "");
    [].forEach.call(document.querySelectorAll("[data-zap]"), function (a) {
      a.href = zap;
      a.target = "_blank";
      a.rel = "noopener";
    });
    [].forEach.call(document.querySelectorAll("[data-tel]"), function (a) {
      a.href = "tel:+" + d.whatsapp;
      a.textContent = formataNumero(d.whatsapp);
    });
  }

  if (d.reservas) {
    [].forEach.call(document.querySelectorAll("[data-reservas]"), function (a) {
      a.href = d.reservas;
    });
  }

  var ano = document.querySelector("[data-ano]");
  if (ano) ano.textContent = new Date().getFullYear();

  /* ------------------- preços vindos da agenda -------------------
     A landing e o sistema de reservas moram em endereços diferentes e
     poderiam discordar de preço — que é o tipo de erro que o cliente
     descobre na hora de pagar. Então quem manda é a agenda: se ela
     responder, os valores do HTML são reescritos. Se não responder (ou
     estiver em outro domínio sem liberação), fica o que já está escrito
     e ninguém percebe. */
  if (d.reservas && !previa && window.fetch) {
    fetch(d.reservas + "/api/config", { mode: "cors" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (cfg) {
        (cfg.servicos || []).forEach(function (s) {
          var li = document.querySelector('[data-servico="' + s.id + '"]');
          if (!li) return;
          var preco = li.querySelector("[data-preco]");
          var dur = li.querySelector("[data-duracao]");
          if (preco && typeof s.preco === "number") {
            preco.textContent = "R$ " + s.preco.toFixed(2).replace(".", ",").replace(",00", "");
          }
          if (dur && s.minutos) {
            dur.textContent = s.minutos >= 60
              ? Math.floor(s.minutos / 60) + "h" + (s.minutos % 60 ? s.minutos % 60 : "")
              : s.minutos + " min";
          }
        });
      })
      .catch(function () { /* silêncio de propósito: o HTML já tem a resposta */ });
  }

  /* --------------------- topo que ganha fundo --------------------- */

  var topo = document.querySelector(".topo");
  function marcaTopo() {
    if (topo) topo.classList.toggle("desceu", window.scrollY > 40);
  }
  marcaTopo();
  addEventListener("scroll", marcaTopo, { passive: true });

  /* ------------------------ aparecimento ------------------------ */

  var alvos = [].slice.call(document.querySelectorAll(".reveal"));

  if (semMovimento || !("IntersectionObserver" in window)) {
    document.documentElement.classList.remove("js-movimento");
    return;
  }

  var olho = new IntersectionObserver(function (itens) {
    itens.forEach(function (i) {
      if (!i.isIntersecting) return;
      // o atraso escalonado é por vizinho, não pela ordem na página:
      // assim o último bloco não espera dois segundos para entrar
      var irmaos = [].slice.call(i.target.parentNode.children);
      i.target.style.transitionDelay = Math.min(irmaos.indexOf(i.target), 5) * 70 + "ms";
      i.target.classList.add("veio");
      olho.unobserve(i.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.05 });

  alvos.forEach(function (a) { olho.observe(a); });
})();
