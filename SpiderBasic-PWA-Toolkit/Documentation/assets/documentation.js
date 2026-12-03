/*
 * Derived from WebUI 1.0.1 documentation.js, Copyright (c) 2026 Thorsten Hoeppner.
 * The original and this adaptation are distributed under the WebUI Free Use
 * License 1.0; see WFUL-LICENSE. Changes: generic module names and search
 * index, and safe syntax rendering of all source text.
 */
(function () {
  "use strict";

  const root = document.documentElement;
  const language = root.lang === "de" ? "de" : "en";
  const messages = language === "de"
    ? { copy: "Kopieren", copied: "Kopiert", failed: "Kopieren fehlgeschlagen" }
    : { copy: "Copy", copied: "Copied", failed: "Copy failed" };

  function applyInitialTheme() {
    const stored = root.dataset.theme;
    if (stored === "dark" || stored === "light") {
      return stored;
    }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  let theme = applyInitialTheme();

  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      theme = theme === "dark" ? "light" : "dark";
      root.dataset.theme = theme;
    });
  });

  document.querySelectorAll("[data-menu-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const layout = document.querySelector(".site-layout");
      if (!layout) return;
      layout.classList.toggle("nav-open");
      button.setAttribute("aria-expanded", String(layout.classList.contains("nav-open")));
    });
  });

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  const tokenPattern = /(;[^\n]*|"(?:\\.|[^"\\])*"|[A-Za-z_]\w*::[A-Za-z_]\w*|#[A-Za-z_]\w*|\b(?:Procedure|EndProcedure|If|Then|Else|ElseIf|EndIf|Select|Case|EndSelect|Enumeration|EndEnumeration|Declare|CompilerIf|CompilerEndIf|XIncludeFile|BindEvent|Return|For|To|Next|While|Wend|Repeat|Until|True|False)\b|\b\d+(?:\.\d+)?\b)/g;
  document.querySelectorAll("code.language-purebasic").forEach((code) => {
    const source = code.textContent || "";
    let output = "";
    let offset = 0;
    for (const match of source.matchAll(tokenPattern)) {
      const token = match[0];
      output += escapeHtml(source.slice(offset, match.index));
      let className = "token-number";
      if (token.startsWith(";")) className = "token-comment";
      else if (token.startsWith('"')) className = "token-string";
      else if (/^[A-Za-z_]\w*::/.test(token)) className = "token-call";
      else if (token.startsWith("#")) className = "token-constant";
      else if (/^[A-Za-z]/.test(token)) className = "token-keyword";
      output += `<span class="${className}">${escapeHtml(token)}</span>`;
      offset = match.index + token.length;
    }
    code.innerHTML = output + escapeHtml(source.slice(offset));
  });

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      const copied = await navigator.clipboard.writeText(text).then(() => true, () => false);
      if (copied) return true;
    }
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  }

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const code = button.closest(".code-wrap")?.querySelector("pre code");
      if (!code) return;
      try {
        const copied = await copyText(code.textContent || "");
        button.textContent = copied ? messages.copied : messages.failed;
      } catch {
        button.textContent = messages.failed;
      }
      window.setTimeout(() => {
        button.textContent = messages.copy;
      }, 1600);
    });
  });

  const search = document.querySelector("#api-search");
  const searchResults = document.querySelector("#api-search-results");
  if (search && searchResults) {
    const empty = document.querySelector("[data-search-empty]");
    const index = window.ModuleSearchIndex?.[language] || [];
    const languageRoot = document.body.dataset.languageRoot ?? "../";
    const normalize = (value) => value.toLocaleLowerCase(language).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const filter = () => {
      const query = normalize(search.value.trim());
      searchResults.replaceChildren();
      if (!query) {
        searchResults.hidden = true;
        if (empty) empty.hidden = true;
        return;
      }
      const matches = index.filter((item) => normalize(item.terms).includes(query)).slice(0, 20);
      matches.forEach((item) => {
        const row = document.createElement("li");
        const link = document.createElement("a");
        const title = document.createElement("strong");
        const description = document.createElement("span");
        const category = document.createElement("small");
        link.href = languageRoot + item.href;
        title.textContent = item.title;
        description.textContent = item.description;
        category.textContent = item.category;
        link.append(title, description, category);
        row.append(link);
        searchResults.append(row);
      });
      searchResults.hidden = matches.length === 0;
      if (empty) empty.hidden = matches.length !== 0;
    };
    search.addEventListener("input", filter);
  }

  const languageLink = document.querySelector(".language-link");
  const languageHref = languageLink?.getAttribute("href");
  function updateLanguageLink(hash) {
    if (languageLink && languageHref) languageLink.setAttribute("href", languageHref + hash);
  }
  document.querySelectorAll("details.api-entry").forEach((entry) => {
    entry.addEventListener("toggle", () => {
      if (entry.open) updateLanguageLink("#" + encodeURIComponent(entry.id));
    });
  });

  function openLinkedEntry() {
    updateLanguageLink(window.location.hash);
    const id = decodeURIComponent(window.location.hash.slice(1));
    const entry = id ? document.getElementById(id) : null;
    if (entry && entry.matches("details.api-entry")) entry.open = true;
  }

  window.addEventListener("hashchange", openLinkedEntry);
  openLinkedEntry();
})();
