window.CoolActions = (() => {
  // Small local demo forms. Use DOM properties for all user-entered strings.
  const { t, read } = CoolRecords;
  const all = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];
  const key = (name) => "cooladmin.actions.v1." + name;

  function save(name, value) {
    try {
      localStorage.setItem(key(name), JSON.stringify(value));
    } catch {
      window.alert(
        t(
          "Changes only last until reload.",
          "Los cambios duran hasta recargar.",
          "التغييرات مؤقتة حتى إعادة التحميل.",
        ),
      );
    }
  }

  function download(filename, data, type = "text/plain") {
    const link = document.createElement("a");
    link.download = filename;
    link.href = URL.createObjectURL(new Blob([data], { type }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function csv(filename, rows, sep = ",") {
    const quote = (value) =>
      '"' +
      String(value)
        .replace(/^[\s]*[=+@-]/, "'$&")
        .replace(/"/g, '""') +
      '"';
    download(
      filename,
      "\uFEFF" + rows.map((row) => row.map(quote).join(sep)).join("\r\n"),
      "text/csv;charset=utf-8",
    );
  }

  function panel(title, fields, submit, action, summary = "") {
    const dialog = document.createElement("dialog");
    dialog.className = "card p-3 shadow";
    dialog.style.cssText =
      "width:min(440px,92vw);margin:auto;max-height:88dvh;overflow:auto;background:var(--m-surface,var(--bs-body-bg));color:var(--m-text,var(--bs-body-color));";
    dialog.setAttribute("aria-label", title);
    const form = document.createElement("form");
    const heading = document.createElement("h4");
    heading.className = "mb-3";
    heading.textContent = title;
    form.append(heading);
    if (summary) {
      const body = document.createElement("p");
      body.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere";
      body.textContent = summary;
      form.append(body);
    }
    for (const [
      name,
      text,
      type = "text",
      value = "",
      optional = false,
    ] of fields) {
      const label = document.createElement("label");
      label.className = "d-block mb-3";
      label.textContent = text;
      const input = document.createElement(
        Array.isArray(type)
          ? "select"
          : type === "textarea"
            ? "textarea"
            : "input",
      );
      input.className = "form-control mt-1";
      if (Array.isArray(type)) {
        for (const choice of type) input.add(new Option(choice, choice));
      } else if (type !== "textarea") {
        input.type = type;
        if (type === "number") {
          input.min = 0;
          input.step = "0.01";
        }
      } else input.rows = 4;
      input.name = name;
      input.required = !optional;
      if (value !== "") input.value = value;
      input.maxLength = type === "textarea" ? 8000 : 160;
      label.append(input);
      form.append(label);
    }
    const footer = document.createElement("div");
    footer.className = "d-flex justify-content-end gap-2 flex-wrap";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn btn-outline-secondary";
    close.textContent = submit
      ? t("Cancel", "Cancelar", "إلغاء")
      : t("Close", "Cerrar", "إغلاق");
    close.onclick = () => dialog.close();
    footer.append(close);
    if (submit) {
      const button = document.createElement("button");
      button.className = "btn btn-primary";
      button.textContent = action || t("Save", "Guardar", "حفظ");
      footer.append(button);
    }
    form.onsubmit = (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      for (const [name, value] of Object.entries(values)) {
        values[name] = value.trim();
        if (form.elements.namedItem(name).required && !values[name]) {
          form.elements.namedItem(name).value = "";
          form.reportValidity();
          return;
        }
      }
      dialog.close();
      submit?.(values);
    };
    form.append(footer);
    dialog.append(form);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    return form;
  }

  const nameField = t("Name", "Nombre", "الاسم");
  const emailField = t("Email", "Correo", "البريد الإلكتروني");
  const statusField = t("Status", "Estado", "الحالة");
  const localOnly = t(
    "Demo only. Saved on this device.",
    "Demostración. Guardado en este dispositivo.",
    "تجربة محلية على هذا الجهاز فقط.",
  );

  const header = all(".page-header__actions button");
  const page = location.pathname.split("/").pop();
  const amountField = t("Amount", "Importe", "المبلغ");
  const dateField = t("Date", "Fecha", "التاريخ");
  const money = (value) => "$" + Number(value).toLocaleString("en-US");
  const summarize = (row) => row.innerText.trim().replace(/\s+/g, " · ");

  function compose(email = "", subject = "", message = "") {
    save("compose", { email, subject, message });
    location.assign("inbox.html#compose");
  }

  function exportCharts() {
    const rows = [["Chart", "Series", "Label", "Value"]];
    for (const canvas of all("main canvas")) {
      const chart = window.Chart?.getChart(canvas);
      if (!chart) continue;
      for (const dataset of chart.data.datasets) {
        dataset.data.forEach((value, i) =>
          rows.push([
            canvas.id,
            dataset.label || "",
            chart.data.labels[i],
            value,
          ]),
        );
      }
    }
    csv("charts.csv", rows);
  }

  function openLists() {
    for (const link of all('main a.m-btn[href="#"]')) {
      link.onclick = (event) => {
        event.preventDefault();
        const card = link.closest(".m-card");
        const records = all("li,tr", card)
          .filter((row) => !row.hidden)
          .map((row) => summarize(row));
        panel(
          card.querySelector("h2").textContent,
          [],
          () =>
            csv(
              "records.csv",
              records.map((text) => text.split(" · ")),
            ),
          t("Export CSV", "Exportar CSV", "تصدير CSV"),
          records.join("\n\n"),
        );
      };
    }
  }

  function dashboard() {
    const [chip, , action] = header;
    const sales = page === "index2.html";
    const projects = page === "index4.html";
    const list = document.querySelector(
      projects ? ".project-list" : "main tbody",
    );
    const stats = all(".stat-card__value");
    const defaults = stats.map((stat) => stat.textContent);
    const periods = [
      chip.textContent.trim(),
      ...(projects
        ? ["Design", "Engineering", "Marketing"]
        : ["7 days", "14 days"]),
    ];
    const entries = read(page, []);
    const teams = periods.slice(1);
    let current = 0;

    function update() {
      const text = [...chip.childNodes].find(
        (node) => node.nodeType === 3 && node.textContent.trim(),
      );
      text.textContent = periods[current];
      chip.setAttribute("aria-label", text.textContent);
      if (projects) {
        all(".project-list li").forEach((row, i) => {
          row.hidden =
            !!current &&
            (row.dataset.team || teams[i % 3]) !== periods[current];
        });
        stats[0].textContent = current
          ? all(".project-list li:not([hidden])").length
          : Number(defaults[0]) + entries.length;
      } else if (sales) {
        const active = entries.filter(
          (row) => !["Closed won", "Lost"].includes(row.stage),
        );
        stats[0].textContent = [127, 16, 32][current] + active.length;
        stats[1].textContent =
          current || active.length
            ? money(
                [1240000, 163000, 308500][current] +
                  active.reduce((sum, row) => sum + Number(row.amount), 0),
              )
            : defaults[1];
        stats[2].textContent =
          [24, 5, 11][current] +
          entries.filter((row) => row.stage === "Closed won").length;
      } else {
        const factor = [1, 0.25, 0.5][current];
        stats.slice(0, 2).forEach((stat, i) => {
          stat.textContent = Math.round(
            Number(defaults[i].replaceAll(",", "")) * factor,
          ).toLocaleString("en-US");
        });
        all(".rank-list__value").forEach((item) => {
          item.dataset.base ||= item.textContent.trim();
          item.textContent = Math.round(
            Number(item.dataset.base.replaceAll(",", "")) * factor,
          ).toLocaleString("en-US");
        });
        const chart = window.Chart?.getChart(
          document.querySelector("main canvas"),
        );
        if (chart) {
          chart.options.scales.x.min = Math.max(
            0,
            chart.data.labels.length - [28, 7, 14][current],
          );
          chart.update();
        }
      }
    }
    chip.onclick = () =>
      panel(
        chip.getAttribute("aria-label"),
        [
          [
            "period",
            projects ? t("Team", "Equipo", "الفريق") : dateField,
            periods,
            periods[current],
          ],
        ],
        (data) => {
          current = periods.indexOf(data.period);
          update();
        },
      );
    if (!list) {
      action.onclick = () =>
        csv("marketing.csv", [
          [chip.textContent.trim(), "Value"],
          ...all(".stat-card__label").map((label, i) => [
            label.textContent,
            stats[i].textContent,
          ]),
          ...all(".rank-list li").map((row) => [
            row.querySelector(".rank-list__title").textContent.trim(),
            row.querySelector(".rank-list__value").textContent,
          ]),
        ]);
      return;
    }
    const template = list.children[0];
    function insert(record) {
      const row = template.cloneNode(true);
      if (projects) {
        row.querySelector(".project-list__title").textContent = record.name;
        row.querySelector(".project-list__meta").textContent =
          record.date + " · " + record.team;
        row
          .querySelector(".project-list__bar")
          .style.setProperty("--pct", "0%");
        row.dataset.team = record.team;
      } else {
        [record.name, record.stage, record.owner, money(record.amount)].forEach(
          (value, i) => (row.cells[i].textContent = value),
        );
      }
      list.prepend(row);
    }
    entries.forEach(insert);
    if (entries.length) update();
    const fields = projects
      ? [
          ["team", t("Team", "Equipo", "الفريق"), teams],
          ["date", dateField, "date"],
        ]
      : [
          [
            "stage",
            statusField,
            ["Qualified", "Proposal", "Negotiation", "Closed won", "Lost"],
          ],
          ["owner", t("Owner", "Responsable", "المسؤول")],
          ["amount", amountField, "number"],
        ];
    action.onclick = () =>
      panel(
        action.textContent.trim(),
        [["name", nameField], ...fields],
        (record) => {
          entries.push(record);
          save(page, entries);
          insert(record);
          current = 0;
          update();
          list.scrollIntoView({ block: "center" });
        },
      );
  }

  function ordersTable() {
    const list = document.querySelector(".table-data2 tbody");
    const template = list.rows[0].cloneNode(true);
    const records = CoolRecords.orders(list);
    const [status, time, output] = all(".table-data__tool select");
    const [any, processed, denied] = [
      t("All statuses", "Todos los estados", "كل الحالات"),
      "Processed",
      "Denied",
    ];
    status.options[0].textContent = any;
    status.options[1].textContent = processed;
    status.options[2].textContent = denied;
    time.add(new Option(t("All time", "Todo", "كل الأوقات"), ""), 0);
    time.selectedIndex = 0;
    let query = "";
    const selectAll = document.querySelector(".table-data2 thead input");
    const selected = new Set();
    const names = [
      nameField,
      emailField,
      t("Description", "Descripción", "الوصف"),
      dateField,
      statusField,
      amountField,
    ];
    const values = (item) => [
      item.name,
      item.email,
      item.description,
      item.date,
      item.status,
      item.amount,
    ];
    function visible() {
      const days = [Infinity, 1, 3, 7][time.selectedIndex];
      return records.filter(
        (item) =>
          (!status.selectedIndex ||
            item.status === [any, processed, denied][status.selectedIndex]) &&
          Date.now() - (item.created || 0) < days * 86400000 &&
          values(item).join(" ").toLowerCase().includes(query.toLowerCase()),
      );
    }
    function exportRows() {
      const rows = visible().filter(
        (row) => !selected.size || selected.has(row),
      );
      const tabs = output.selectedIndex === 2;
      csv(
        tabs ? "orders.tsv" : "orders.csv",
        [names, ...rows.map(values)],
        tabs ? "\t" : ",",
      );
      output.selectedIndex = 0;
    }
    function edit(item) {
      panel(
        item ? t("Edit", "Editar", "تعديل") : header[1].textContent.trim(),
        [
          ["name", nameField, "text", item?.name],
          ["email", emailField, "email", item?.email],
          ["description", names[2], "text", item?.description],
          ["status", statusField, [processed, denied], item?.status],
          ["amount", amountField, "number", item?.amount],
        ],
        (data) => {
          if (item) Object.assign(item, data);
          else
            records.unshift({
              ...data,
              id: "local-" + Date.now(),
              date: new Date().toLocaleString(),
              created: Date.now(),
            });
          save("orders", records);
          query = "";
          time.selectedIndex = status.selectedIndex = 0;
          render();
          list.scrollIntoView({ block: "center" });
        },
      );
    }
    function render() {
      selected.clear();
      selectAll.checked = false;
      list.replaceChildren();
      const rows = visible();
      for (const item of rows) {
        const row = template.cloneNode(true);
        row.cells[1].textContent = item.name;
        const email = row.querySelector("a");
        email.textContent = item.email;
        const send = () => compose(item.email, item.description);
        email.onclick = (event) => {
          event.preventDefault();
          send();
        };
        row.cells[3].textContent = item.description;
        row.cells[4].textContent = item.date;
        row.cells[5].firstElementChild.textContent = item.status;
        row.cells[5].firstElementChild.className =
          item.status === denied ? "status--denied" : "status--process";
        row.cells[6].textContent = money(item.amount);
        const checkbox = row.querySelector("input");
        checkbox.onchange = () => {
          if (checkbox.checked) selected.add(item);
          else selected.delete(item);
          selectAll.checked = selected.size === rows.length;
        };
        const buttons = all("button", row);
        buttons[0].onclick = send;
        buttons[1].onclick = () => edit(item);
        buttons[2].onclick = () =>
          panel(
            t("Delete", "Eliminar", "حذف"),
            [],
            () => {
              records.splice(records.indexOf(item), 1);
              save("orders", records);
              render();
            },
            t("Delete", "Eliminar", "حذف"),
            item.name + " · " + item.description,
          );
        buttons[3].onclick = () =>
          panel(
            item.name,
            [],
            () => csv("order.csv", [names, values(item)]),
            "CSV",
            values(item).join("\n"),
          );
        list.append(row);
      }
      if (!rows.length) {
        const cell = list.insertRow().insertCell();
        cell.colSpan = 8;
        cell.textContent = t("No results", "Sin resultados", "لا نتائج");
      }
    }
    selectAll.onchange = () => {
      const checked = selectAll.checked;
      all("input", list).forEach((input) => {
        input.checked = checked;
        input.dispatchEvent(new Event("change"));
      });
    };
    const headers = all(".table-data2 thead th").slice(1, 7);
    headers.forEach((column, index) => {
      column.tabIndex = 0;
      column.style.cursor = "pointer";
      column.onkeydown = (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          column.click();
        }
      };
      column.onclick = () => {
        const direction =
          column.getAttribute("aria-sort") === "ascending" ? -1 : 1;
        headers.forEach((item) => item.removeAttribute("aria-sort"));
        column.setAttribute(
          "aria-sort",
          direction === 1 ? "ascending" : "descending",
        );
        const value = (item) =>
          index === 3 ? item.created : values(item)[index];
        records.sort(
          (a, b) =>
            direction *
            String(value(a)).localeCompare(String(value(b)), undefined, {
              numeric: true,
            }),
        );
        render();
      };
    });
    status.onchange = time.onchange = render;
    output.onchange = header[0].onclick = exportRows;
    document.querySelector(".au-btn--green").onclick = header[1].onclick = () =>
      edit();
    document.querySelector(".au-btn-filter").onclick = () =>
      panel(
        t("Filters", "Filtros", "تصفية"),
        [["query", t("Search", "Buscar", "بحث"), "search", query, true]],
        (data) => {
          query = data.query;
          render();
        },
      );
    render();

    const id = new URLSearchParams(location.search).get("order");
    const selectedIndex = visible().findIndex((item) => item.id === id);
    if (selectedIndex >= 0) {
      const row = list.rows[selectedIndex];
      row.scrollIntoView({ block: "center" });
      all("button", row)[3].click();
    }

    const users = all(".table-data__info").map((node) => node.closest("tr"));
    const permissions = read("permissions", {});
    const [property, period] = all("main select[name]");
    function filter() {
      users.forEach((row, i) => {
        row.hidden =
          (!!property.selectedIndex &&
            (i % 2) + 1 !== property.selectedIndex) ||
          (!!period.selectedIndex && i % 4 >= [4, 3, 2][period.selectedIndex]);
      });
    }
    function bind(row) {
      const email = row.querySelector("a");
      email.onclick = (event) => {
        event.preventDefault();
        compose(email.textContent);
      };
      const permission = row.querySelector("select");
      permission.selectedIndex =
        permissions[email.textContent] ?? permission.selectedIndex;
      permission.onchange = () => {
        permissions[email.textContent] = permission.selectedIndex;
        save("permissions", permissions);
      };
    }
    users.forEach(bind);
    users[0].closest("table").querySelector("thead input").onchange = (
      event,
    ) => {
      users
        .filter((row) => !row.hidden)
        .forEach(
          (row) => (row.querySelector("input").checked = event.target.checked),
        );
    };
    property.onchange = period.onchange = filter;
    document.querySelector(".au-btn-load").onclick = (event) => {
      for (const name of [
        "Emma Carter",
        "Robert Taylor",
        "Mark Hansen",
        "Sarah Wilson",
      ]) {
        const row = users[1].cloneNode(true);
        row.querySelector("h6").textContent = name;
        row.querySelector("a").textContent =
          name.split(" ")[0].toLowerCase() + "@example.com";
        bind(row);
        users.push(row);
        users[0].parentNode.append(row);
      }
      filter();
      event.currentTarget.hidden = true;
    };
  }

  if (page === "table.html") ordersTable();
  if (["index2.html", "index3.html", "index4.html"].includes(page)) dashboard();
  if (page === "chart.html") header[0].onclick = exportCharts;
  if (page === "pricing.html") {
    all("main .m-btn").forEach((button, index) => {
      button.onclick = () => {
        if (index < 2)
          location.assign("register.html?plan=" + (index ? "pro" : "starter"));
        else compose("sales@example.com", button.textContent.trim());
      };
    });
  }
  if (page === "invoice.html") {
    header[1].onclick = () => window.print();
    header[2].onclick = () =>
      compose(
        "billing@acme-corp.com",
        "INV-2026-05",
        document.querySelector(".invoice-doc").innerText,
      );
  }
  // Everything below operates on the example rows only. Never store passwords,
  // working tokens, card details, or change any account or session.
  function accountExamples() {
    const preview = t(
      "Demo only. No account changes.",
      "Solo demo. Sin cambios en la cuenta.",
      "عرض تجريبي بدون تغيير الحساب.",
    );
    const password = document.querySelector("#tab-security form");
    const [current, next, repeat] = all("input[type=password]", password);
    for (const field of [current, next, repeat]) {
      field.required = true;
      field.oninput = () => repeat.setCustomValidity("");
    }
    next.minLength = 12;
    password.onsubmit = (event) => {
      event.preventDefault();
      if (next.value !== repeat.value) {
        repeat.setCustomValidity(
          t(
            "Passwords do not match",
            "Las contraseñas no coinciden",
            "كلمتا المرور غير متطابقتين",
          ),
        );
        repeat.reportValidity();
        return;
      }
      password.reset();
      panel(
        preview,
        [],
        null,
        null,
        t(
          "Password validation passed.",
          "Contraseña validada.",
          "تم التحقق من كلمة المرور.",
        ),
      );
    };
    const [setup, codes, toggle, ...sessions] = all(
      "#tab-security button[type=button]",
    );
    const security = setup.closest(".m-card");
    const badge = security.querySelector(".status--process");
    const app = security.querySelector("strong");
    setup.onclick = () =>
      panel(
        setup.textContent.trim(),
        [
          [
            "app",
            "App",
            ["Google Authenticator", "Microsoft Authenticator", "Authy"],
          ],
        ],
        (data) => {
          app.textContent = data.app;
        },
        null,
        preview,
      );
    codes.onclick = () =>
      panel(
        codes.textContent.trim(),
        [],
        null,
        null,
        preview + "\n\nDEMO-0001\nDEMO-0002\nDEMO-0003",
      );
    let enabled = true;
    toggle.onclick = () =>
      panel(
        toggle.textContent.trim(),
        [],
        () => {
          enabled = !enabled;
          badge.textContent = enabled
            ? t("Enabled", "Activado", "مفعّل")
            : t("Disabled", "Desactivado", "معطل");
          toggle.textContent = enabled
            ? t("Disable", "Desactivar", "تعطيل")
            : t("Enable", "Activar", "تفعيل");
          codes.disabled = setup.disabled = !enabled;
        },
        toggle.textContent.trim(),
        preview,
      );
    const endAll = sessions.pop();
    for (const button of [...sessions, endAll]) {
      button.onclick = () =>
        panel(
          button.textContent.trim(),
          [],
          () => {
            for (const target of button === endAll ? sessions : [button])
              target.closest("li").remove();
            endAll.disabled = sessions.every((item) => !item.isConnected);
          },
          button.textContent.trim(),
          preview,
        );
    }

    const [update, remove] = all("#tab-billing button");
    const [card, expiry] = all("p", update.closest(".m-card"));
    remove.setAttribute("aria-label", t("Remove", "Eliminar", "إزالة"));
    update.onclick = () =>
      panel(
        update.textContent.trim(),
        [
          [
            "method",
            t("Payment method", "Método de pago", "طريقة الدفع"),
            ["Visa ···· 4242", "Mastercard ···· 1111"],
          ],
        ],
        (data) => {
          card.textContent = data.method;
          expiry.hidden = false;
          remove.disabled = false;
        },
        null,
        preview,
      );
    remove.onclick = () =>
      panel(
        card.textContent,
        [],
        () => {
          card.textContent = "—";
          expiry.hidden = true;
          remove.disabled = true;
        },
        remove.getAttribute("aria-label"),
        preview,
      );

    const create = document.querySelector("#tab-api .m-btn");
    const body = document.querySelector("#tab-api tbody");
    const template = body.rows[0].cloneNode(true);
    function bind(row) {
      const [copy, revoke] = all("button", row);
      const code = row.querySelector("code").textContent;
      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(code);
          window.toast?.info(
            t(
              "Copied demo value",
              "Valor de prueba copiado",
              "تم نسخ القيمة التجريبية",
            ),
          );
        } catch {
          panel(preview, [], null, null, code);
        }
      };
      revoke.onclick = () =>
        panel(
          row.cells[0].textContent.trim(),
          [],
          () => row.remove(),
          revoke.getAttribute("aria-label"),
          preview,
        );
    }
    all("tr", body).forEach(bind);
    create.onclick = () =>
      panel(
        create.textContent.trim(),
        [["name", nameField]],
        (data) => {
          const row = template.cloneNode(true);
          row.querySelector(".row-product").lastChild.textContent = data.name;
          row.querySelector("code").textContent = "demo_only_" + Date.now();
          row.cells[2].textContent = new Date().toLocaleDateString();
          row.cells[3].textContent = "—";
          body.prepend(row);
          bind(row);
        },
        null,
        preview,
      );
  }
  if (page === "profile.html") accountExamples();

  openLists();

  if (page === "profile.html") {
    const avatar = document.querySelector("#tab-account img");
    const [upload, remove, ...links] = all("#tab-account button.m-btn");
    const stored = read("avatar", null);
    if (stored === "") avatar.hidden = true;
    else if (
      typeof stored === "string" &&
      stored.startsWith("data:image/jpeg;base64,")
    )
      avatar.src = stored;
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/jpeg,image/png,image/webp";
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      try {
        const image = await createImageBitmap(file, {
          resizeWidth: 240,
          resizeHeight: 240,
        });
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 240;
        canvas.getContext("2d").drawImage(image, 0, 0);
        image.close();
        avatar.src = canvas.toDataURL("image/jpeg");
        avatar.hidden = false;
        save("avatar", avatar.src);
      } catch {
        window.toast?.warning(
          t("Invalid image", "Imagen inválida", "صورة غير صالحة"),
        );
      }
    };
    upload.onclick = () => picker.click();
    remove.onclick = () => {
      avatar.hidden = true;
      save("avatar", "");
    };
    const connections = read("connections", {});
    links.forEach((button, i) => {
      const row = button.closest("li");
      if (!row) return;
      const name = row.querySelector(".card-list__title").textContent;
      const update = () => {
        button.textContent = connections[i]
          ? t("Disconnect", "Desconectar", "قطع الاتصال")
          : t("Connect", "Conectar", "اتصال");
        row.querySelector(".card-list__sub").textContent = connections[i]
          ? t("Connected (demo)", "Conectado (demo)", "متصل (تجريبي)")
          : t("Not connected", "Sin conexión", "غير متصل");
      };
      if (i in connections) update();
      else connections[i] = i !== 1;
      button.onclick = () =>
        panel(
          name,
          [],
          () => {
            connections[i] = !connections[i];
            save("connections", connections);
            update();
          },
          button.textContent,
          localOnly,
        );
    });
  }

  return {
    t,
    all,
    panel,
    save,
    read,
    emailField,
    nameField,
    statusField,
    download,
    csv,
    compose,
    localOnly,
    header,
  };
})();
