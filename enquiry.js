/* Employer enquiry forms.
   POST JSON to https://big5.drelijah.org/api/enquiry.
   The Turnstile site key is the public widget key used on drelijah.org.
   The secret stays on the worker. */
(function () {
  var ENDPOINT = "https://big5.drelijah.org/api/enquiry";
  var SITEKEY = "0x4AAAAAAGXMr_TLu04qhWgM";
  var MAILTO = "mailto:info@ecstraining.com.my";
  var NEED_BY_SERVICE = {
    "Half-day Workplace Resilience course": "resilience",
    "Full PRisMA cycle": "prisma",
    "Earned Leadership™": "leadership",
    "Other": "unsure"
  };

  var forms = document.querySelectorAll("[data-enquiry-form]");
  if (!forms.length) return;

  var started = Date.now();

  function mailtoLink() {
    return '<a href="' + MAILTO + '">info@ecstraining.com.my</a>';
  }

  function setStatus(form, kind, html) {
    var status = form.querySelector("[data-enquiry-status]");
    status.hidden = false;
    status.className = "form-status is-" + kind;
    status.innerHTML = html;
  }

  function resetForm(form) {
    form.classList.remove("is-sending");
    var button = form.querySelector('button[type="submit"]');
    button.disabled = false;
    if (window.turnstile && form._turnstileId !== undefined) {
      window.turnstile.reset(form._turnstileId);
    }
  }

  function loadTurnstile(done) {
    if (window.turnstile) {
      done();
      return;
    }
    var script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = done;
    script.onerror = function () {
      Array.prototype.forEach.call(forms, function (form) {
        form.setAttribute("data-turnstile-failed", "1");
      });
    };
    document.head.appendChild(script);
  }

  loadTurnstile(function () {
    Array.prototype.forEach.call(forms, function (form) {
      var slot = form.querySelector("[data-turnstile-slot]");
      if (!slot || !window.turnstile) return;
      form._turnstileId = window.turnstile.render(slot, {
        sitekey: SITEKEY,
        size: "flexible"
      });
    });
  });

  Array.prototype.forEach.call(forms, function (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (form.classList.contains("is-sending") || form.classList.contains("is-sent")) return;

      var status = form.querySelector("[data-enquiry-status]");
      status.hidden = true;

      var token = "";
      if (window.turnstile && form._turnstileId !== undefined) {
        token = window.turnstile.getResponse(form._turnstileId) || "";
      }
      if (!token) {
        setStatus(
          form,
          "error",
          "The spam check did not complete. Please try again, or email " + mailtoLink() + "."
        );
        return;
      }

      var data = new FormData(form);
      var service = String(data.get("service") || "").trim();
      var need = NEED_BY_SERVICE[service];
      if (!need) {
        setStatus(form, "error", "Please choose a service, then try again.");
        return;
      }

      var website = form.querySelector('input[name="website"]');
      var payload = {
        site: "ecs",
        name: String(data.get("name") || "").trim(),
        email: String(data.get("email") || "").trim(),
        need: need,
        company: String(data.get("company") || "").trim(),
        service: service,
        headcount: String(data.get("headcount") || "").trim(),
        locations: String(data.get("locations") || "").trim(),
        message: String(data.get("message") || "").trim(),
        from: form.getAttribute("data-from") || window.location.pathname,
        started: started,
        website: website ? website.value : "",
        "cf-turnstile-response": token
      };

      var button = form.querySelector('button[type="submit"]');
      form.classList.add("is-sending");
      button.disabled = true;

      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (response) {
          return response.json().catch(function () {
            return null;
          });
        })
        .then(function (body) {
          if (body && body.ok === true) {
            form.classList.remove("is-sending");
            form.classList.add("is-sent");
            setStatus(form, "success", "Thank you. Your enquiry is with us.");
            return;
          }
          resetForm(form);
          var code = body && body.error;
          if (code === "invalid") {
            setStatus(form, "error", "Please check the details and try again.");
            return;
          }
          if (code === "verify") {
            setStatus(
              form,
              "error",
              "The spam check did not complete. Please try again, or email " + mailtoLink() + "."
            );
            return;
          }
          setStatus(
            form,
            "error",
            "We could not send this enquiry. Please email " + mailtoLink() + "."
          );
        })
        .catch(function () {
          resetForm(form);
          setStatus(
            form,
            "error",
            "We could not send this enquiry. Please email " + mailtoLink() + "."
          );
        });
    });
  });
})();
