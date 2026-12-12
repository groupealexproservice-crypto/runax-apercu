(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "IntersectionObserver" in window) {
    document.querySelectorAll(".porte, .pil__c, .price, .abo, .fd").forEach(function (node) {
      node.classList.add("reveal");
    });
    var vu = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.style.animationDelay = "0.05s";
        vu.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    document.querySelectorAll(".reveal").forEach(function (node) { vu.observe(node); });
  }

  var menuBtn = document.querySelector("[data-menu-open]");
  var menu = document.getElementById("Menu");
  if (menuBtn && menu && typeof menu.showModal === "function") {
    menuBtn.addEventListener("click", function () {
      menu.showModal();
    });
    menu.querySelectorAll("[data-menu-close]").forEach(function (button) {
      button.addEventListener("click", function () {
        menu.close();
      });
    });
    menu.addEventListener("click", function (event) {
      if (event.target === menu) menu.close();
    });
    menu.addEventListener("close", function () {
      menuBtn.focus();
    });
  }

  document.querySelectorAll("[data-row]").forEach(function (row) {
    var track = row.querySelector("[data-row-track]");
    var prev = row.querySelector("[data-row-prev]");
    var next = row.querySelector("[data-row-next]");
    if (!track || !prev || !next) return;
    function step(direction) {
      var amount = Math.max(240, track.clientWidth * 0.8) * direction;
      track.scrollBy({ left: amount, behavior: reduce ? "auto" : "smooth" });
    }
    prev.addEventListener("click", function () { step(-1); });
    next.addEventListener("click", function () { step(1); });
  });

  var player = document.getElementById("Lecteur");
  if (player) {
    var video = player.querySelector("video");
    var title = player.querySelector("[data-player-title]");
    var meta = player.querySelector("[data-player-meta]");
    var empty = player.querySelector("[data-player-empty]");
    var sourceLink = player.querySelector("[data-player-source]");
    var pageLink = player.querySelector("[data-player-page]");
    document.querySelectorAll("[data-video-open]").forEach(function (button) {
      button.addEventListener("click", function () {
        var src = button.getAttribute("data-video-src") || "";
        var page = button.getAttribute("data-source-url") || "";
        var fiche = button.getAttribute("data-fiche-url") || "";
        if (title) title.textContent = button.getAttribute("data-video-title") || "";
        if (meta) meta.textContent = button.getAttribute("data-video-meta") || "";
        if (sourceLink) {
          sourceLink.hidden = !page;
          if (page) sourceLink.href = page;
        }
        if (pageLink) {
          pageLink.hidden = !fiche;
          if (fiche) pageLink.href = fiche;
        }
        if (src && video) {
          if (empty) empty.hidden = true;
          video.hidden = false;
          video.src = src;
          if (!reduce) {
            video.play().catch(function () {});
          }
        } else if (video) {
          video.pause();
          video.removeAttribute("src");
          video.hidden = true;
          if (empty) empty.hidden = false;
        }
        if (typeof player.showModal === "function") player.showModal();
      });
    });
    player.addEventListener("close", function () {
      if (!video) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
    });
    var closePlayer = player.querySelector("[data-player-close]");
    if (closePlayer) {
      closePlayer.addEventListener("click", function () { player.close(); });
    }
  }

  var alexBtn = document.getElementById("AlexOuvrir");
  var alex = document.getElementById("AlexPanel");
  if (alexBtn && alex) {
    function setAlex(open) {
      alex.hidden = !open;
      alexBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var focusable = alex.querySelector("[data-alex-focus]");
        if (focusable) focusable.focus();
      }
    }
    alexBtn.addEventListener("click", function () {
      setAlex(alex.hidden);
    });
    var alexClose = alex.querySelector("[data-alex-close]");
    if (alexClose) {
      alexClose.addEventListener("click", function () {
        setAlex(false);
        alexBtn.focus();
      });
    }
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !alex.hidden) {
        setAlex(false);
        alexBtn.focus();
      }
    });
    var form = alex.querySelector("[data-alex-form]");
    var log = alex.querySelector("[data-alex-log]");
    if (form && log) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var input = form.querySelector("input");
        var question = (input && input.value || "").trim();
        if (!question) return;
        var user = document.createElement("p");
        user.className = "bub bub--u";
        user.textContent = question;
        var reply = document.createElement("p");
        reply.className = "bub bub--a";
        reply.textContent = form.getAttribute("data-reply") || "";
        log.appendChild(user);
        log.appendChild(reply);
        input.value = "";
      });
    }
  }

  var banner = document.getElementById("Temoins");
  if (banner) {
    try {
      if (window.localStorage.getItem("runax-temoins") === "essentiels") banner.hidden = true;
    } catch (error) {
      banner.hidden = false;
    }
    var ok = banner.querySelector("[data-cookie-ok]");
    if (ok) {
      ok.addEventListener("click", function () {
        try { window.localStorage.setItem("runax-temoins", "essentiels"); } catch (error) {}
        banner.hidden = true;
      });
    }
  }

  document.querySelectorAll(".js-outing").forEach(function (root) {
    var form = root.matches("form") ? root : root.querySelector("form");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      var group = form.querySelector("[data-outing-group]");
      var body = form.querySelector("[data-outing-body]");
      var consent = form.querySelector("[data-outing-consent]");
      if (consent && !consent.checked) {
        event.preventDefault();
        return;
      }
      if (!body) return;
      var pace = group ? group.value : "";
      var template = body.getAttribute("data-template") || body.value;
      var answer = consent && consent.checked ? "oui" : "non";
      body.value = template.replace("{groupe}", pace).replace("{consentement}", answer);
    });
  });

  if (reduce) {
    document.querySelectorAll("video[autoplay]").forEach(function (item) {
      item.removeAttribute("autoplay");
      item.pause();
    });
  }

  document.querySelectorAll("[data-film-toggle]").forEach(function (button) {
    var film = button.closest(".film");
    var video = film && film.querySelector("video");
    if (!video) return;
    function sync() {
      button.textContent = video.paused ? button.getAttribute("data-play") : button.getAttribute("data-pause");
    }
    sync();
    button.addEventListener("click", function () {
      if (video.paused) {
        video.play();
      } else {
        video.pause();
      }
      sync();
    });
    video.addEventListener("play", sync);
    video.addEventListener("pause", sync);
  });
})();
